var rawData = {};
var WEEKDAYS = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
var currentHorizon = "0d"; // "0d" = 當日預測, "3d" = 三日前預測, "7d" = 七日前預測
var currentViewState = { type: "today", value: null, label: null };

// 你可以隨時喺度修改「簡介」頁面顯示嘅文字（支援內文直接放 <a> 超連結）
var INTRO_PARAGRAPHS = [
  "本網站用作長期自動紀錄香港天文台每日降雨預測，並與實際結果作比對。",
  "網站於 2026 年 12 月 24 日開始運作（並補入當週 12 月 20 日起之官方天氣稿紀錄）。香港時間每日 00:01 自動抓取天文台當日、三日後及七日後之天氣預報（分為「有」或「無」雨，並節錄陰晴雨雷摘要），於 00:16 核對前一日實際是否有雨，並計算每週、每月及全年的預測準確度、空報率及漏報率。",
  "「三日前預測」意指 1 號 00:00 時預測的 4 號天氣，實際其實是由發佈當日起計第四天；「七日前預測」同理，是 1 號 00:00 時預測的 8 號天氣。",
  '預測判定取決於「<a href="https://www.hko.gov.hk/tc/textonly/explain/wxicon.htm" target="_blank" rel="noopener noreferrer" style="color: #ffffff; text-decoration: underline;">天氣標記</a>」(Weather Icon)、降雨概率(PSR)及文字說明。天氣標記若為落雨或雷暴圖案(即編號53、54、62-65，說明為「間有陽光幾陣驟雨」、「短暫陽光有驟雨」、「微雨」、「雨」、「大雨」、「雷暴」)；或降雨概率為「中高」或「高」；或文字說明內提及「雨」或「雷暴」，則判定為預測「有雨」。',
  '實際結果取決於天文台「<a href="https://www.hko.gov.hk/tc/wxinfo/pastwx/ryes.htm" target="_blank" rel="noopener noreferrer" style="color: #ffffff; text-decoration: underline;">昨日天氣及輻射水平資料</a>」的「雨量」，達 0.5 毫米或以上則判定為實際有雨。',
  "日常有感香港天文台預測恍如星座運程毫不準確，又似方唐鏡彈出彈入，特此設站紀錄自娛。天文台定下「九天預報」，然天有不測之風雲，要求九天前便即準確未免苛求，而我認為市民至少得為當日打算，諸如應否出門遊玩、出門應否帶傘等，故紀錄以當日 00:00 發佈之預測為主，輔以三及七日前預測以供參考。"
];

async function init() {
  try {
    var res = await fetch("data.json?t=" + Date.now());
    if (!res.ok) throw new Error("No data.json yet");
    rawData = await res.json();
  } catch (e) {
    rawData = {};
  }
  buildSidebar();
  selectView("today");
}

function setHorizon(horizon) {
  currentHorizon = horizon;
  selectView(currentViewState.type, currentViewState.value, currentViewState.label);
}

function buildHorizonBar() {
  var bar = document.createElement("div");
  bar.className = "horizon-bar";
  var options = [
    { key: "0d", text: "當日預測（00:00）" },
    { key: "3d", text: "三日前預測（D-3）" },
    { key: "7d", text: "七日前預測（D-7）" }
  ];
  options.forEach(function(opt) {
    var btn = document.createElement("button");
    btn.className = "horizon-btn" + (currentHorizon === opt.key ? " active" : "");
    btn.textContent = opt.text;
    btn.onclick = function() { setHorizon(opt.key); };
    bar.appendChild(btn);
  });
  return bar;
}

function toggleMobileMenu() {
  var nav = document.getElementById("nav-container");
  nav.classList.toggle("open");
}

function closeMobileMenu() {
  var nav = document.getElementById("nav-container");
  nav.classList.remove("open");
}

function toggleGroup(id, el) {
  var list = document.getElementById(id);
  list.classList.toggle("collapsed");
  el.textContent = el.textContent.indexOf("▼") !== -1
    ? el.textContent.replace("▼", "▶")
    : el.textContent.replace("▶", "▼");
}

