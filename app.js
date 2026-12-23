// ==========================================
// 1. 網站簡介文案設定（支援 HTML 超連結）
// ==========================================
const INTRO_PARAGRAPHS = [
  "本網站用作長期自動紀錄香港天文台每日降雨預測，並與實際結果作比對。",
  "系統於 2026 年 12 月 24 日正式啟動（並補入當週 12 月 20 日起之官方天氣稿紀錄）。每日香港時間 00:00 自動抓取天文台當日天氣預報（分為「有」或「無」雨），並於翌日 00:15 核對前一日實際有否錄得雨量，自動計算每週、每月及全年嘅預測準確度。",
  "預測判定取決於天氣標記(Weather Icon)、降雨概率(PSR)及文字說明。天氣標記若為落雨或雷暴圖案(即編號53、54、62-65，說明為「間有陽光幾陣驟雨」、「短暫陽光有驟雨」、「微雨」、「雨」、「大雨」、「雷暴」)；或降雨概率為「中高」或「高」；或文字說明內提及「雨」或「雷暴」，則判定為預測「有雨」。",
  "實際結果取決於天文台「昨日天氣及輻射水平資料」的「雨量」，大於 0毫米 或 「微量」則判定為實際有雨。",
  "日常有感香港天文台預測恍如星座運程毫不準確，又似方唐鏡彈入彈出，特此設站紀錄自娛。天文台定下「九天預報」，然天有不測之風雲，要求九天前便即準確未免苛求，而我認為市民至少得為當日打算，諸如應該出門遊玩、出門應否帶傘等，故只以當日 00:00 預測作定案。",
  '參考資料 1：<a href="https://www.hko.gov.hk/tc/textonly/explain/wxicon.htm" target="_blank" rel="noopener noreferrer" style="color: #ffffff; text-decoration: underline;">香港天文台「天氣標記」說明</a>',
  '參考資料 2：<a href="https://www.hko.gov.hk/tc/wxinfo/pastwx/ryeswx.htm" target="_blank" rel="noopener noreferrer" style="color: #ffffff; text-decoration: underline;">香港天文台「昨日天氣及輻射水平資料」</a>'
];

// ==========================================
// 2. 全域狀態與初始化
// ==========================================
let weatherData = [];
let currentView = 'today'; // 預設顯示「今日」

document.addEventListener('DOMContentLoaded', () => {
  initMenuToggle();
  fetchData();
});

function initMenuToggle() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const navList = document.getElementById('nav-list');
  if (menuBtn && navList) {
    menuBtn.addEventListener('click', () => {
      navList.classList.toggle('open');
    });
  }
}

async function fetchData() {
  try {
    const res = await fetch(`data.json?t=${Date.now()}`);
    if (!res.ok) throw new Error('無法讀取 data.json');
    const json = await res.json();
    weatherData = Array.isArray(json) ? json : (json.records || []);
    weatherData.sort((a, b) => a.date.localeCompare(b.date));
    selectView(currentView);
  } catch (err) {
    console.error(err);
    document.getElementById('main-content').innerHTML = 
      `<div class="box"><p>讀取資料失敗，請確認 data.json 是否存在。</p></div>`;
  }
}

// ==========================================
// 3. 視圖切換主控台 (selectView)
// ==========================================
function selectView(view) {
  currentView = view;

  // 更新選單高亮狀態
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });

  // 手機版點選後自動收起選單
  const navList = document.getElementById('nav-list');
  if (navList) navList.classList.remove('open');

  const container = document.getElementById('main-content');
  if (!container) return;

  if (view === 'intro') {
    renderIntro(container);
  } else if (view === 'today') {
    renderToday(container);
  } else if (view === 'week') {
    renderWeekly(container);
  } else if (view === 'month') {
    renderGroupedByPeriod(container, 'month');
  } else if (view === 'year') {
    renderGroupedByPeriod(container, 'year');
  }
}

// ==========================================
// 4. 渲染「簡介」與「今日」分頁
// ==========================================
function renderIntro(container) {
  const html = INTRO_PARAGRAPHS.map(text => `<p style="margin-bottom: 14px; line-height: 1.7;">${text}</p>`).join('');
  container.innerHTML = `
    <div class="view-header">
      <h2>網站簡介與判定機制</h2>
    </div>
    <div class="box" style="padding: 20px;">
      ${html}
    </div>
  `;
}

