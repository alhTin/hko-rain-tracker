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

# ==========================================
# 0. 舊版 data.json 自動無縫遷移成新版格式
# ==========================================
def ensure_record_schema(rec):
    # 若為舊版格式（只有 prediction / accurate），自動轉為 0d 欄位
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

# ==========================================
# 工具函式：判定有/無雨 及 節錄「晴/陰/雨/雷」
# ==========================================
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
    # 按句號拆分完整句子
    sentences = [s.strip() for s in weather_text.split("。") if s.strip()]

    # 第一優先：包含「雨」或「雷」的句子（例如「多雲，有雨，雨勢有時頗大」）
    for s in sentences:
        if any(kw in s for kw in ("雨", "雷")):
            return s

    # 第二優先：無雨雷時，節錄包含陰晴相關字眼的分句（例如「部分時間有陽光」）
    clauses = [c.strip() for c in re.split(r"[。，,]", weather_text) if c.strip()]
    for c in clauses:
        if any(kw in c for kw in SKY_KEYWORDS):
            return c

    return clauses[0][:14] if clauses else ""

# ==========================================
# 1. 抓取九天預報（同時寫入當日 D+0、三日後 D+3、七日後 D+7）
# ==========================================
try:
    fnd_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=fnd&lang=tc"
    fnd_res = requests.get(fnd_url, timeout=10).json()
    forecast_list = fnd_res.get("weatherForecast", [])

    # 建立 YYYY-MM-DD -> 預報物件 的對照表
    forecast_by_date = {}
    for item in forecast_list:
        raw_d = str(item.get("forecastDate", ""))
        if len(raw_d) == 8:
            fmt_d = f"{raw_d[:4]}-{raw_d[4:6]}-{raw_d[6:8]}"
            forecast_by_date[fmt_d] = item

    # 分別寫入今日（0d）、三日後（3d）、七日後（7d）
    for offset, tag in [(0, "0d"), (3, "3d"), (7, "7d")]:
        target_date = (now + timedelta(days=offset)).strftime("%Y-%m-%d")
        f_item = forecast_by_date.get(target_date)
        pred_val = evaluate_rain_pred(f_item)
        summary_val = extract_weather_summary(f_item.get("forecastWeather", "")) if f_item else ""

        if target_date not in records:
            records[target_date] = ensure_record_schema({})

        pred_key = f"pred_{tag}"
        sum_key = f"summary_{tag}"

        # 防覆寫機制：已有「有/無」定案則保留，僅當「待定」時寫入
        if records[target_date][pred_key] == "待定" and pred_val != "待定":
            records[target_date][pred_key] = pred_val
        if not records[target_date][sum_key] and summary_val:
            records[target_date][sum_key] = summary_val

except Exception as e:
    print("抓取九天預報失敗:", e)

# ==========================================
# 2. 抓取昨日全日實際雨量（採用 >= 0.5 毫米為「有」雨門檻）
# ==========================================
try:
    yeswx_url = "https://" + "www.hko.gov.hk/tc/wxinfo/pastwx/ryeswx.htm"
    res = requests.get(yeswx_url, timeout=10)
    res.encoding = "utf-8"
    html = res.text

    clean_text = re.sub(r"<[^>]+>", " ", html)
    clean_text = re.sub(r"\s+", " ", clean_text)

    match = re.search(r"雨量[^\d微無]*([\d.]+|微量|無)", clean_text)
    if match:
        val = match.group(1)
        if val in ("微量", "無"):
            actual_text = "無"
        else:
            actual_text = "有" if float(val) >= 0.5 else "無"
    else:
        # 備用方案：開放數據 24 小時雨量
        rhr_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc"
        rhr_res = requests.get(rhr_url, timeout=10).json()
        rainfall_data = rhr_res.get("rainfall", {}).get("data", [])
        has_rain = any(float(station.get("max", 0)) >= 0.5 for station in rainfall_data)
        actual_text = "有" if has_rain else "無"
except Exception as e:
    print("抓取昨日全日雨量失敗:", e)
    actual_text = "待定"

# ==========================================
# 3. 更新昨日實際結果，並分別結算 0d / 3d / 7d 準確度
# ==========================================
if yesterday_str in records and actual_text in ["有", "無"]:
    records[yesterday_str]["actual"] = actual_text
    for tag in ["0d", "3d", "7d"]:
        pred_val = records[yesterday_str][f"pred_{tag}"]
        if pred_val in ["有", "無"]:
            records[yesterday_str][f"acc_{tag}"] = (pred_val == actual_text)

with open(DATA_FILE, "w", encoding="utf-8") as f:
    json.dump(records, f, ensure_ascii=False, indent=2, sort_keys=True)
