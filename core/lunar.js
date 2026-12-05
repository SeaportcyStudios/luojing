/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经全量版 · 农历核心
 * ============================================================
 * 用天文算法「定朔定气」排农历，不依赖硬编码万年历表：
 *   1. 朔（新月）= 日月视黄经相等，用月球黄经级数解算
 *   2. 冬至所在月为十一月
 *   3. 无中气的月为闰月
 *
 * 为什么不用压缩数据表：表背错一位就整片农历全错，且无法自证。
 * 天文算法可以用已知春节、闰月反查验证。
 * ============================================================
 */
(function () {
  'use strict';

  var C = window.Diting.calendar;
  var DEG = Math.PI / 180;

  var SYNODIC = 29.530588853;        // 朔望月
  var EPOCH_NEW_MOON = 2451550.26;   // 2000-01-06 18:14 UT 的新朔

  /* ---------- 月球黄经（Meeus 简化级数） ---------- */
  function moonLongitude(jd) {
    var T = (jd - 2451545) / 36525;
    var Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
    var D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
    var M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T;
    var Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
    var F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T;

    var lon = Lp
      + 6.288774 * Math.sin(Mp * DEG)
      + 1.274027 * Math.sin((2 * D - Mp) * DEG)
      + 0.658314 * Math.sin(2 * D * DEG)
      + 0.213618 * Math.sin(2 * Mp * DEG)
      - 0.185116 * Math.sin(M * DEG)
      - 0.114332 * Math.sin(2 * F * DEG)
      + 0.058793 * Math.sin((2 * D - 2 * Mp) * DEG)
      + 0.057066 * Math.sin((2 * D - M - Mp) * DEG)
      + 0.053322 * Math.sin((2 * D + Mp) * DEG)
      + 0.045758 * Math.sin((2 * D - M) * DEG)
      - 0.040923 * Math.sin((M - Mp) * DEG)
      - 0.034720 * Math.sin(D * DEG)
      - 0.030383 * Math.sin((M + Mp) * DEG)
      + 0.015327 * Math.sin((2 * D - 2 * F) * DEG)
      - 0.012528 * Math.sin((Mp + 2 * F) * DEG);

    return ((lon % 360) + 360) % 360;
  }

  function diff(a, b) { return ((a - b + 540) % 360) - 180; }

  /* ---------- 朔的计算 ---------- */
  /** jd 附近的新月（朔）UT 时刻 */
  function newMoonNear(jd) {
    var n = Math.round((jd - EPOCH_NEW_MOON) / SYNODIC);
    var guess = EPOCH_NEW_MOON + n * SYNODIC;
    var lo = guess - 1.6, hi = guess + 1.6;
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      if (diff(moonLongitude(mid), C.sunLongitude(mid)) < 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /** UT JD → 北京日期日号（jdn） */
  function jdToDay(jd) {
    var bt = C.beijingFromJD(jd);
    return C.jdn(bt.year, bt.month, bt.day);
  }

  /** 朔日（农历初一）的日号，且 <= 给定日号 */
  function newMoonDayAtOrBefore(dayNum) {
    var nm = newMoonNear(dayNum);
    var d = jdToDay(nm);
    var guard = 0;
    while (d > dayNum && guard++ < 5) {
      nm = newMoonNear(nm - 25);
      d = jdToDay(nm);
    }
    // 再确认是否还有更近的一个
    var nm2 = newMoonNear(nm + 20);
    var d2 = jdToDay(nm2);
    if (d2 <= dayNum) return d2;
    return d;
  }

  /** 下一个朔日 */
  function nextNewMoonDay(dayNum) {
    var nm = newMoonNear(dayNum + 29);
    var d = jdToDay(nm);
    var guard = 0;
    while (d <= dayNum && guard++ < 5) {
      nm = newMoonNear(nm + SYNODIC);
      d = jdToDay(nm);
    }
    return d;
  }

  /* ---------- 节气缓存 ---------- */
  var termCache = {};
  function winterSolsticeJD(year) {
    var k = 'ws' + year;
    if (termCache[k] == null) {
      termCache[k] = C.termJD(year, { deg: 270, m: 12, d: 22 });
    }
    return termCache[k];
  }

  /** <= dayNum 的最近冬至 */
  function winterSolsticeAtOrBefore(dayNum) {
    var y = C.beijingFromJD(dayNum).year;
    var best = null;
    [y - 1, y, y + 1].forEach(function (yy) {
      var jd = winterSolsticeJD(yy);
      var day = jdToDay(jd);
      if (day <= dayNum && (!best || day > best.day)) {
        best = { day: day, jd: jd, year: yy };
      }
    });
    return best;
  }

  /** > dayNum 的最近冬至 */
  function winterSolsticeAfter(dayNum) {
    var y = C.beijingFromJD(dayNum).year;
    var best = null;
    [y - 1, y, y + 1, y + 2].forEach(function (yy) {
      var jd = winterSolsticeJD(yy);
      var day = jdToDay(jd);
      if (day > dayNum && (!best || day < best.day)) {
        best = { day: day, jd: jd, year: yy };
      }
    });
    return best;
  }

  /** 该月是否含中气（黄经 30° 整数倍） */
  function hasZhongQi(startDay, endDay) {
    var lon0 = C.sunLongitude(startDay - 0.5);
    var lon1 = C.sunLongitude(endDay - 0.5);
    var span = (lon1 - lon0 + 360) % 360;
    var base = Math.floor(lon0 / 30) * 30;
    for (var i = -1; i <= 2; i++) {
      var target = base + i * 30;
      var d = (target - lon0 + 360) % 360;
      if (d > 0.0001 && d < span) return true;
    }
    return false;
  }

  var MONTH_NAME = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  var DAY_NAME = [
    '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
  ];

  /* ---------- 农历年结构 ---------- */
  /**
   * 构建农历年的月份表（从冬至十一月到次年十一月前）
   * @return {Array} [{ start, end, monthNum, isLeap, name }]
   */
  function buildMonths(fromWinterDay, toWinterDay) {
    var starts = [fromWinterDay];
    var guard = 0;
    while (starts[starts.length - 1] < toWinterDay && guard++ < 15) {
      starts.push(nextNewMoonDay(starts[starts.length - 1]));
    }

    var months = [];
    for (var i = 0; i < starts.length - 1; i++) {
      months.push({
        start: starts[i],
        end: starts[i + 1] - 1,
        index: i
      });
    }

    var isLeapYear = (months.length === 13);
    var leapAssigned = false;

    months.forEach(function (mo, i) {
      // 月序：第 0 个月 = 十一月
      var num = ((i + 10) % 12) + 1;   // i=0 → 11, i=1 → 12, i=2 → 1 ...
      var noZhong = !hasZhongQi(mo.start, mo.end);

      if (isLeapYear && !leapAssigned && noZhong && i > 0) {
        mo.isLeap = true;
        mo.monthNum = months[i - 1].monthNum;   // 沿用前一个月的月序
        leapAssigned = true;
      } else {
        mo.isLeap = false;
        mo.monthNum = num;
      }
      mo.name = (mo.isLeap ? '闰' : '') + MONTH_NAME[(mo.monthNum - 1) % 12] + '月';
    });

    return { months: months, isLeapYear: isLeapYear };
  }

  /**
   * 公历 → 农历
   * @return {Object} { year, month, day, isLeap, monthName, dayName, ganzhiYear, ... }
   */
  function solarToLunar(y, m, d) {
    var dayNum = C.jdn(y, m, d);

    // 该日所在的农历月
    var monthStart = newMoonDayAtOrBefore(dayNum);

    // 用「含冬至的月」作参照：找到 <= monthStart 的冬至
    var ws = winterSolsticeAtOrBefore(monthStart + 1);
    var m11Start = newMoonDayAtOrBefore(ws.day);

    // 若当前月比十一月还早（即属于上一农历年末），向前退一年
    if (monthStart < m11Start) {
      ws = winterSolsticeAtOrBefore(m11Start - 1);
      m11Start = newMoonDayAtOrBefore(ws.day);
    }

    var wsNext = winterSolsticeAfter(ws.day);
    var m11NextStart = newMoonDayAtOrBefore(wsNext.day);

    var built = buildMonths(m11Start, m11NextStart);
    var target = null;
    built.months.forEach(function (mo) {
      if (dayNum >= mo.start && dayNum <= mo.end) target = mo;
    });

    if (!target) {
      // 理论上不该发生；兜底用简单推算法
      var idx = Math.round((monthStart - m11Start) / SYNODIC);
      target = { start: monthStart, end: dayNum, monthNum: ((idx + 10) % 12) + 1, isLeap: false };
      target.name = MONTH_NAME[(target.monthNum - 1) % 12] + '月';
    }

    var lunarDay = dayNum - monthStart + 1;

    // 农历年干支：以正月初一为界
    var lunarYear;
    if (target.monthNum >= 11) {
      // 十一月/十二月属于上一个干支年的年末？不——农历年从正月初一开始
      // 十一月、十二月位于「当年农历年」之末，其干支年 = 冬至所在公历年
      lunarYear = ws.year;
    } else {
      lunarYear = ws.year + 1;
    }
    // 若当前月是十一月且已过春节（即属于下一农历年），修正
    if (target.monthNum >= 11 && monthStart >= m11Start) {
      lunarYear = ws.year;
    }
    var yearIdx = ((lunarYear - 4) % 60 + 60) % 60;

    return {
      ok: true,
      solar: { year: y, month: m, day: d },
      lunarYear: lunarYear,
      month: target.monthNum,
      day: lunarDay,
      isLeap: !!target.isLeap,
      monthName: target.name,
      dayName: DAY_NAME[lunarDay - 1] || ('第' + lunarDay + '日'),
      ganzhiYear: C.ganZhiOf(yearIdx),
      yearGanZhiIdx: yearIdx,
      text: lunarYear + '年 ' + target.name + DAY_NAME[lunarDay - 1],
      isLeapYear: built.isLeapYear,
      monthsInYear: built.months.length
    };
  }

  /* ---------- 导出 ---------- */
  window.Diting = window.Diting || {};
  window.Diting.lunar = {
    SYNODIC: SYNODIC,
    moonLongitude: moonLongitude,
    newMoonNear: newMoonNear,
    jdToDay: jdToDay,
    newMoonDayAtOrBefore: newMoonDayAtOrBefore,
    nextNewMoonDay: nextNewMoonDay,
    winterSolsticeJD: winterSolsticeJD,
    hasZhongQi: hasZhongQi,
    buildMonths: buildMonths,
    solarToLunar: solarToLunar,
    MONTH_NAME: MONTH_NAME,
    DAY_NAME: DAY_NAME
  };
})();
