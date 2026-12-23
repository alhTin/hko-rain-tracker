import json
import os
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

RAIN_ICONS = {53, 54, 60, 61, 62, 63, 64, 65}

try:
    fnd_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=fnd&lang=tc"
    fnd_res = requests.get(fnd_url, timeout=10).json()
    today_forecast = next(iter(fnd_res.get("weatherForecast", [])), {})
    icon = today_forecast.get("ForecastIcon")
    psr = today_forecast.get("PSR", "")
    is_rain_pred = (icon in RAIN_ICONS) or (psr in ["中高", "高"])
    pred_text = "有" if is_rain_pred else "無"
except Exception as e:
    print("抓取預報失敗:", e)
    pred_text = "待定"

if today_str not in records:
    records[today_str] = {"prediction": pred_text, "actual": "待定", "accurate": None}
else:
    records[today_str]["prediction"] = pred_text

try:
    rain_url = "https://" + "data.weather.gov.hk/weatherAPI/opendata/hourlyRainfall.php?lang=tc"
    rain_res = requests.get(rain_url, timeout=10).json()
    has_rain = any(
        float(item.get("value", 0)) > 0
        for item in rain_res.get("hourlyRainfall", [])
        if str(item.get("value", "")).replace(".", "", 1).isdigit()
    )
    actual_text = "有" if has_rain else "無"
except Exception as e:
    print("抓取實際雨量失敗:", e)
    actual_text = "無"

if yesterday_str in records and records[yesterday_str]["prediction"] in ["有", "無"]:
    records[yesterday_str]["actual"] = actual_text
    records[yesterday_str]["accurate"] = (records[yesterday_str]["prediction"] == actual_text)

with open(DATA_FILE, "w", encoding="utf-8") as f:
    json.dump(records, f, ensure_ascii=False, indent=2, sort_keys=True)
