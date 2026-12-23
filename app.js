var rawData = {};
var WEEKDAYS = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

// 你可以隨時喺度修改「簡介」頁面顯示嘅文字（每行一段）
var INTRO_PARAGRAPHS = [
  "本網站用作長期自動紀錄香港天文台每日對本港嘅降雨預測，並與翌日實際天氣結果作比對。",
  "系統於 2026 年 12 月 24 日正式啟動（並補入當週 12 月 20 日起之官方天氣稿紀錄）。每日香港時間 00:00 自動抓取天文台當日天氣預報（分為「有」雨或「無」雨），並於翌日 00:00 核對前一日實際有否錄得雨量，自動計算每週、每月及全年嘅預測準確度。",
  "建立呢個紀錄純粹出於好奇，想用最簡單客觀嘅數據，睇下天文台平日報落雨到底有幾準。"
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

function createAccuracyElement(labelText, rateText) {
  var wrapper = document.createElement("div");
  wrapper.className = "accuracy-wrapper";
  var box = document.createElement("div");
  box.className = "accuracy-box";
  var left = document.createElement("div");
  left.textContent = labelText;
  var right = document.createElement("div");
  right.textContent = rateText;
  box.appendChild(left);
  box.appendChild(right);
  wrapper.appendChild(box);
  return wrapper;
}

function renderWeekBlock(sunStr, showWeekAccuracy) {
  var sun = new Date(sunStr + "T00:00:00");
  var block = document.createElement("div");
  block.className = "week-block";

  var scrollWrapper = document.createElement("div");
  scrollWrapper.className = "table-scroll";

  var table = document.createElement("table");
  var thead = document.createElement("thead");
  var headRow = document.createElement("tr");
  headRow.appendChild(document.createElement("th"));

  var tbody = document.createElement("tbody");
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

  var validCount = 0;
  var correctCount = 0;

  for (var i = 0; i < 7; i++) {
    var cur = new Date(sun);
    cur.setDate(sun.getDate() + i);
    var ds = formatDate(cur);
    var rec = getRecordForDate(ds);
    var dateLabel = WEEKDAYS[i] + "(" + (cur.getMonth() + 1) + "月" + cur.getDate() + "日)";

    var th = document.createElement("th");
    th.title = dateLabel;
    th.textContent = dateLabel;
    headRow.appendChild(th);

    var isPredEmpty = (rec.prediction === "待定" || rec.prediction === "未開始紀錄");
    var tdPred = document.createElement("td");
    tdPred.className = isPredEmpty ? "cell-pending" : "cell-data";
    tdPred.title = rec.prediction;
    tdPred.textContent = rec.prediction;
    predRow.appendChild(tdPred);

    var isActEmpty = (rec.actual === "待定" || rec.actual === "未開始紀錄");
    var tdAct = document.createElement("td");
    tdAct.className = isActEmpty ? "cell-pending" : "cell-data";
    tdAct.title = rec.actual;
    tdAct.textContent = rec.actual;
    actRow.appendChild(tdAct);

    var tdAcc = document.createElement("td");
    if (rec.accurate === true) {
      var spanOk = document.createElement("span");
      spanOk.className = "icon-ok";
      spanOk.textContent = "✔";
      tdAcc.appendChild(spanOk);
      validCount++;
      correctCount++;
    } else if (rec.accurate === false) {
      var spanNo = document.createElement("span");
      spanNo.className = "icon-no";
      spanNo.textContent = "✘";
      tdAcc.appendChild(spanNo);
      validCount++;
    }
    accRow.appendChild(tdAcc);
  }

  thead.appendChild(headRow);
  tbody.appendChild(predRow);
  tbody.appendChild(actRow);
  tbody.appendChild(accRow);
  table.appendChild(thead);
  table.appendChild(tbody);
  scrollWrapper.appendChild(table);
  block.appendChild(scrollWrapper);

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

  var titleEl = document.createElement("div");
  titleEl.className = "period-title";

  if (type === "intro") {
    titleEl.textContent = "關於本網站";
    main.appendChild(titleEl);

    var box = document.createElement("div");
    box.className = "intro-box";
    INTRO_PARAGRAPHS.forEach(function(text) {
      var p = document.createElement("p");
      p.textContent = text;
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
    main.appendChild(titleEl);
    main.appendChild(renderWeekBlock(sunStr, true));
  } else if (type === "week") {
    titleEl.textContent = label;
    main.appendChild(titleEl);
    main.appendChild(renderWeekBlock(value, true));
  } else if (type === "month" || type === "year") {
    titleEl.textContent = label + " 降雨預測紀錄";
    main.appendChild(titleEl);

    var weeks = new Set();
    Object.keys(rawData).filter(function(d) { return d.indexOf(value) === 0; }).forEach(function(d) {
      weeks.add(formatDate(getSunday(d)));
    });
    Array.from(weeks).sort().forEach(function(w) {
      main.appendChild(renderWeekBlock(w, false));
    });

    var accTitle = type === "month" ? "當月準確度" : "當年準確度";
    main.appendChild(createAccuracyElement(accTitle, calcPeriodAccuracy(value)));
  }
}

init();