function getSunday(dateStr) {
  var d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function formatDate(d) {
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

// 兼容新舊格式並根據 currentHorizon 取出對應預測、摘要及準確度
function getRecordForDate(ds) {
  var todayStr = formatDate(new Date());
  var raw = rawData[ds];

  if (raw) {
    var predKey = "pred_" + currentHorizon;
    var sumKey = "summary_" + currentHorizon;
    var accKey = "acc_" + currentHorizon;

    var predVal = raw[predKey] !== undefined ? raw[predKey] : (currentHorizon === "0d" ? raw.prediction : "待定");
    var sumVal = raw[sumKey] || "";
    var actualVal = raw.actual || "待定";
    var accVal = null;
    if ((predVal === "有" || predVal === "無") && (actualVal === "有" || actualVal === "無")) {
      accVal = (predVal === actualVal);
    }

    // 若是未來日期且該時效尚未抓到預測，顯示「待定」
    if (!predVal) predVal = "待定";
    if (ds < todayStr && predVal === "待定" && actualVal === "待定") {
      return { prediction: "未開始紀錄", actual: "未開始紀錄", accurate: null, summary: "" };
    }
    return { prediction: predVal, actual: actualVal, accurate: accVal, summary: sumVal };
  }

  if (ds < todayStr) {
    return { prediction: "未開始紀錄", actual: "未開始紀錄", accurate: null, summary: "" };
  }
  return { prediction: "待定", actual: "待定", accurate: null, summary: "" };
}

// 計算某週（以週日日期為準）屬於當月真實月曆第幾週（第1至5/6週）
function getMonthWeekLabel(sunStr) {
  var sun = new Date(sunStr + "T00:00:00");
  var firstDay = new Date(sun.getFullYear(), sun.getMonth(), 1).getDay();
  var weekOfMonth = Math.ceil((sun.getDate() + firstDay) / 7);
  return "第" + weekOfMonth + "週";
}

// 計算某週屬於當年（以週日所屬年份為準）第幾週（第1至52/53週）
function getYearWeekLabel(sunStr) {
  var sun = new Date(sunStr + "T00:00:00");
  var year = sun.getFullYear();
  var jan1 = new Date(year, 0, 1);
  var firstSun = new Date(jan1);
  firstSun.setDate(jan1.getDate() - jan1.getDay());
  var diffDays = Math.round((sun - firstSun) / 86400000);
  var weekNum = Math.floor(diffDays / 7) + 1;
  return "第" + weekNum + "週";
}

// 統一產生週標題（以週日決定所屬年月；若跨月或跨年則顯示完整月日範圍）
function formatWeekTitle(sun) {
  var sat = new Date(sun);
  sat.setDate(sun.getDate() + 6);
  var year = sun.getFullYear();
  var month = sun.getMonth() + 1;
  var firstDay = new Date(year, sun.getMonth(), 1).getDay();
  var weekOfMonth = Math.ceil((sun.getDate() + firstDay) / 7);
  var rangeText = (sun.getMonth() === sat.getMonth())
    ? "(" + sun.getDate() + "-" + sat.getDate() + "日)"
    : "(" + (sun.getMonth() + 1) + "月" + sun.getDate() + "日-" + (sat.getMonth() + 1) + "月" + sat.getDate() + "日)";
  return year + "年" + month + "月第" + weekOfMonth + "週" + rangeText;
}

function buildSidebar() {
  var todayStr = formatDate(new Date());
  var dates = Object.keys(rawData).filter(function(ds) { return ds <= todayStr; }).sort();
  if (dates.indexOf(todayStr) === -1) dates.push(todayStr);

  var weeksMap = new Map();
  var monthsSet = new Set();
  var yearsSet = new Set();

  dates.forEach(function(ds) {
    var sun = getSunday(ds);
    var sunStr = formatDate(sun);
    var yearStr = String(sun.getFullYear());
    var monthKey = yearStr + "-" + String(sun.getMonth() + 1).padStart(2, "0");
    var label = formatWeekTitle(sun);

    weeksMap.set(sunStr, { sunStr: sunStr, year: yearStr, monthKey: monthKey, label: label });
    monthsSet.add(ds.slice(0, 7));
    yearsSet.add(ds.slice(0, 4));
  });

  // 1. 按週顯示（三層收納：年份 -> 月份 -> 各週，僅最新年份與最新月份預設展開）
  var weekList = document.getElementById("week-list");
  weekList.innerHTML = "";
  var weeksByYearMonth = {};
  Array.from(weeksMap.values()).reverse().forEach(function(w) {
    if (!weeksByYearMonth[w.year]) weeksByYearMonth[w.year] = {};
    if (!weeksByYearMonth[w.year][w.monthKey]) weeksByYearMonth[w.year][w.monthKey] = [];
    weeksByYearMonth[w.year][w.monthKey].push(w);
  });

  Object.keys(weeksByYearMonth).sort().reverse().forEach(function(y, yIdx) {
    var isLatestYear = (yIdx === 0);
    var yearSubId = "week-year-" + y;

    var yHeader = document.createElement("div");
    yHeader.className = "nav-item";
    yHeader.style.fontWeight = "bold";
    yHeader.textContent = y + "年" + (isLatestYear ? "▼" : "▶");
    yHeader.onclick = function() { toggleGroup(yearSubId, yHeader); };
    weekList.appendChild(yHeader);

    var ySubList = document.createElement("div");
    ySubList.id = yearSubId;
    ySubList.className = "nav-list" + (isLatestYear ? "" : " collapsed");

    Object.keys(weeksByYearMonth[y]).sort().reverse().forEach(function(mk, mIdx) {
      var isLatestMonth = (isLatestYear && mIdx === 0);
      var monthSubId = "week-month-" + mk;
      var moNum = parseInt(mk.split("-")[1], 10);

      var mHeader = document.createElement("div");
      mHeader.className = "nav-item";
      mHeader.style.fontWeight = "bold";
      mHeader.textContent = moNum + "月" + (isLatestMonth ? "▼" : "▶");
      mHeader.onclick = function() { toggleGroup(monthSubId, mHeader); };
      ySubList.appendChild(mHeader);

      var mSubList = document.createElement("div");
      mSubList.id = monthSubId;
      mSubList.className = "nav-list" + (isLatestMonth ? "" : " collapsed");

      weeksByYearMonth[y][mk].forEach(function(w) {
        var div = document.createElement("div");
        div.className = "nav-item";
        div.textContent = w.label;
        div.onclick = function() { selectView("week", w.sunStr, w.label); };
        mSubList.appendChild(div);
      });

      ySubList.appendChild(mSubList);
    });

    weekList.appendChild(ySubList);
  });

  // 2. 按月顯示（兩層收納：年份 -> 各月，僅最新年份預設展開）
  var monthList = document.getElementById("month-list");
  monthList.innerHTML = "";
  var monthsByYear = {};
  Array.from(monthsSet).sort().reverse().forEach(function(m) {
    var y = m.split("-")[0];
    if (!monthsByYear[y]) monthsByYear[y] = [];
    monthsByYear[y].push(m);
  });

  Object.keys(monthsByYear).sort().reverse().forEach(function(y, idx) {
    var isLatestYear = (idx === 0);
    var subListId = "month-year-" + y;

    var yearHeader = document.createElement("div");
    yearHeader.className = "nav-item";
    yearHeader.style.fontWeight = "bold";
    yearHeader.textContent = y + "年" + (isLatestYear ? "▼" : "▶");
    yearHeader.onclick = function() { toggleGroup(subListId, yearHeader); };
    monthList.appendChild(yearHeader);

    var subList = document.createElement("div");
    subList.id = subListId;
    subList.className = "nav-list" + (isLatestYear ? "" : " collapsed");

    monthsByYear[y].forEach(function(m) {
      var mo = m.split("-")[1];
      var div = document.createElement("div");
      div.className = "nav-item";
      div.textContent = y + "年" + parseInt(mo, 10) + "月";
      div.onclick = function() { selectView("month", m, y + "年" + parseInt(mo, 10) + "月"); };
      subList.appendChild(div);
    });

    monthList.appendChild(subList);
  });

  // 3. 按年顯示
  var yearList = document.getElementById("year-list");
  yearList.innerHTML = "";
  Array.from(yearsSet).sort().reverse().forEach(function(y) {
    var div = document.createElement("div");
    div.className = "nav-item";
    div.textContent = y + "年";
    div.onclick = function() { selectView("year", y, y + "年"); };
    yearList.appendChild(div);
  });
}


  var weekList = document.getElementById("week-list");
  weekList.innerHTML = "";
  Array.from(weeksMap.values()).reverse().forEach(function(w) {
    var div = document.createElement("div");
    div.className = "nav-item";
    div.textContent = w.label;
    div.onclick = function() { selectView("week", w.sunStr, w.label); };
    weekList.appendChild(div);
  });

  var monthList = document.getElementById("month-list");
  monthList.innerHTML = "";
  Array.from(monthsSet).sort().reverse().forEach(function(m) {
    var parts = m.split("-");
    var y = parts[0];
    var mo = parts[1];
    var div = document.createElement("div");
    div.className = "nav-item";
    div.textContent = y + "年" + parseInt(mo, 10) + "月";
    div.onclick = function() { selectView("month", m, y + "年" + parseInt(mo, 10) + "月"); };
    monthList.appendChild(div);
  });

  var yearList = document.getElementById("year-list");
  yearList.innerHTML = "";
  Array.from(yearsSet).sort().reverse().forEach(function(y) {
    var div = document.createElement("div");
    div.className = "nav-item";
    div.textContent = y + "年";
    div.onclick = function() { selectView("year", y, y + "年"); };
    yearList.appendChild(div);
  });
}
// 計算準確度、空報率（預測有實際無）、漏報率（預測無實際有）
function calcStats(dateList) {
  var valid = 0;
  var correct = 0;
  var falseAlarm = 0; // 空報
  var miss = 0;       // 漏報

  dateList.forEach(function(ds) {
    var rec = getRecordForDate(ds);
    if ((rec.prediction === "有" || rec.prediction === "無") && (rec.actual === "有" || rec.actual === "無")) {
      valid++;
      if (rec.prediction === rec.actual) {
        correct++;
      } else if (rec.prediction === "有" && rec.actual === "無") {
        falseAlarm++;
      } else if (rec.prediction === "無" && rec.actual === "有") {
        miss++;
      }
    }
  });

  if (valid === 0) {
    return { acc: "0.00%", fa: "0.00%", miss: "0.00%" };
  }
  return {
    acc: ((correct / valid) * 100).toFixed(2) + "%",
    fa: ((falseAlarm / valid) * 100).toFixed(2) + "%",
    miss: ((miss / valid) * 100).toFixed(2) + "%"
  };
}

function createAccuracyBox(labelText, statsObj) {
  var box = document.createElement("div");
  box.className = "accuracy-box";

  var itemAcc = document.createElement("div");
  itemAcc.className = "stat-item";
  itemAcc.textContent = labelText + "：" + statsObj.acc;

  var itemFa = document.createElement("div");
  itemFa.className = "stat-item stat-sub";
  itemFa.textContent = "空報：" + statsObj.fa;

  var itemMiss = document.createElement("div");
  itemMiss.className = "stat-item stat-sub";
  itemMiss.textContent = "漏報：" + statsObj.miss;

  box.appendChild(itemAcc);
  box.appendChild(itemFa);
  box.appendChild(itemMiss);
  return box;
}

function createAccuracyElement(labelText, statsObj) {
  var wrapper = document.createElement("div");
  wrapper.className = "accuracy-wrapper";
  wrapper.appendChild(createAccuracyBox(labelText, statsObj));
  return wrapper;
}

function buildCellContent(td, val, isAcc, accVal) {
  if (isAcc) {
    if (accVal === true) {
      var spanOk = document.createElement("span");
      spanOk.className = "icon-ok";
      spanOk.textContent = "✔";
      td.appendChild(spanOk);
    } else if (accVal === false) {
      var spanNo = document.createElement("span");
      spanNo.className = "icon-no";
      spanNo.textContent = "✘";
      td.appendChild(spanNo);
    }
  } else {
    var isEmpty = (val === "待定" || val === "未開始紀錄");
    if (isEmpty) {
      td.className = "cell-pending";
    } else if (val === "有") {
      td.className = "cell-rain";
    } else {
      td.className = "cell-data";
    }
    td.title = val;
    td.textContent = val;
  }
}

function renderWeekBlock(sunStr, showWeekAccuracy, cornerLabel) {
  var sun = new Date(sunStr + "T00:00:00");
  var block = document.createElement("div");
  block.className = "week-block";

  var daysData = [];
  var weekDates = [];

  for (var i = 0; i < 7; i++) {
    var cur = new Date(sun);
    cur.setDate(sun.getDate() + i);
    var ds = formatDate(cur);
    weekDates.push(ds);
    var rec = getRecordForDate(ds);
    var dateLabel = WEEKDAYS[i] + "(" + (cur.getMonth() + 1) + "月" + cur.getDate() + "日)";
    var mobileDateLabel = WEEKDAYS[i] + "\n(" + (cur.getMonth() + 1) + "月" + cur.getDate() + "日)";
    daysData.push({ dateLabel: dateLabel, mobileDateLabel: mobileDateLabel, rec: rec });
  }

  // 1. 建立電腦版（橫向）表格
  var dTable = document.createElement("table");
  dTable.className = "desktop-table";

  var dThead = document.createElement("thead");
  var dHeadRow = document.createElement("tr");
  var dCorner = document.createElement("th");
  dCorner.textContent = cornerLabel || "";
  dHeadRow.appendChild(dCorner);

  var dTbody = document.createElement("tbody");
  var predRow = document.createElement("tr");
  var predLabel = document.createElement("td");
  predLabel.textContent = "天文台預測";
  predRow.appendChild(predLabel);

  var actRow = document.createElement("tr");
  var actLabel = document.createElement("td");
  actLabel.textContent = "實際結果";
  actRow.appendChild(actLabel);

  var accRow = document.createElement("tr");
  var accLabel = document.createElement("td");
  accLabel.textContent = "預測準確";
  accRow.appendChild(accLabel);

  var sumRow = document.createElement("tr");
  var sumLabel = document.createElement("td");
  sumLabel.textContent = "天氣摘要";
  sumRow.appendChild(sumLabel);

  daysData.forEach(function(item) {
    var th = document.createElement("th");
    th.title = item.dateLabel;
    th.textContent = item.dateLabel;
    dHeadRow.appendChild(th);

    var tdPred = document.createElement("td");
    buildCellContent(tdPred, item.rec.prediction, false, null);
    predRow.appendChild(tdPred);

    var tdAct = document.createElement("td");
    buildCellContent(tdAct, item.rec.actual, false, null);
    actRow.appendChild(tdAct);

    var tdAcc = document.createElement("td");
    buildCellContent(tdAcc, null, true, item.rec.accurate);
    accRow.appendChild(tdAcc);

    var tdSum = document.createElement("td");
    tdSum.className = "cell-summary";
    tdSum.textContent = item.rec.summary || "-";
    tdSum.title = item.rec.summary || "";
    sumRow.appendChild(tdSum);
  });

  dThead.appendChild(dHeadRow);
  dTbody.appendChild(predRow);
  dTbody.appendChild(actRow);
  dTbody.appendChild(accRow);
  dTbody.appendChild(sumRow);
  dTable.appendChild(dThead);
  dTable.appendChild(dTbody);
  block.appendChild(dTable);

  // 2. 建立手機版（直向行列倒轉）表格
  var mTable = document.createElement("table");
  mTable.className = "mobile-table";

  var mThead = document.createElement("thead");
  var mHeadRow = document.createElement("tr");
  var mCols = [cornerLabel || "", "預測", "實際", "準確", "天氣摘要"];
  mCols.forEach(function(colText) {
    var th = document.createElement("th");
    th.textContent = colText;
    mHeadRow.appendChild(th);
  });
  mThead.appendChild(mHeadRow);

  var mTbody = document.createElement("tbody");
  daysData.forEach(function(item) {
    var tr = document.createElement("tr");

    var tdDate = document.createElement("td");
    tdDate.innerHTML = item.mobileDateLabel.replace("\n", "<br>");
    tr.appendChild(tdDate);

    var tdPred = document.createElement("td");
    buildCellContent(tdPred, item.rec.prediction, false, null);
    tr.appendChild(tdPred);

    var tdAct = document.createElement("td");
    buildCellContent(tdAct, item.rec.actual, false, null);
    tr.appendChild(tdAct);

    var tdAcc = document.createElement("td");
    buildCellContent(tdAcc, null, true, item.rec.accurate);
    tr.appendChild(tdAcc);

    var tdSum = document.createElement("td");
    tdSum.className = "cell-summary";
    tdSum.textContent = item.rec.summary || "-";
    tr.appendChild(tdSum);

    mTbody.appendChild(tr);
  });

  mTable.appendChild(mThead);
  mTable.appendChild(mTbody);
  block.appendChild(mTable);

  if (showWeekAccuracy) {
    block.appendChild(createAccuracyElement("本週準確度", calcStats(weekDates)));
  }

  return block;
}

function selectView(type, value, label) {
  currentViewState = { type: type, value: value, label: label };
  closeMobileMenu();

  var main = document.getElementById("main-content");
  main.innerHTML = "";
  var todayStr = formatDate(new Date());

  // 除「簡介」外，所有數據分頁頂部都顯示「當日預測 / 三日前預測 / 七日前預測」切換掣
  if (type !== "intro") {
    main.appendChild(buildHorizonBar());
  }

  var headerBar = document.createElement("div");
  headerBar.className = "header-bar";
  var titleEl = document.createElement("div");
  titleEl.className = "period-title";
  headerBar.appendChild(titleEl);

  var horizonSuffix = currentHorizon === "0d" ? "（當日 00:00 預測）" : (currentHorizon === "3d" ? "（三日前 D-3 預測）" : "（七日前 D-7 預測）");

  if (type === "intro") {
    titleEl.textContent = "關於本網站";
    main.appendChild(headerBar);
    var box = document.createElement("div");
    box.className = "intro-box";
    INTRO_PARAGRAPHS.forEach(function(html) {
      var p = document.createElement("p");
      p.innerHTML = html;
      box.appendChild(p);
    });
    main.appendChild(box);
  } else if (type === "today") {
  var sun = getSunday(todayStr);
  var sunStr = formatDate(sun);
  titleEl.textContent = "本週 (" + formatWeekTitle(sun) + ")" + horizonSuffix;
  main.appendChild(headerBar);
  main.appendChild(renderWeekBlock(sunStr, true, ""));
  } else if (type === "week") {
    titleEl.textContent = label + horizonSuffix;
    main.appendChild(headerBar);
    main.appendChild(renderWeekBlock(value, true, ""));
  } else if (type === "month" || type === "year") {
    titleEl.textContent = label + " 降雨預測紀錄" + horizonSuffix;
    var accTitle = type === "month" ? "當月準確度" : "當年準確度";

    // 只篩選截至今日的該月／該年日期計算統計
    var allDates = Object.keys(rawData).filter(function(d) { return d <= todayStr; });
    if (allDates.indexOf(todayStr) === -1) allDates.push(todayStr);
    var periodDates = allDates.filter(function(d) { return d.indexOf(value) === 0; });

    headerBar.appendChild(createAccuracyBox(accTitle, calcStats(periodDates)));
    main.appendChild(headerBar);

    var weeks = new Set();
    periodDates.forEach(function(d) {
      weeks.add(formatDate(getSunday(d)));
    });
    Array.from(weeks).sort().reverse().forEach(function(w) {
      var cornerText = type === "month" ? getMonthWeekLabel(w) : getYearWeekLabel(w);
      main.appendChild(renderWeekBlock(w, false, cornerText));
    });
  }
}

init();