function renderToday(container) {
  const todayStr = getHKDateString(0);
  const record = weatherData.find(r => r.date === todayStr) || weatherData[weatherData.length - 1];

  if (!record) {
    container.innerHTML = `<div class="box"><p>暫無今日紀錄。</p></div>`;
    return;
  }

  const predText = record.prediction || '待定';
  const actualText = record.actual || '待定';
  const isCorrect = (predText !== '待定' && actualText !== '待定') 
    ? (predText === actualText ? '準確 ✓' : '不準確 ✗') 
    : '待結算';

  container.innerHTML = `
    <div class="view-header">
      <h2>今日預測 (${record.date})</h2>
    </div>
    <div class="box" style="padding: 20px;">
      <p style="font-size: 1.1rem; margin-bottom: 12px;"><strong>00:00 預測降雨：</strong> ${predText}</p>
      <p style="font-size: 1.1rem; margin-bottom: 12px;"><strong>實際降雨結果：</strong> ${actualText}</p>
      <p style="font-size: 1.1rem; margin-bottom: 12px;"><strong>預測狀態：</strong> ${isCorrect}</p>
      ${record.detail ? `<p style="color: #aaa; font-size: 0.9rem; margin-top: 16px;">官方天氣稿摘要：${record.detail}</p>` : ''}
    </div>
  `;
}

// ==========================================
// 5. 渲染「按週顯示」
// ==========================================
function renderWeekly(container) {
  const weeks = groupRecordsIntoWeeks(weatherData);
  if (weeks.length === 0) {
    container.innerHTML = `<div class="box"><p>暫無紀錄。</p></div>`;
    return;
  }

  // 最新一週放最頂
  const reversedWeeks = [...weeks].reverse();
  const blocksHtml = reversedWeeks.map((w, idx) => {
    const weekNum = weeks.length - idx;
    const acc = calcAccuracy(w.days);
    return buildWeekBlockHTML(`第 ${weekNum} 週 (${w.startDate} 至 ${w.endDate})`, w.days, acc);
  }).join('');

  container.innerHTML = `
    <div class="view-header">
      <h2>按週顯示</h2>
    </div>
    ${blocksHtml}
  `;
}

// ==========================================
// 6. 渲染「按月顯示」與「按年顯示」（以週為單位）
// ==========================================
function renderGroupedByPeriod(container, mode) {
  if (weatherData.length === 0) {
    container.innerHTML = `<div class="box"><p>暫無紀錄。</p></div>`;
    return;
  }

  // 取得最新一筆資料所屬的月份或年份
  const latestDate = weatherData[weatherData.length - 1].date;
  const targetPrefix = mode === 'month' ? latestDate.slice(0, 7) : latestDate.slice(0, 4);
  const titleText = mode === 'month' ? `按月顯示 (${targetPrefix})` : `按年顯示 (${targetPrefix})`;

  const periodRecords = weatherData.filter(r => r.date.startsWith(targetPrefix));
  const periodAcc = calcAccuracy(periodRecords);
  const weeks = groupRecordsIntoWeeks(periodRecords);

  // 最新週在最上方，且只顯示已開始紀錄之週數
  const reversedWeeks = [...weeks].reverse();
  const blocksHtml = reversedWeeks.map((w, idx) => {
    const weekIndexInPeriod = weeks.length - idx;
    const label = `第 ${weekIndexInPeriod} 週`;
    const weekAcc = calcAccuracy(w.days);
    return buildWeekBlockHTML(label, w.days, weekAcc);
  }).join('');

  container.innerHTML = `
    <div class="view-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
      <h2>${titleText}</h2>
      <span class="accuracy-badge" style="border: 1px solid #fff; padding: 4px 10px; font-weight: bold;">
        ${mode === 'month' ? '本月' : '全年'}準確度：${periodAcc}
      </span>
    </div>
    ${blocksHtml}
  `;
}

