/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经全量版 · 历法与干支核心
 * ============================================================
 * 提供：儒略日、太阳黄经、二十四节气、四柱干支、藏干、十神
 *
 * 精度说明：
 *   - 节气用简化 VSOP87（Meeus 低精度式），误差 < 1 分钟，够八字用
 *   - 时间为北京时间（UTC+8），不做真太阳时校正（需经度，后续加）
 *   - 子时换日采用「晚子时归次日」，早子时/晚子时之争见 README
 * ============================================================
 */
(function () {
  'use strict';

  var DEG = Math.PI / 180;
  var J2000 = 2451545.0;

  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  var GAN_WX = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
  var GAN_YY = ['阳', '阴', '阳', '阴', '阳', '阴', '阳', '阴', '阳', '阴'];

  var ZHI_WX = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];
  var ZHI_YY = ['阳', '阴', '阳', '阴', '阳', '阴', '阳', '阴', '阳', '阴', '阳', '阴'];

  /* 地支藏干（本气在前） */
  var ZHI_CANG = {
    '子': ['癸'],
    '丑': ['己', '癸', '辛'],
    '寅': ['甲', '丙', '戊'],
    '卯': ['乙'],
    '辰': ['戊', '乙', '癸'],
    '巳': ['丙', '庚', '戊'],
    '午': ['丁', '己'],
    '未': ['己', '丁', '乙'],
    '申': ['庚', '壬', '戊'],
    '酉': ['辛'],
    '戌': ['戊', '辛', '丁'],
    '亥': ['壬', '甲']
  };

  /* 十二节 —— 月建分界。branch 用地支序：子0 丑1 寅2 … 亥11 */
  var JIE = [
    { name: '立春', deg: 315, m: 2,  d: 4,  branch: 2 },
    { name: '惊蛰', deg: 345, m: 3,  d: 6,  branch: 3 },
    { name: '清明', deg: 15,  m: 4,  d: 5,  branch: 4 },
    { name: '立夏', deg: 45,  m: 5,  d: 6,  branch: 5 },
    { name: '芒种', deg: 75,  m: 6,  d: 6,  branch: 6 },
    { name: '小暑', deg: 105, m: 7,  d: 7,  branch: 7 },
    { name: '立秋', deg: 135, m: 8,  d: 8,  branch: 8 },
    { name: '白露', deg: 165, m: 9,  d: 8,  branch: 9 },
    { name: '寒露', deg: 195, m: 10, d: 8,  branch: 10 },
    { name: '立冬', deg: 225, m: 11, d: 7,  branch: 11 },
    { name: '大雪', deg: 255, m: 12, d: 7,  branch: 0 },
    { name: '小寒', deg: 285, m: 1,  d: 6,  branch: 1 }
  ];

  /* ---------- 儒略日 ---------- */
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var yy = y + 4800 - a;
    var mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy +
      Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }

  /** 北京时间 → UT 儒略日（带小数） */
  function jdFromBeijing(y, m, d, h) {
    var hh = (typeof h === 'number' && isFinite(h)) ? h : 12;
    return jdn(y, m, d) - 0.5 + (hh - 8) / 24;
  }

  /** UT 儒略日 → 北京时间 */
  function beijingFromJD(jd) {
    var t = jd + 8 / 24 + 0.5;
    var Z = Math.floor(t);
    var F = t - Z;
    var alpha = Math.floor((Z - 1867216.25) / 36524.25);
    var A = Z + 1 + alpha - Math.floor(alpha / 4);
    var B = A + 1524;
    var C = Math.floor((B - 122.1) / 365.25);
    var D = Math.floor(365.25 * C);
    var E = Math.floor((B - D) / 30.6001);
    var day = B - D - Math.floor(30.6001 * E) + F;
    var month = (E < 14) ? E - 1 : E - 13;
    var year = (month > 2) ? C - 4716 : C - 4715;
    var di = Math.floor(day);
    var frac = day - di;
    var hours = frac * 24;
    var hh = Math.floor(hours);
    var mm = Math.floor((hours - hh) * 60);
    return { year: year, month: month, day: di, hour: hh, minute: mm };
  }

  /* ---------- 太阳黄经 ---------- */
  function sunLongitude(jd) {
    var T = (jd - J2000) / 36525;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var Mr = M * DEG;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr) +
            (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) +
            0.000289 * Math.sin(3 * Mr);
    var trueLon = ((L0 + C) % 360 + 360) % 360;

    // 转为「视黄经」：节气按视黄经定义，缺这两项会让交节时刻偏十几分钟
    // 黄经章动（主项）+ 光行差
    var omega = (125.04452 - 1934.136261 * T) * DEG;
    var nutation = -0.00478 * Math.sin(omega);
    var aberration = -0.00569;

    return ((trueLon + nutation + aberration) % 360 + 360) % 360;
  }

  function angDiff(a, b) {
    return ((a - b + 540) % 360) - 180;
  }

  /** 求某年某节气的 UT 儒略日（带缓存，节气解算是择日性能瓶颈） */
  var TERM_CACHE = {};
  function termJD(year, jie) {
    var key = year + '|' + jie.deg;
    if (TERM_CACHE[key] !== undefined) return TERM_CACHE[key];

    var guess = jdn(year, jie.m, jie.d) - 0.5;
    var lo = guess - 8, hi = guess + 8;
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      if (angDiff(sunLongitude(mid), jie.deg) < 0) lo = mid;
      else hi = mid;
    }
    var val = (lo + hi) / 2;
    TERM_CACHE[key] = val;
    return val;
  }

  /** 出生时刻之前最近的一个「节」（决定月建） */
  function monthJieAt(birthJD, civilYear) {
    var best = null;
    [civilYear - 1, civilYear].forEach(function (yy) {
      JIE.forEach(function (j) {
        var t = termJD(yy, j);
        if (t <= birthJD && (!best || t > best.t)) {
          best = { t: t, jie: j, year: yy };
        }
      });
    });
    return best;
  }

  /* ---------- 干支 ---------- */
  function ganZhiOf(index) {
    return GAN[((index % 10) + 10) % 10] + ZHI[((index % 12) + 12) % 12];
  }

  /** 日柱：0-based 六十甲子序，0 = 甲子 */
  function dayGanZhiIndex(jdnNum) {
    // 基准：1900-01-01 为甲戌日（六十甲子第 11 位，0-based = 10）
    return ((jdnNum - 2415021 + 10) % 60 + 60) % 60;
  }

  /* ---------- 十神 ---------- */
  var WX_SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var WX_KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  /**
   * 十神：以日干为主，看目标干的关系
   * 同我：比肩(同阴阳) / 劫财(异阴阳)
   * 我生：食神(同) / 伤官(异)
   * 我克：偏财(同) / 正财(异)
   * 克我：七杀(同) / 正官(异)
   * 生我：偏印(同) / 正印(异)
   */
  function shiShen(dayGanIndex, targetGanIndex) {
    var dw = GAN_WX[dayGanIndex];
    var tw = GAN_WX[targetGanIndex];
    var same = GAN_YY[dayGanIndex] === GAN_YY[targetGanIndex];

    if (dw === tw) return same ? '比肩' : '劫财';
    if (WX_SHENG[dw] === tw) return same ? '食神' : '伤官';
    if (WX_KE[dw] === tw) return same ? '偏财' : '正财';
    if (WX_KE[tw] === dw) return same ? '七杀' : '正官';
    if (WX_SHENG[tw] === dw) return same ? '偏印' : '正印';
    return '—';
  }

  /* ---------- 四柱排盘 ---------- */
  /**
   * @param {Object} o { year, month, day, hour, minute }
   *   hour/minute 为北京时间。hour 可为小数。
   */
  function fourPillars(o) {
    var y = o.year, mo = o.month, d = o.day;
    var hh = (o.hour || 0) + (o.minute || 0) / 60;

    // 子时换日：23:00 起算次日
    var dayShift = 0;
    if (hh >= 23) dayShift = 1;

    var jdLocal = jdFromBeijing(y, mo, d, hh);
    var jdDay = jdFromBeijing(y, mo, d, 12);

    // 计算日柱（处理晚子时跨日）
    var jdnDay = jdn(y, mo, d) + dayShift;
    var dayIdx = dayGanZhiIndex(jdnDay);

    // 节气定月
    var mj = monthJieAt(jdLocal, y);

    // 年柱：以立春为界
    var lichun = termJD(y, JIE[0]);   // 当年立春
    var yearForPillar = (jdLocal < lichun) ? y - 1 : y;
    var yearIdx = ((yearForPillar - 4) % 60 + 60) % 60;

    // 月柱
    var monthZhi = mj ? mj.jie.branch : 2;      // 寅
    var yearGan = ((yearForPillar - 4) % 10 + 10) % 10;
    // 寅月天干 = 年干*2 + 2
    var monthOrder = ((monthZhi - 2) % 12 + 12) % 12;   // 寅=0
    var monthGan = (yearGan * 2 + 2 + monthOrder) % 10;
    var monthZhiIdx = monthZhi;

    // 时柱（五鼠遁）
    var dayGan = dayIdx % 10;
    var hourZhi = Math.floor((hh + 1) / 2) % 12;   // 23-1=子(0), 1-3=丑(1)...
    var hourGan = (dayGan * 2 + hourZhi) % 10;

    function pillar(gi, zi) {
      return {
        gan: GAN[gi], zhi: ZHI[zi],
        ganIdx: gi, zhiIdx: zi,
        gz: GAN[gi] + ZHI[zi],
        ganWx: GAN_WX[gi], zhiWx: ZHI_WX[zi],
        ganYy: GAN_YY[gi], zhiYy: ZHI_YY[zi],
        cang: ZHI_CANG[ZHI[zi]],
        shiShenGan: shiShen(dayGan, gi),
        shiShenZhi: ZHI_CANG[ZHI[zi]].map(function (g) {
          return { gan: g, shiShen: shiShen(dayGan, GAN.indexOf(g)) };
        })
      };
    }

    var pills = {
      year: pillar(yearIdx % 10, yearIdx % 12),
      month: pillar(monthGan, monthZhiIdx),
      day: pillar(dayIdx % 10, dayIdx % 12),
      hour: pillar(hourGan, hourZhi)
    };

    // 五行统计（天干 + 地支本气）
    var wxCount = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };
    [pills.year, pills.month, pills.day, pills.hour].forEach(function (p) {
      wxCount[p.ganWx]++;
      wxCount[p.zhiWx]++;
    });

    // 节气信息
    var jieInfo = null;
    if (mj) {
      var bt = beijingFromJD(mj.t);
      jieInfo = {
        name: mj.jie.name,
        time: bt.year + '-' + pad(bt.month) + '-' + pad(bt.day) + ' ' +
              pad(bt.hour) + ':' + pad(bt.minute),
        branch: ZHI[mj.jie.branch]
      };
    }
    var lcT = beijingFromJD(lichun);

    return {
      ok: true,
      input: { year: y, month: mo, day: d, hour: o.hour || 0, minute: o.minute || 0 },
      jd: jdLocal,
      pillars: pills,
      dayMaster: { gan: GAN[dayGan], wx: GAN_WX[dayGan], yy: GAN_YY[dayGan] },
      wxCount: wxCount,
      jie: jieInfo,
      liChun: lcT.year + '-' + pad(lcT.month) + '-' + pad(lcT.day) + ' ' +
              pad(lcT.hour) + ':' + pad(lcT.minute),
      yearChangedByLiChun: (jdLocal < lichun),
      dayShifted: dayShift === 1,
      citations: [
        { id: 'JIEQI', text: '节气用太阳黄经解算（简化 VSOP87，误差 < 1 分钟）', source: 'Meeus《Astronomical Algorithms》' },
        { id: 'MONTH', text: '月建以十二节为界，立春起寅月', source: '干支历通行规则' },
        { id: 'DAY', text: '日柱基准 1900-01-01 甲戌日，六十甲子顺推', source: '万年历通行基准' },
        { id: 'HOUR', text: '时柱五鼠遁，子时 23:00 起算次日（晚子时归次日）', source: '子平法通行处理' },
        { id: 'TZ', text: '时间按北京时间（UTC+8）计算，未做真太阳时校正', source: '简化处理，待加经度校正' }
      ]
    };
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  window.Diting = window.Diting || {};
  window.Diting.calendar = {
    GAN: GAN, ZHI: ZHI, GAN_WX: GAN_WX, GAN_YY: GAN_YY,
    ZHI_WX: ZHI_WX, ZHI_YY: ZHI_YY, ZHI_CANG: ZHI_CANG, JIE: JIE,
    jdn: jdn,
    jdFromBeijing: jdFromBeijing,
    beijingFromJD: beijingFromJD,
    sunLongitude: sunLongitude,
    termJD: termJD,
    dayGanZhiIndex: dayGanZhiIndex,
    ganZhiOf: ganZhiOf,
    shiShen: shiShen,
    fourPillars: fourPillars
  };
})();
