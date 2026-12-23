var rawData = {};
var WEEKDAYS = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

// 你可以隨時喺度修改「簡介」頁面顯示嘅文字（每行一段）
var INTRO_PARAGRAPHS = [
  "本網站用作長期自動紀錄香港天文台每日降雨預測，並與實際結果作比對。",
  "系統於 2026 年 12 月 24 日正式啟動（並補入當週 12 月 20 日起之官方天氣稿紀錄）。每日香港時間 00:00 自動抓取天文台當日天氣預報（分為「有」或「無」雨），並於翌日 00:15 核對前一日實際有否錄得雨量，自動計算每週、每月及全年嘅預測準確度。",
  "預測判定取決於天氣標記(Weather Icon)、降雨概率(PSR)及文字說明。天氣標記若為落雨或雷暴圖案(即編號53、54、62-65，說明為「間有陽光幾陣驟雨」、「短暫陽光有驟雨」、「微雨」、「雨」、「大雨」、「雷暴」)；或降雨概率為「中高」或「高」；或文字說明內提及「雨」或「雷暴」，則判定為預測「有雨」。",
  "實際結果取決於天文台「昨日天氣及輻射水平資料」的「雨量」，大於 0毫米 或 「微量」則判定為實際有雨。",
  "日常有感香港天文台預測恍如星座運程毫不準確，又似方唐鏡彈入彈出，特此設站紀錄自娛。天文台定下「九天預報」，然天有不測之風雲，要求九天前便即準確未免苛求，而我認為市民至少得為當日打算，諸如應該出門遊玩、出門應否帶傘等，故只以當日 00:00 預測作定案。",
  { label: "參考資料：香港天文台 — ", text: "天氣標記", url: "https://www.hko.gov.hk/tc/textonly/explain/wxicon.htm" },
  { label: "參考資料：香港天文台 — ", text: "昨日天氣及輻射水平資料", url: "https://hko.gov.hk" }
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

function getRecordForDate(ds) {
  var todayStr = formatDate(new Date());
  if (rawData[ds]) {
    return rawData[ds];
  }
  if (ds < todayStr) {
    return { prediction: "未開始紀錄", actual: "未開始紀錄", accurate: null };
  }
  return { prediction: "待定", actual: "待定", accurate: null };
}

// 計算某週（以週日日期為準）屬於當月第幾週（第1至5週）
function getMonthWeekLabel(sunStr) {
  var sun = new Date(sunStr + "T00:00:00");
  var sat = new Date(sun);
  sat.setDate(sun.getDate() + 6);
  var weekOfMonth = Math.ceil(sat.getDate() / 7);
  return "第" + weekOfMonth + "週";
}

// 計算某週屬於當年（以週六所屬年份為準）第幾週（第1至52/53週）
function getYearWeekLabel(sunStr) {
  var sun = new Date(sunStr + "T00:00:00");
  var sat = new Date(sun);
  sat.setDate(sun.getDate() + 6);
  var year = sat.getFullYear();
  var jan1 = new Date(year, 0, 1);
  var firstSun = new Date(jan1);
  firstSun.setDate(jan1.getDate() - jan1.getDay());
  var diffDays = Math.round((sun - firstSun) / 86400000);
  var weekNum = Math.floor(diffDays / 7) + 1;
  return "第" + weekNum + "週";
}

function buildSidebar() {
  var dates = Object.keys(rawData).sort();
  var todayStr = formatDate(new Date());
  if (dates.indexOf(todayStr) === -1) dates.push(todayStr);

  var weeksMap = new Map();
  var monthsSet = new Set();
  var yearsSet = new Set();

  dates.forEach(function(ds) {
    var sun = getSunday(ds);
    var sunStr = formatDate(sun);
    var sat = new Date(sun);
    sat.setDate(sun.getDate() + 6);

    var year = sat.getFullYear();
    var month = sat.getMonth() + 1;
    var weekOfMonth = Math.ceil(sat.getDate() / 7);
    var label = year + "年" + month + "月第" + weekOfMonth + "週(" + sun.getDate() + "-" + sat.getDate() + "日)";

    weeksMap.set(sunStr, { sunStr: sunStr, label: label });
    monthsSet.add(ds.slice(0, 7));
    yearsSet.add(ds.slice(0, 4));
  });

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

function createAccuracyBox(labelText, rateText) {
  var box = document.createElement("div");
  box.className = "accuracy-box";
  var left = document.createElement("div");
  left.textContent = labelText;
  var right = document.createElement("div");
  right.textContent = rateText;
  box.appendChild(left);
  box.appendChild(right);
  return box;
}

function createAccuracyElement(labelText, rateText) {
  var wrapper = document.createElement("div");
  wrapper.className = "accuracy-wrapper";
  wrapper.appendChild(createAccuracyBox(labelText, rateText));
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
    td.className = isEmpty ? "cell-pending" : "cell-data";
    td.title = val;
    td.textContent = val;
  }
}

function renderWeekBlock(sunStr, showWeekAccuracy, cornerLabel) {
  var sun = new Date(sunStr + "T00:00:00");
  var block = document.createElement("div");
  block.className = "week-block";

  var daysData = [];
  var validCount = 0;
  var correctCount = 0;

  for (var i = 0; i < 7; i++) {
    var cur = new Date(sun);
    cur.setDate(sun.getDate() + i);
    var ds = formatDate(cur);
    var rec = getRecordForDate(ds);
    var dateLabel = WEEKDAYS[i] + "(" + (cur.getMonth() + 1) + "月" + cur.getDate() + "日)";

    if (rec.accurate === true) {
      validCount++;
      correctCount++;
    } else if (rec.accurate === false) {
      validCount++;
    }
    daysData.push({ dateLabel: dateLabel, rec: rec });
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
  });

  dThead.appendChild(dHeadRow);
  dTbody.appendChild(predRow);
  dTbody.appendChild(actRow);
  dTbody.appendChild(accRow);
  dTable.appendChild(dThead);
  dTable.appendChild(dTbody);
  block.appendChild(dTable);

  // 2. 建立手機版（直向行列倒轉）表格
  var mTable = document.createElement("table");
  mTable.className = "mobile-table";

  var mThead = document.createElement("thead");
  var mHeadRow = document.createElement("tr");
  var mCols = [cornerLabel || "", "天文台預測", "實際結果", "預測準確"];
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
    tdDate.textContent = item.dateLabel;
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

    mTbody.appendChild(tr);
  });

  mTable.appendChild(mThead);
  mTable.appendChild(mTbody);
  block.appendChild(mTable);

  if (showWeekAccuracy) {
    var rate = validCount > 0 ? ((correctCount / validCount) * 100).toFixed(2) + "%" : "0.00%";
    block.appendChild(createAccuracyElement("本週準確度", rate));
  }

  return block;
}

