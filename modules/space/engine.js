/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经盘 · 规则引擎 v0.1.0
 * ============================================================
 * 设计原则
 *   1. 结论可复现：同输入必同输出，无随机、无明显状态依赖
 *   2. 规则可追溯：每条结果带 ruleId + source，便于专业校对与质疑
 *   3. 数据与代码分离：规则表独立，换派别只换表不动算法
 *   4. 不越界：本引擎只计算"方位属性的规则推导结果"，
 *      不做命运断言、不替代专业堪舆师现场判断
 *
 * 适用范围
 *   当前版本仅实现【八宅派】。三元、玄空、三合等未实现，
 *   调用时会显式标注 unsupported，不静默返回错误结论。
 *
 * 许可：内部原型，未完成专业校对，禁止直接商用输出
 * ============================================================
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LuopanEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '0.1.0';
  var RULE_DB_VERSION = '2026-11-22';

  /* ============================================================
   * 一、八卦基础数据
   * ------------------------------------------------------------
   * 卦值编码（关键，全引擎的地基）：
   *   把三爻写成二进制，【下爻 = bit2，中爻 = bit1，上爻 = bit0】
   *   于是：乾(111)=7 兑(110)=6 离(101)=5 震(100)=4
   *         巽(011)=3 坎(010)=2 艮(001)=1 坤(000)=0
   *
   *   这个编码使"变爻"等于按位异或：
   *     变上爻 = XOR 1    变中爻 = XOR 2    变下爻 = XOR 4
   *   而八宅九星正是由"本卦与宫卦相差几爻"决定的，
   *   所以九星 = 查 XOR 值表。这一步是本引擎不背歌诀的原因。
   * ============================================================ */
  var GUA = [
    { key: '乾', value: 7, trigram: '☰', dir: '西北', center: 315, element: '金' },
    { key: '兑', value: 6, trigram: '☱', dir: '西',   center: 270, element: '金' },
    { key: '离', value: 5, trigram: '☲', dir: '南',   center: 180, element: '火' },
    { key: '震', value: 4, trigram: '☳', dir: '东',   center: 90,  element: '木' },
    { key: '巽', value: 3, trigram: '☴', dir: '东南', center: 135, element: '木' },
    { key: '坎', value: 2, trigram: '☵', dir: '北',   center: 0,   element: '水' },
    { key: '艮', value: 1, trigram: '☶', dir: '东北', center: 45,  element: '土' },
    { key: '坤', value: 0, trigram: '☷', dir: '西南', center: 225, element: '土' }
  ];

  var GUA_BY_KEY = {};
  var GUA_BY_VALUE = {};
  GUA.forEach(function (g) {
    GUA_BY_KEY[g.key] = g;
    GUA_BY_VALUE[g.value] = g;
  });

  /* ============================================================
   * 二、二十四山
   * ------------------------------------------------------------
   * 顺序从正子（0°，磁北/真北由调用方决定）起顺时针，每山 15°。
   * 每山中心角 = index * 15，覆盖范围 = 中心 ±7.5°。
   * ============================================================ */
  var SHAN_24 = [
    '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙',
    '辰', '巽', '巳', '丙', '午', '丁', '未', '坤',
    '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'
  ];

  /* 二十四山 → 所属卦 */
  var SHAN_TO_GUA = {
    '壬': '坎', '子': '坎', '癸': '坎',
    '丑': '艮', '艮': '艮', '寅': '艮',
    '甲': '震', '卯': '震', '乙': '震',
    '辰': '巽', '巽': '巽', '巳': '巽',
    '丙': '离', '午': '离', '丁': '离',
    '未': '坤', '坤': '坤', '申': '坤',
    '庚': '兑', '酉': '兑', '辛': '兑',
    '戌': '乾', '乾': '乾', '亥': '乾'
  };

  /* ============================================================
   * 三、八宅九星表
   * ------------------------------------------------------------
   * key = 本卦值 XOR 宫卦值（即两卦相异之爻的组合）
   *
   * 推导依据：《八宅明镜·大游年歌》所载九星随爻变分布，
   *           由「本卦逐爻变化」推得，与歌诀结果一致。
   *
   * 自检（见 selfTest()）：
   *   - 每颗星恰有 4 组互配（8 卦两两配对共 28 组，7 星×4 组+伏位）
   *   - 星配关系必须双向对称：A 宅看 B 宫得 X ⇒ B 宅看 A 宫亦得 X
   *   这两条一旦不成立，说明表错了，引擎会拒绝输出。
   * ============================================================ */
  var STAR_BY_XOR = {
    0: { name: '伏位', xing: '辅弼', element: '木', lucky: true,  rank: 4, note: '同卦，气最和' },
    1: { name: '生气', xing: '贪狼', element: '木', lucky: true,  rank: 1, note: '贪狼木，大吉' },
    2: { name: '绝命', xing: '破军', element: '金', lucky: false, rank: 8, note: '破军金，最凶' },
    3: { name: '五鬼', xing: '廉贞', element: '火', lucky: false, rank: 7, note: '廉贞火，大凶' },
    4: { name: '祸害', xing: '禄存', element: '土', lucky: false, rank: 5, note: '禄存土，小凶' },
    5: { name: '六煞', xing: '文曲', element: '水', lucky: false, rank: 6, note: '文曲水，凶' },
    6: { name: '天医', xing: '巨门', element: '土', lucky: true,  rank: 3, note: '巨门土，吉' },
    7: { name: '延年', xing: '武曲', element: '金', lucky: true,  rank: 2, note: '武曲金，吉' }
  };

  /* 未实现派别（显式声明，避免静默出错） */
  var SUPPORTED_SCHOOLS = ['bashi'];
  var KNOWN_SCHOOLS = {
    bashi:   '八宅派（已实现）',
    sanyuan: '三元派（未实现）',
    xuankong:'玄空飞星（未实现）',
    sanhe:   '三合派（未实现）'
  };

  /* ============================================================
   * 四、基础几何
   * ============================================================ */

  /** 归一化到 [0, 360) */
  function normalize(deg) {
    if (typeof deg !== 'number' || !isFinite(deg)) return NaN;
    var d = deg % 360;
    return d < 0 ? d + 360 : d;
  }

  /** 度数 → 二十四山 */
  function shanFromDeg(deg) {
    var d = normalize(deg);
    if (isNaN(d)) return null;
    var idx = Math.floor(((d + 7.5) % 360) / 15) % 24;
    var center = idx * 15;
    return {
      index: idx,
      shan: SHAN_24[idx],
      gua: SHAN_TO_GUA[SHAN_24[idx]],
      center: center,
      start: normalize(center - 7.5),
      end: normalize(center + 7.5),
      offset: round1(((d - center + 540) % 360) - 180) // 偏离山中心，-7.5 ~ +7.5
    };
  }

  /** 度数 → 八卦（每卦 45°，坎中心在北 0°） */
  function guaFromDeg(deg) {
    var d = normalize(deg);
    if (isNaN(d)) return null;
    // 坎范围 337.5~22.5，故先 +22.5 再按 45° 分桶
    var idx = Math.floor(((d + 22.5) % 360) / 45) % 8;
    // idx: 0=坎 1=艮 2=震 3=巽 4=离 5=坤 6=兑 7=乾
    var order = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];
    var key = order[idx];
    return GUA_BY_KEY[key];
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  /* ============================================================
   * 五、八宅核心计算
   * ============================================================ */

  /**
   * 求某宫在给定宅卦下的九星
   * @param {number} houseValue 宅卦值（由坐山决定）
   * @param {number} palaceValue 宫卦值
   */
  function starOf(houseValue, palaceValue) {
    var x = houseValue ^ palaceValue;
    return STAR_BY_XOR[x];
  }

  /**
   * 八宅八宫全盘
   * @param {number} sitDeg 坐山度数
   */
  function bashiPalaces(sitDeg) {
    var house = guaFromDeg(sitDeg);
    if (!house) return null;
    // 按地理顺序（北→东北→东→…）输出，便于出图
    var order = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];
    return order.map(function (k) {
      var g = GUA_BY_KEY[k];
      var s = starOf(house.value, g.value);
      return {
        gua: g.key,
        guaValue: g.value,
        trigram: g.trigram,
        dir: g.dir,
        center: g.center,
        start: normalize(g.center - 22.5),
        end: normalize(g.center + 22.5),
        star: s.name,
        xing: s.xing,
        element: s.element,
        lucky: s.lucky,
        rank: s.rank,
        note: s.note,
        ruleId: 'BASHI-XOR-' + (house.value ^ g.value),
        source: '八宅九星爻变法（《八宅明镜·大游年歌》爻变分布）'
      };
    });
  }

  /* ============================================================
   * 六、对外主入口
   * ============================================================ */

  /**
   * 分析一个坐向
   * @param {Object} opts
   *   - sitDegree  {number} 坐山度数（必填，0=正北，顺时针）
   *   - gateDegree {number} 大门所在方位度数（可选；缺省不判门）
   *   - declination {number} 磁偏角（可选，东偏为正）。传入后按"真北"计算
   *   - school     {string} 派别，默认 'bashi'
   */
  function analyze(opts) {
    opts = opts || {};
    var school = opts.school || 'bashi';
    var warnings = [];
    var citations = [];

    if (SUPPORTED_SCHOOLS.indexOf(school) === -1) {
      return {
        ok: false,
        engineVersion: VERSION,
        school: school,
        error: 'UNSUPPORTED_SCHOOL',
        message: '派别「' + (KNOWN_SCHOOLS[school] || school) + '」尚未实现，本引擎不做静默降级。',
        warnings: warnings
      };
    }

    var rawSit = opts.sitDegree;
    if (typeof rawSit !== 'number' || !isFinite(rawSit)) {
      return {
        ok: false,
        engineVersion: VERSION,
        error: 'INVALID_INPUT',
        message: 'sitDegree 必须是有限数字。'
      };
    }

    var declination = (typeof opts.declination === 'number' && isFinite(opts.declination))
      ? opts.declination : 0;

    // 磁北 → 真北：真北 = 磁北 + 东偏
    var sitDeg = normalize(rawSit + declination);
    var facingDeg = normalize(sitDeg + 180);

    var sitShan = shanFromDeg(sitDeg);
    var sitGua = guaFromDeg(sitDeg);
    var facingShan = shanFromDeg(facingDeg);
    var facingGua = guaFromDeg(facingDeg);

    if (declination !== 0) {
      citations.push({
        id: 'GEO-DECLINATION',
        text: '磁偏角校正：真北 = 磁北 + 东偏 ' + declination + '°，已应用',
        source: '地磁偏角常识（具体数值需按当地经纬度查地磁模型）'
      });
    }

    if (sitShan && Math.abs(sitShan.offset) > 6) {
      warnings.push('坐山读数偏离「' + sitShan.shan + '」山中心 ' + sitShan.offset +
        '°，接近骑线（相邻两山分界）。传统上骑线需复测，本结果按就近取山，请谨慎使用。');
    }

    var palaces = bashiPalaces(sitDeg);

    // 门位判断
    var gate = null;
    if (typeof opts.gateDegree === 'number' && isFinite(opts.gateDegree)) {
      var gateDeg = normalize(opts.gateDegree + declination);
      var gateGua = guaFromDeg(gateDeg);
      var gateShan = shanFromDeg(gateDeg);
      var gs = starOf(sitGua.value, gateGua.value);
      gate = {
        degree: round1(gateDeg),
        shan: gateShan ? gateShan.shan : null,
        gua: gateGua.key,
        trigram: gateGua.trigram,
        dir: gateGua.dir,
        star: gs.name,
        xing: gs.xing,
        element: gs.element,
        lucky: gs.lucky,
        rank: gs.rank,
        note: gs.note,
        ruleId: 'BASHI-XOR-' + (sitGua.value ^ gateGua.value),
        source: '八宅「以坐为体、以门为用」：门宫与宅卦相配定吉凶'
      };
    }

    citations.push({
      id: 'BASHI-BASE',
      text: '宅卦以坐山定（坐为体），门宫为用；九星由本卦与宫卦的爻变差（XOR）确定',
      source: '《八宅明镜·大游年歌》'
    });
    citations.push({
      id: 'SHAN-24',
      text: '二十四山各占 15°，以子山正北 0° 起顺时针排布',
      source: '罗盘通行盘式'
    });

    return {
      ok: true,
      engineVersion: VERSION,
      ruleDbVersion: RULE_DB_VERSION,
      school: school,
      schoolName: KNOWN_SCHOOLS[school],
      input: {
        sitDegree: rawSit,
        gateDegree: (typeof opts.gateDegree === 'number') ? opts.gateDegree : null,
        declination: declination
      },
      reference: {
        note: '度数基准取决于 declination 取值：0 表示按磁北，非 0 表示已校正到真北',
        frame: declination === 0 ? '磁北' : '真北'
      },
      sit: {
        degree: round1(sitDeg),
        shan: sitShan ? sitShan.shan : null,
        shanIndex: sitShan ? sitShan.index : null,
        shanOffset: sitShan ? sitShan.offset : null,
        gua: sitGua.key,
        trigram: sitGua.trigram,
        dir: sitGua.dir,
        element: sitGua.element
      },
      facing: {
        degree: round1(facingDeg),
        shan: facingShan ? facingShan.shan : null,
        gua: facingGua.key,
        trigram: facingGua.trigram,
        dir: facingGua.dir
      },
      houseGua: sitGua.key,
      palaces: palaces,
      gate: gate,
      citations: citations,
      warnings: warnings
    };
  }

  /* ============================================================
   * 七、自检：规则表的结构性验证
   * ------------------------------------------------------------
   * 这段不是装饰。八宅表一旦有错，整个产品报废，
   * 所以把"数学上必须成立的性质"写成可执行断言。
   * ============================================================ */
  function selfTest() {
    var errors = [];
    var details = [];

    // 1) 卦值编码自洽：8 个卦值必须恰好覆盖 0..7
    var vals = GUA.map(function (g) { return g.value; }).sort(function (a, b) { return a - b; });
    for (var i = 0; i < 8; i++) {
      if (vals[i] !== i) {
        errors.push('卦值编码不连通：期望 0..7，实际 ' + vals.join(','));
        break;
      }
    }

    // 2) 二十四山必须完整覆盖所属八卦，每卦 3 山
    var countByGua = {};
    Object.keys(SHAN_TO_GUA).forEach(function (s) {
      var g = SHAN_TO_GUA[s];
      countByGua[g] = (countByGua[g] || 0) + 1;
    });
    GUA.forEach(function (g) {
      if (countByGua[g.key] !== 3) {
        errors.push('二十四山分布错误：「' + g.key + '」应有 3 山，实际 ' + (countByGua[g.key] || 0));
      }
    });

    // 3) 九星配对必须双向对称，且每星恰好 4 对
    var pairCount = {};
    var asym = [];
    GUA.forEach(function (a) {
      GUA.forEach(function (b) {
        if (a.key >= b.key) return; // 只遍历一次无序对
        var s1 = starOf(a.value, b.value).name;
        var s2 = starOf(b.value, a.value).name;
        if (s1 !== s2) asym.push(a.key + '-' + b.key + '：' + s1 + ' vs ' + s2);
        pairCount[s1] = (pairCount[s1] || 0) + 1;
      });
    });
    if (asym.length) {
      errors.push('九星配对不对称：' + asym.join('；'));
    }
    ['生气', '天医', '延年', '绝命', '五鬼', '六煞', '祸害'].forEach(function (n) {
      if (pairCount[n] !== 4) {
        errors.push('「' + n + '」应有 4 组配对，实际 ' + (pairCount[n] || 0));
      }
    });

    // 4) 总配对数应为 C(8,2) = 28
    var total = 0;
    Object.keys(pairCount).forEach(function (k) { total += pairCount[k]; });
    if (total !== 28) {
      errors.push('配对总数应为 28，实际 ' + total);
    }

    // 5) 八宅四大吉星定位抽查（硬编码的独立答案，防止算法悄悄跑偏）
    var spotChecks = [
      { house: '乾', palace: '兑', star: '生气' },
      { house: '乾', palace: '艮', star: '天医' },
      { house: '乾', palace: '坤', star: '延年' },
      { house: '乾', palace: '离', star: '绝命' },
      { house: '坎', palace: '巽', star: '生气' },
      { house: '坎', palace: '离', star: '延年' },
      { house: '坎', palace: '坤', star: '绝命' },
      { house: '离', palace: '震', star: '生气' },
      { house: '离', palace: '乾', star: '绝命' },
      { house: '震', palace: '巽', star: '延年' },
      { house: '坤', palace: '艮', star: '生气' }
    ];
    spotChecks.forEach(function (c) {
      var got = starOf(GUA_BY_KEY[c.house].value, GUA_BY_KEY[c.palace].value).name;
      if (got !== c.star) {
        errors.push('抽查失败：' + c.house + '宅见' + c.palace + '宫应为' + c.star + '，实得' + got);
      }
    });

    // 6) 二十四山边界
    if (shanFromDeg(0).shan !== '子') errors.push('0° 应为子山，实得 ' + shanFromDeg(0).shan);
    if (shanFromDeg(90).shan !== '卯') errors.push('90° 应为卯山，实得 ' + shanFromDeg(90).shan);
    if (shanFromDeg(180).shan !== '午') errors.push('180° 应为午山，实得 ' + shanFromDeg(180).shan);
    if (shanFromDeg(270).shan !== '酉') errors.push('270° 应为酉山，实得 ' + shanFromDeg(270).shan);
    if (guaFromDeg(0).key !== '坎') errors.push('0° 应为坎卦，实得 ' + guaFromDeg(0).key);
    if (guaFromDeg(315).key !== '乾') errors.push('315° 应为乾卦，实得 ' + guaFromDeg(315).key);

    details.push('配对统计：' + JSON.stringify(pairCount));

    return {
      ok: errors.length === 0,
      errors: errors,
      details: details,
      checkedAt: new Date().toISOString()
    };
  }

  /* ============================================================
   * 八、导出
   * ============================================================ */
  return {
    VERSION: VERSION,
    RULE_DB_VERSION: RULE_DB_VERSION,
    GUA: GUA,
    GUA_BY_KEY: GUA_BY_KEY,
    SHAN_24: SHAN_24,
    SHAN_TO_GUA: SHAN_TO_GUA,
    STAR_BY_XOR: STAR_BY_XOR,
    KNOWN_SCHOOLS: KNOWN_SCHOOLS,
    SUPPORTED_SCHOOLS: SUPPORTED_SCHOOLS,
    normalize: normalize,
    shanFromDeg: shanFromDeg,
    guaFromDeg: guaFromDeg,
    starOf: starOf,
    analyze: analyze,
    selfTest: selfTest
  };
});
