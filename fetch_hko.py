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

# 1. 抓取今日預測（三重檢測：圖示 OR 降雨概率中高/高 OR 內文包含「雨/雷暴」）
RAIN_ICONS = {53, 54, 62, 63, 64, 65}
RAIN_KEYWORDS = ("雨", "雷暴")

try:
    fnd_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=fnd&lang=tc"
    fnd_res = requests.get(fnd_url, timeout=10).json()
    today_forecast = next(iter(fnd_res.get("weatherForecast", [])), {})

    icon = today_forecast.get("ForecastIcon")
    psr = today_forecast.get("PSR", "")
    weather_text = today_forecast.get("forecastWeather", "")

    has_rain_icon = icon in RAIN_ICONS
    has_high_psr = psr in ["中高", "高"]
    has_rain_text = any(kw in weather_text for kw in RAIN_KEYWORDS)

    is_rain_pred = has_rain_icon or has_high_psr or has_rain_text
    pred_text = "有" if is_rain_pred else "無"
except Exception as e:
    print("抓取預報失敗:", e)
    pred_text = "待定"

if today_str not in records:
    records[today_str] = {"prediction": pred_text, "actual": "待定", "accurate": None}
elif records[today_str]["prediction"] == "待定":
    records[today_str]["prediction"] = pred_text

# 2. 抓取昨日全日 24 小時實際雨量（讀取天文台官方「昨日天氣及輻射水平資料」）
try:
    yeswx_url = "https://" + "www.hko.gov.hk/tc/wxinfo/pastwx/ryeswx.htm"
    res = requests.get(yeswx_url, timeout=10)
    res.encoding = "utf-8"
    html = res.text

    # 清除 HTML 標籤，抽出純文字檢查「雨量」一欄
    clean_text = re.sub(r"<[^>]+>", " ", html)
    clean_text = re.sub(r"\s+", " ", clean_text)

    # 尋找「雨量」字眼後面的數值或「微量」
    match = re.search(r"雨量[^\d微無]*([\d.]+|微量|無)", clean_text)
    if match:
        val = match.group(1)
        if val == "微量":
            actual_text = "有"
        elif val == "無":
            actual_text = "無"
        else:
            actual_text = "有" if float(val) > 0 else "無"
    else:
        # 備用方案：讀取天文台過去24小時雨量開放數據
        rhr_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc"
        rhr_res = requests.get(rhr_url, timeout=10).json()
        rainfall_data = rhr_res.get("rainfall", {}).get("data", [])
        has_rain = any(float(station.get("max", 0)) > 0 for station in rainfall_data)
        actual_text = "有" if has_rain else "無"
except Exception as e:
    print("抓取昨日全日雨量失敗:", e)
    actual_text = "待定"

# 更新昨日實際結果與準確度
if yesterday_str in records and records[yesterday_str]["prediction"] in ["有", "無"] and actual_text in ["有", "無"]:
    records[yesterday_str]["actual"] = actual_text
    records[yesterday_str]["accurate"] = (records[yesterday_str]["prediction"] == actual_text)

with open(DATA_FILE, "w", encoding="utf-8") as f:
    json.dump(records, f, ensure_ascii=False, indent=2, sort_keys=True)