function calcPeriodAccuracy(prefix) {
  var valid = 0;
  var correct = 0;
  Object.keys(rawData).forEach(function(date) {
    var rec = rawData[date];
    if (date.indexOf(prefix) === 0 && rec.accurate !== null) {
      valid++;
      if (rec.accurate === true) correct++;
    }
  });
  return valid > 0 ? ((correct / valid) * 100).toFixed(2) + "%" : "0.00%";
}

function selectView(type, value, label) {
  closeMobileMenu();
  var main = document.getElementById("main-content");
  main.innerHTML = "";
  var todayStr = formatDate(new Date());
  var headerBar = document.createElement("div");
headerBar.className = "header-bar";
var titleEl = document.createElement("div");
titleEl.className = "period-title";
headerBar.appendChild(titleEl);
if (type === "intro") {
    titleEl.textContent = "關於本網站";
    main.appendChild(headerBar);
    var box = document.createElement("div");
    box.className = "intro-box";
    INTRO_PARAGRAPHS.forEach(function(item) {
      var p = document.createElement("p");
      if (typeof item === "string") {
        p.textContent = item;
      } else {
        p.appendChild(document.createTextNode(item.label || ""));
        var a = document.createElement("a");
        a.href = item.url;
        a.textContent = item.text;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.style.color = "#ffffff";
        a.style.textDecoration = "underline";
        p.appendChild(a);
      }
      box.appendChild(p);
    });
    main.appendChild(box);
  } else if (type === "today") {
var sun = getSunday(todayStr);
var sunStr = formatDate(sun);
var sat = new Date(sun);
sat.setDate(sun.getDate() + 6);
var weekOfMonth = Math.ceil(sat.getDate() / 7);
titleEl.textContent = "本週 (" + sat.getFullYear() + "年" + (sat.getMonth() + 1) + "月第" + weekOfMonth + "週)";
main.appendChild(headerBar);
main.appendChild(renderWeekBlock(sunStr, true, ""));
} else if (type === "week") {
titleEl.textContent = label;
main.appendChild(headerBar);
main.appendChild(renderWeekBlock(value, true, ""));
} else if (type === "month" || type === "year") {
titleEl.textContent = label + " 降雨預測紀錄";
// 將當月／當年準確度方框擺在頂部標題最右方（與下方表格右邊緣對齊）
var accTitle = type === "month" ? "當月準確度" : "當年準確度";
headerBar.appendChild(createAccuracyBox(accTitle, calcPeriodAccuracy(value)));
main.appendChild(headerBar);
// 收集該月／該年內已有紀錄或包含今日嘅所有週，並由新至舊排序（最新一週喺最上）
var allDates = Object.keys(rawData);
if (allDates.indexOf(todayStr) === -1) allDates.push(todayStr);
var weeks = new Set();
allDates.filter(function(d) { return d.indexOf(value) === 0; }).forEach(function(d) {
weeks.add(formatDate(getSunday(d)));
});
Array.from(weeks).sort().reverse().forEach(function(w) {
var cornerText = type === "month" ? getMonthWeekLabel(w) : getYearWeekLabel(w);
main.appendChild(renderWeekBlock(w, false, cornerText));
});
}
}
init();
