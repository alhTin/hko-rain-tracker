import json
import os
import requests
from datetime import datetime, timedelta, timezone

HKT = timezone(timedelta(hours=8))
now = datetime.now(HKT)
today_str = now.strftime("%Y-%m-%d")
yesterday_str = (now - timedelta(days=1)).strftime("%Y-%m-%d")

DATA_FILE = "data.json"

# 1. 讀取現有紀錄
if os.path.exists(DATA_FILE):
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        records = json.load(f)
else:
    records = {}

# 2. 抓取今日預測 (HKO 9-day forecast API)
# 雨天圖示編號 (53-65 為各種雨天/雷暴)
RAIN_ICONS = {53, 54, 60, 61, 62, 63, 64, 65}

try:
    fnd_res = requests.get("https://weather.gov.hk", timeout=10).json()
    today_forecast = fnd_res["weatherForecast"][0]
    icon = today_forecast.get("ForecastIcon")
    psr = today_forecast.get("PSR", "")
    
    # 判斷有雨/無雨：圖示屬雨天，或降雨概率為中高/高
    is_rain_pred = (icon in RAIN_ICONS) or (psr in ["中高", "高"])
    pred_text = "有" if is_rain_pred else "無"
except Exception as e:
    print("抓取預報失敗:", e)
    pred_text = "待定"

# 寫入今日預測
if today_str not in records:
    records[today_str] = {"prediction": pred_text, "actual": "待定", "accurate": None}
else:
    records[today_str]["prediction"] = pred_text

# 3. 抓取昨日實際結果 (透過天文台昨日雨量/天氣報告 API)
# 註：天文台開放數據的昨日總雨量可從氣候資料或氣象站累計雨量推算
try:
    # 使用天文台過去24小時/昨日雨量數據接口
    rain_res = requests.get("https://weather.gov.hk", timeout=10).json()
    # 檢查過去紀錄是否有雨量 > 0
    has_rain = any(float(item.get("value", 0)) > 0 for item in rain_res.get("hourlyRainfall", []) if item.get("value", "").replace('.','',1).isdigit())
    actual_text = "有" if has_rain else "無"
except Exception as e:
    print("抓取實際雨量失敗:", e)
    actual_text = "無"

# 更新昨日實際結果與準確度
if yesterday_str in records and records[yesterday_str]["prediction"] in ["有", "無"]:
    records[yesterday_str]["actual"] = actual_text
    records[yesterday_str]["accurate"] = (records[yesterday_str]["prediction"] == actual_text)

# 4. 儲存回 data.json
with open(DATA_FILE, "w", encoding="utf-8") as f:
    json.dump(records, f, ensure_ascii=False, indent=2, sort_keys=True)