// ==========================================
// 7. 表格建構器（支援電腦版橫向 + 手機版直向行列倒轉）
// ==========================================
function buildWeekBlockHTML(cornerLabel, days, weekAcc) {
  const dayNames = ['日', '一', '二', '三', '四', '五', '六'];

  // 電腦版：橫向表格（日期在頂列，項目在左欄）
  const desktopHeaders = days.map(d => {
    const dt = new Date(d.date + 'T00:00:00+08:00');
    const shortDate = d.date.slice(5);
    const dayName = dayNames[dt.getDay()];
    return `<th>${shortDate}<br>(${dayName})</th>`;
  }).join('');

  const desktopPredRow = days.map(d => `<td>${d.prediction || '待定'}</td>`).join('');
  const desktopActualRow = days.map(d => `<td>${d.actual || '待定'}</td>`).join('');
  const desktopResultRow = days.map(d => `<td>${formatResultSymbol(d.prediction, d.actual)}</td>`).join('');

  // 手機版：直向行列倒轉（日期在左欄，項目在頂列）
  const mobileRows = days.map(d => {
    const dt = new Date(d.date + 'T00:00:00+08:00');
    const shortDate = d.date.slice(5);
    const dayName = dayNames[dt.getDay()];
    return `
      <tr>
        <th>${shortDate} (${dayName})</th>
        <td>${d.prediction || '待定'}</td>
        <td>${d.actual || '待定'}</td>
        <td>${formatResultSymbol(d.prediction, d.actual)}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="box week-card" style="margin-bottom: 20px;">
      <div class="week-card-header" style="display: flex; justify-content: space-between; padding: 10px 14px; border-bottom: 1px solid #fff;">
        <strong>${cornerLabel}</strong>
        <span>本週準確度：${weekAcc}</span>
      </div>

      <!-- 電腦版橫向表格 -->
      <div class="desktop-table-wrap">
        <table class="weather-table">
          <thead>
            <tr>
              <th>項目</th>
              ${desktopHeaders}
            </tr>
          </thead>
          <tbody>
            <tr><th>預測</th>${desktopPredRow}</tr>
            <tr><th>實際</th>${desktopActualRow}</tr>
            <tr><th>結果</th>${desktopResultRow}</tr>
          </tbody>
        </table>
      </div>

      <!-- 手機版直向行列倒轉表格 -->
      <div class="mobile-table-wrap">
        <table class="weather-table">
          <thead>
            <tr>
              <th>日期</th>
              <th>預測</th>
              <th>實際</th>
              <th>結果</th>
            </tr>
          </thead>
          <tbody>
            ${mobileRows}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ==========================================
// 8. 工具函式：分週、計算準確度、日期處理
// ==========================================
function groupRecordsIntoWeeks(records) {
  if (!records || records.length === 0) return [];
  const weeks = [];
  let currentWeek = null;

  records.forEach(rec => {
    const dt = new Date(rec.date + 'T00:00:00+08:00');
    const dayOfWeek = dt.getDay(); // 0 = 週日, 6 = 週六
    // 以週日作為每週第一日計算週起始日
    const sunday = new Date(dt);
    sunday.setDate(dt.getDate() - dayOfWeek);
    const weekKey = sunday.toISOString().slice(0, 10);

    if (!currentWeek || currentWeek.weekKey !== weekKey) {
      currentWeek = {
        weekKey: weekKey,
        startDate: rec.date,
        endDate: rec.date,
        days: []
      };
      weeks.push(currentWeek);
    }
    currentWeek.days.push(rec);
    currentWeek.endDate = rec.date;
  });

  return weeks;
}

function calcAccuracy(records) {
  let valid = 0;
  let correct = 0;
  records.forEach(r => {
    if (r.prediction && r.actual && r.prediction !== '待定' && r.actual !== '待定') {
      valid++;
      if (r.prediction === r.actual) correct++;
    }
  });
  if (valid === 0) return '尚無數據';
  const pct = Math.round((correct / valid) * 100);
  return `${pct}% (${correct}/${valid})`;
}

function formatResultSymbol(pred, actual) {
  if (!pred || !actual || pred === '待定' || actual === '待定') return '-';
  return pred === actual ? '✓' : '✗';
}

function getHKDateString(offsetDays = 0) {
  const now = new Date();
  const hkTime = new Date(now.getTime() + (8 * 60 * 60 * 1000) + (offsetDays * 86400000));
  return hkTime.toISOString().slice(0, 10);
}
