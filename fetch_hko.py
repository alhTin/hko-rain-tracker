import json
import os
import re
import requests
from datetime import datetime, timedelta, timezone

HKT = timezone(timedelta(hours=8))
now = datetime.now(HKT)
today_str = now.strftime("%Y-%m-%d")
yesterday_str = (now - timedelta(days=1)).strftime("%Y-%m-%d")

DATA_FILE = "data.json"

if os.path.exists(DATA_FILE):
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        records = json.load(f)
else:
    records = {}

def ensure_record_schema(rec):
    if "prediction" in rec and "pred_0d" not in rec:
        rec["pred_0d"] = rec.pop("prediction")
    if "accurate" in rec and "acc_0d" not in rec:
        rec["acc_0d"] = rec.pop("accurate")

    defaults = {
        "pred_0d": "待定",
        "pred_3d": "待定",
        "pred_7d": "待定",
        "summary_0d": "",
        "summary_3d": "",
        "summary_7d": "",
        "actual": "待定",
        "acc_0d": None,
        "acc_3d": None,
        "acc_7d": None
    }
    for k, v in defaults.items():
        if k not in rec:
            rec[k] = v
    return rec

for ds in list(records.keys()):
    records[ds] = ensure_record_schema(records[ds])

RAIN_ICONS = {53, 54, 62, 63, 64, 65}
RAIN_KEYWORDS = ("雨", "雷暴")
SKY_KEYWORDS = ("晴", "陽光", "天色", "雲", "霧", "煙霞")

def evaluate_rain_pred(forecast_item):
    if not forecast_item:
        return "待定"
    icon = forecast_item.get("ForecastIcon")
    psr = forecast_item.get("PSR", "")
    weather_text = forecast_item.get("forecastWeather", "")

    has_rain_icon = icon in RAIN_ICONS
    has_high_psr = psr in ["中高", "高"]
    has_rain_text = any(kw in weather_text for kw in RAIN_KEYWORDS)

    return "有" if (has_rain_icon or has_high_psr or has_rain_text) else "無"

def extract_weather_summary(weather_text):
    if not weather_text:
        return ""
    sentences = [s.strip() for s in weather_text.split("。") if s.strip()]
    for s in sentences:
        if any(kw in s for kw in ("雨", "雷")):
            return s
    clauses = [c.strip() for c in re.split(r"[。，,]", weather_text) if c.strip()]
    for c in clauses:
        if any(kw in c for kw in SKY_KEYWORDS):
            return c
    return clauses[0][:14] if clauses else ""

# 1A. 抓取「當日（0d）」預報（結合 flw 全文 + rhrread 當前圖示）
try:
    flw_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=flw&lang=tc"
    flw_res = requests.get(flw_url, timeout=10).json()
    flw_desc = flw_res.get("forecastDesc", "")
    flw_outlook = flw_res.get("outlook", "")
    full_today_text = flw_desc + "。" + flw_outlook

    rhr_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc"
    rhr_res = requests.get(rhr_url, timeout=10).json()
    cur_icons = set(rhr_res.get("icon", []))

    has_rain_icon_today = bool(cur_icons & RAIN_ICONS)
    has_rain_text_today = any(kw in flw_desc for kw in RAIN_KEYWORDS)
    today_pred = "有" if (has_rain_icon_today or has_rain_text_today) else "無"
    today_sum = extract_weather_summary(flw_desc) or extract_weather_summary(full_today_text)

    if today_str not in records:
        records[today_str] = ensure_record_schema({})
    if records[today_str]["pred_0d"] == "待定":
        records[today_str]["pred_0d"] = today_pred
    if not records[today_str]["summary_0d"] and today_sum:
        records[today_str]["summary_0d"] = today_sum
except Exception as e:
    print("抓取當日預報失敗:", e)

# 1B. 抓取九天預報（fnd 包含 D+1 至 D+9：寫入「三日前(offset=3)」及「七日前(offset=7)」）
try:
    fnd_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=fnd&lang=tc"
    fnd_res = requests.get(fnd_url, timeout=10).json()
    forecast_list = fnd_res.get("weatherForecast", [])

    forecast_by_date = {}
    for item in forecast_list:
        raw_d = str(item.get("forecastDate", ""))
        if len(raw_d) == 8:
            fmt_d = f"{raw_d[:4]}-{raw_d[4:6]}-{raw_d[6:8]}"
            forecast_by_date[fmt_d] = item

    # offset=3 為三日前預測（例如 24號 抓 27號）；offset=7 為七日前預測（例如 24號 抓 31號）
    for offset, tag in [(3, "3d"), (7, "7d")]:
        target_date = (now + timedelta(days=offset)).strftime("%Y-%m-%d")
        f_item = forecast_by_date.get(target_date)
        pred_val = evaluate_rain_pred(f_item)
        summary_val = extract_weather_summary(f_item.get("forecastWeather", "")) if f_item else ""

        if target_date not in records:
            records[target_date] = ensure_record_schema({})

        pred_key = f"pred_{tag}"
        sum_key = f"summary_{tag}"

        if records[target_date][pred_key] == "待定" and pred_val != "待定":
            records[target_date][pred_key] = pred_val
        if not records[target_date][sum_key] and summary_val:
            records[target_date][sum_key] = summary_val
except Exception as e:
    print("抓取九天預報失敗:", e)

# 2. 抓取昨日全日實際雨量（自動編碼偵測 + 多格式日期比對 + 門檻 >= 0.5 毫米）
try:
    yes_dt = now - timedelta(days=1)
    # 兼容「1月1日」或「1 月 1 日」任何位置出現於報告前半段
    date_pattern = rf"{yes_dt.month}\s*月\s*{yes_dt.day}\s*日"

    yeswx_url = "https://" + "www.hko.gov.hk" + "/textonly/v2/pastwx/ryesctxt.htm"
    res = requests.get(yeswx_url, timeout=15)
    res.encoding = res.apparent_encoding or "utf-8"
    clean_text = re.sub(r"<[^>]+>", " ", res.text)
    clean_text = re.sub(r"\s+", " ", clean_text)

    # 只檢查報告頭 300 個字內有否出現昨日日期（避免誤中內文其他日期）
    header_text = clean_text[:300]
    if re.search(date_pattern, header_text):
        match = re.search(r"雨\s*量[^\d微無]{0,15}([\d.]+|微量|無)", clean_text)
        if match:
            val = match.group(1)
            print(f"成功抓到 {yesterday_str} 雨量：{val}")
            if val in ("微量", "無"):
                actual_text = "無"
            else:
                actual_text = "有" if float(val) >= 0.5 else "無"
        else:
            print("找不到雨量數值，原文：", clean_text[:250])
            actual_text = "待定"
    else:
        print("日期未吻合，報告開頭：", header_text)
        actual_text = "待定"
except Exception as e:
    print("抓取昨日全日雨量失敗:", e)
    actual_text = "待定"

# 3. 更新昨日實際結果，並分別結算 0d / 3d / 7d 準確度
if yesterday_str in records and actual_text in ["有", "無"]:
    records[yesterday_str]["actual"] = actual_text
    for tag in ["0d", "3d", "7d"]:
        pred_val = records[yesterday_str][f"pred_{tag}"]
        if pred_val in ["有", "無"]:
            records[yesterday_str][f"acc_{tag}"] = (pred_val == actual_text)

with open(DATA_FILE, "w", encoding="utf-8") as f:
    json.dump(records, f, ensure_ascii=False, indent=2, sort_keys=True)
