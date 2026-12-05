/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经 · 八字命局分析引擎
 * ============================================================
 * 这一层做的是 index.js 没做的事：判断。
 *
 *   index.js  → 排盘 + 十神 + 五行统计（「你有什么」）
 *   analysis  → 藏干 · 月令 · 长生 · 强弱 · 用神 · 格局（「这意味着什么」）
 *
 * 取用体系：子平法
 *   主用扶抑（日主强弱定喜忌），辅以调候（《穷通宝鉴》日主配月令）。
 *
 * 【重要声明】
 * 强弱权重、取用优先级在不同流派间有差异。本引擎按主流通行做法实现，
 * 结论供参照，不作定论。所有输出都会标注流派与置信度。
 * ============================================================
 */
(function () {
  'use strict';

  var T = window.Diting;

  /* ============================================================
     一 · 基础数据表
     ============================================================ */

  var WX = ['木', '火', '土', '金', '水'];

  /* 天干 → 五行 */
  var GAN_WX = {
    '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
    '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水'
  };

  /* 地支 → 五行（本气） */
  var ZHI_WX = {
    '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
    '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水'
  };

  /* 地支藏干：本气、中气、余气（依通例，权重递减） */
  var CANG_GAN = {
    '子': [['癸', 'ben']],
    '丑': [['己', 'ben'], ['癸', 'zhong'], ['辛', 'yu']],
    '寅': [['甲', 'ben'], ['丙', 'zhong'], ['戊', 'yu']],
    '卯': [['乙', 'ben']],
    '辰': [['戊', 'ben'], ['乙', 'zhong'], ['癸', 'yu']],
    '巳': [['丙', 'ben'], ['庚', 'zhong'], ['戊', 'yu']],
    '午': [['丁', 'ben'], ['己', 'zhong']],
    '未': [['己', 'ben'], ['丁', 'zhong'], ['乙', 'yu']],
    '申': [['庚', 'ben'], ['壬', 'zhong'], ['戊', 'yu']],
    '酉': [['辛', 'ben']],
    '戌': [['戊', 'ben'], ['辛', 'zhong'], ['丁', 'yu']],
    '亥': [['壬', 'ben'], ['甲', 'zhong']]
  };

  /* 藏干位置 → 力量权重 */
  var CANG_WEIGHT = { ben: 1.0, zhong: 0.55, yu: 0.3 };

  /* 十二长生：天干在某地支的状态 */
  var CHANG_SHENG = {
    '甲': { '亥': '长生', '子': '沐浴', '丑': '冠带', '寅': '临官', '卯': '帝旺', '辰': '衰', '巳': '病', '午': '死', '未': '墓', '申': '绝', '酉': '胎', '戌': '养' },
    '乙': { '午': '长生', '巳': '沐浴', '辰': '冠带', '卯': '临官', '寅': '帝旺', '丑': '衰', '子': '病', '亥': '死', '戌': '墓', '酉': '绝', '申': '胎', '未': '养' },
    '丙': { '寅': '长生', '卯': '沐浴', '辰': '冠带', '巳': '临官', '午': '帝旺', '未': '衰', '申': '病', '酉': '死', '戌': '墓', '亥': '绝', '子': '胎', '丑': '养' },
    '丁': { '酉': '长生', '申': '沐浴', '未': '冠带', '午': '临官', '巳': '帝旺', '辰': '衰', '卯': '病', '寅': '死', '丑': '墓', '子': '绝', '亥': '胎', '戌': '养' },
    '戊': { '寅': '长生', '卯': '沐浴', '辰': '冠带', '巳': '临官', '午': '帝旺', '未': '衰', '申': '病', '酉': '死', '戌': '墓', '亥': '绝', '子': '胎', '丑': '养' },
    '己': { '酉': '长生', '申': '沐浴', '未': '冠带', '午': '临官', '巳': '帝旺', '辰': '衰', '卯': '病', '寅': '死', '丑': '墓', '子': '绝', '亥': '胎', '戌': '养' },
    '庚': { '巳': '长生', '午': '沐浴', '未': '冠带', '申': '临官', '酉': '帝旺', '戌': '衰', '亥': '病', '子': '死', '丑': '墓', '寅': '绝', '卯': '胎', '辰': '养' },
    '辛': { '子': '长生', '亥': '沐浴', '戌': '冠带', '酉': '临官', '申': '帝旺', '未': '衰', '午': '病', '巳': '死', '辰': '墓', '卯': '绝', '寅': '胎', '丑': '养' },
    '壬': { '申': '长生', '酉': '沐浴', '戌': '冠带', '亥': '临官', '子': '帝旺', '丑': '衰', '寅': '病', '卯': '死', '辰': '墓', '巳': '绝', '午': '胎', '未': '养' },
    '癸': { '卯': '长生', '寅': '沐浴', '丑': '冠带', '子': '临官', '亥': '帝旺', '戌': '衰', '酉': '病', '申': '死', '未': '墓', '午': '绝', '巳': '胎', '辰': '养' }
  };

  /* 长生十二宫的强弱分（用于通根力量估算） */
  var CS_POWER = {
    '长生': 0.7, '沐浴': 0.3, '冠带': 0.6, '临官': 1.0, '帝旺': 1.0,
    '衰': 0.4, '病': 0.2, '死': 0.05, '墓': 0.35, '绝': 0.0, '胎': 0.2, '养': 0.5
  };

  /* 五行生克 */
  function sheng(a) {
    var m = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
    return m[a];
  }
  function ke(a) {
    var m = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
    return m[a];
  }
  /* a 相对 b 的关系（以 b 为「我」） */
  function relOf(a, b) {
    if (a === b) return '同';
    if (sheng(b) === a) return '我生';
    if (sheng(a) === b) return '生我';
    if (ke(b) === a) return '我克';
    if (ke(a) === b) return '克我';
    return '同';
  }

  /* 月令旺衰：日主五行 生于 某月支 */
  function wangShuai(dayWx, monthZhi) {
    var mWx = ZHI_WX[monthZhi];
    var r = relOf(mWx, dayWx);
    // 以日主为「我」：
    //   月令五行 与 我 相同      → 旺（同类当令）
    //   月令 是我所生            → 相
    //   月令 生我                → 休
    //   月令 是我所克            → 囚
    //   月令 克我                → 死
    if (r === '同') return '旺';
    if (r === '我生') return '相';
    if (r === '生我') return '休';
    if (r === '我克') return '囚';
    if (r === '克我') return '死';
    return '旺';
  }

  /* 旺衰对日主的力量增减
     注意「相」不是我生吗？——对日主而言「相」位是泄身之地，
     虽然五行状态算次旺，但泄气对日主是消耗，不能按高分给。 */
  var WS_SCORE = { '旺': 1.0, '相': 0.35, '休': 0.70, '囚': 0.20, '死': 0.0 };

  /* 月令对「通根力量」的折损系数
     月令是提纲。生在死绝之地，纵有根气也被压制，不能按原值计。 */
  var MONTH_FACTOR = { '旺': 1.0, '相': 0.80, '休': 0.85, '囚': 0.45, '死': 0.28 };

  /* ============================================================
     二 · 日主强弱量化
     ------------------------------------------------------------
     权重（主流通行做法）：
       月令          50%   —— 得令与否是第一位，占一半
       通根          25%   —— 地支藏干中有无同类（受月令折损）
       透干帮扶      15%   —— 天干有比劫/印星
       其余          10%   —— 日支坐根等
     ============================================================ */

  /**
   * @param {Object} r 排盘结果（需含 pillars、dayGan 等）
   * @returns {Object} 强弱评估
   */
  /**
   * 日主强弱：按「三得 + 党众」四项判定，这是传统的主流做法。
   *   得令  25 分 —— 生于旺相之地
   *   得地  25 分 —— 地支有通根
   *   得势  25 分 —— 天干有比劫/印星
   *   党众  25 分 —— 全盘帮扶五行的占比
   *   泄耗  扣分  —— 官杀克、食伤泄、财耗，最多扣 25
   *
   * 为什么不用连续加权：加权会让"月令失令"直接归零，
   * 从而把「失令但火土成势」这种盘错判成身弱。
   * 四柱讲的是党众之势，不是单一权重。
   */
  function strength(r) {
    var dayGan = r.pillars.day.gan;
    var dayWx = GAN_WX[dayGan];
    var monthZhi = r.pillars.month.zhi;
    var ws = wangShuai(dayWx, monthZhi);

    var detail = {
      dayGan: dayGan,
      dayWx: dayWx,
      monthZhi: monthZhi,
      monthWx: ZHI_WX[monthZhi],
      wangShuai: ws,
      changSheng: (CHANG_SHENG[dayGan] && CHANG_SHENG[dayGan][monthZhi]) || '—',
      gen: [],
      support: [],
      drain: [],
      parts: {},       // 四项得分
      drainScore: 0,
      score: 0,
      level: ''
    };

    var pillars = [
      { key: 'year', name: '年支' },
      { key: 'month', name: '月支' },
      { key: 'day', name: '日支' },
      { key: 'hour', name: '时支' }
    ];

    /* ---- 1. 得令（25） ----
       关键：「相」是我生，对日主是泄气，不是帮身。
       旺=同我当令（最好）；休=生我（有生但退气）；
       囚=我克（耗神）；相=我生（泄气，反而不宜）；死=克我 */
    var deLing = 0;
    if (ws === '旺') deLing = 25;
    else if (ws === '休') deLing = 15;
    else if (ws === '囚') deLing = 8;
    else if (ws === '相') deLing = 5;
    else deLing = 0;

    /* ---- 2. 得地（25）—— 地支藏干中有同类 ----
       按藏干位置与长生强弱加权，满三个有效根即算满分 */
    var genRaw = 0;
    pillars.forEach(function (p) {
      var zhi = r.pillars[p.key].zhi;
      var cang = CANG_GAN[zhi] || [];
      cang.forEach(function (item) {
        var g = item[0], pos = item[1];
        if (GAN_WX[g] === dayWx) {
          var w = CANG_WEIGHT[pos];
          var cs = CHANG_SHENG[g] && CHANG_SHENG[g][zhi];
          var csP = cs ? (CS_POWER[cs] || 0.3) : 0.3;
          var power = w * csP;
          genRaw += power;
          detail.gen.push({
            zhi: zhi,
            position: p.name,
            gan: g,
            cangPos: pos === 'ben' ? '本气' : (pos === 'zhong' ? '中气' : '余气'),
            changSheng: cs || '—',
            power: Math.round(power * 100) / 100
          });
        }
      });
    });
    var deDi = Math.min(genRaw / 1.1, 1) * 25;

    /* ---- 3. 得势（25）—— 天干有比劫或印星 ---- */
    var supportRaw = 0;
    ['year', 'month', 'hour'].forEach(function (k) {
      var g = r.pillars[k].gan;
      var wx = GAN_WX[g];
      if (wx === dayWx) {
        supportRaw += 0.5;
        detail.support.push({ pos: k, gan: g, type: '比劫' });
      } else if (sheng(wx) === dayWx) {
        supportRaw += 0.45;
        detail.support.push({ pos: k, gan: g, type: '印星' });
      } else if (sheng(dayWx) === wx) {
        detail.drain.push({ pos: k, gan: g, type: '食伤泄' });
      } else if (ke(dayWx) === wx) {
        detail.drain.push({ pos: k, gan: g, type: '财耗' });
      } else if (ke(wx) === dayWx) {
        detail.drain.push({ pos: k, gan: g, type: '官杀克' });
      }
    });
    var deShi = Math.min(supportRaw / 0.9, 1) * 25;

    /* ---- 4. 党众（25）—— 全盘帮扶五行占比 ----
       火土 7 个 vs 木金水 1 个，这种盘不能因为失令就判弱 */
    var allWx = Object.keys(r.wxCount || {}).reduce(function (n, k) {
      return n + (r.wxCount[k] || 0);
    }, 0) || 8;
    var helpWx = 0;
    var shengMeWx = null;
    WX.forEach(function (w) { if (sheng(w) === dayWx) shengMeWx = w; });
    helpWx = (r.wxCount[dayWx] || 0) + (shengMeWx ? (r.wxCount[shengMeWx] || 0) : 0);
    var helpRatio = allWx > 0 ? helpWx / allWx : 0.5;
    var dangZhong = helpRatio * 25;
    detail.helpRatio = Math.round(helpRatio * 100);
    detail.helpWx = helpWx;
    detail.allWx = allWx;

    /* ---- 5. 泄耗扣分（最多 25）----
       按「全盘消耗五行占比」扣，而不是按藏干绝对量。
       绝对量扣法的问题是：火土 7/8 的盘也会被扣满，
       因为它总有那么一两个克泄的字。占比才反映真实态势。 */
    var drainWxCount = 0;
    WX.forEach(function (w) {
      // 克我（官杀）、我生（食伤）、我克（财）三者都算消耗
      if (ke(w) === dayWx || sheng(dayWx) === w || ke(dayWx) === w) {
        drainWxCount += (r.wxCount[w] || 0);
      }
    });
    var drainRatio = allWx > 0 ? drainWxCount / allWx : 0.5;
    var drainScore = drainRatio * 25;
    detail.drainRatio = Math.round(drainRatio * 100);
    detail.wxCount = r.wxCount || {};   // 供通关判断使用

    var total = deLing + deDi + deShi + dangZhong - drainScore;

    detail.parts = {
      deLing: Math.round(deLing),
      deDi: Math.round(deDi),
      deShi: Math.round(deShi),
      dangZhong: Math.round(dangZhong)
    };
    detail.drainScore = Math.round(drainScore);
    detail.score = Math.max(0, Math.min(100, Math.round(total)));

    /* ---- 6. 分级 ---- */
    if (detail.score >= 70) detail.level = '身强';
    else if (detail.score >= 55) detail.level = '偏强';
    else if (detail.score >= 45) detail.level = '中和';
    else if (detail.score >= 30) detail.level = '偏弱';
    else detail.level = '身弱';

    /* 交界标记：分数在阈值附近时提示判断有争议 */
    detail.borderline = [30, 45, 55, 70].some(function (t) {
      return Math.abs(detail.score - t) <= 3;
    });

    return detail;
  }

  /* ============================================================
     三 · 扶抑取用（含通关判断）
     ------------------------------------------------------------
     身强 → 克（官杀）、泄（食伤）、耗（财）
     身弱 → 生（印）、扶（比劫）

     但有两种特殊情况优先级更高：
       调候：太冷太热时先调温度
       通关：官杀旺而身弱、印星缺时，用水木/土金这类「中间五行」搭桥
             例：火旺克金、缺土 → 土既泄火又生金，一举两得
     ============================================================ */

  function yongShen(st) {
    var dayWx = st.dayWx;
    var out = {
      method: '',
      xi: [],
      ji: [],
      reason: '',
      tongGuan: null     // 通关用的中间五行
    };

    var keMe = null, shengMe = null, woSheng = null, woKe = null;
    WX.forEach(function (w) {
      if (ke(w) === dayWx) keMe = w;
      if (sheng(w) === dayWx) shengMe = w;
      if (sheng(dayWx) === w) woSheng = w;
      if (ke(dayWx) === w) woKe = w;
    });

    if (st.score >= 55) {
      /* 身强：宜克泄耗 */
      out.method = '扶抑 · 抑其有余';
      out.xi = [keMe, woSheng, woKe].filter(Boolean);
      out.ji = [dayWx, shengMe].filter(Boolean);
      out.reason = '日主偏旺（' + st.score + ' 分），力量有余。有余则宜疏通——' +
        '用官杀制、食伤泄、财星耗，把过盛的力量引出去，反而成器。' +
        '再补同党（' + dayWx + '、' + shengMe + '）只会更壅塞。';
    } else if (st.score >= 45) {
      /* 中和：看哪个更弱 */
      out.method = '扶抑 · 中和调停';
      out.xi = [shengMe, dayWx].filter(Boolean);
      out.ji = [keMe].filter(Boolean);
      out.reason = '日主分数 ' + st.score + '，接近中和。此时不必大补大泄——' +
        '看哪一路最缺就补哪一路，整体维持流通比强行扶抑更重要。';
    } else {
      /* 身弱：宜生扶 */
      out.method = '扶抑 · 补其不足';
      out.xi = [shengMe, dayWx].filter(Boolean);
      out.ji = [keMe, woSheng, woKe].filter(Boolean);
      out.reason = '日主偏弱（' + st.score + ' 分），力量不足以担事。' +
        '弱则宜扶——用印星（' + shengMe + '）生身、比劫（' + dayWx + '）帮身，' +
        '先把根扎住再谈其他。此时再去克泄耗，只会更虚。';

      /* 通关：克我的力量旺、而印星（生我）不足时，
         单靠印不够，还得有个「中间五行」把克转成生。
         五行顺序里：克我 → 生我 → 我，中间那个就是印。
         但如果印本身也弱，就要借「克我生的那一行」来泄它的势。 */
      var keWxCount = (countOfWx(st, keMe) || 0);
      var yinWxCount = (countOfWx(st, shengMe) || 0);
      if (keMe && keWxCount >= 2 && yinWxCount === 0) {
        // 克我的那行很旺，而印星完全没有 → 用「克我行的食伤」来间接通关
        // 即：克我（keMe）所生出的那一行，正是我克的那行
        out.tongGuan = woKe;
        out.reason += '\n\n但这里有个关键：' + keMe + '（' + keMe + '克' + dayWx + '）在全局有 ' +
          keWxCount + ' 个，而印星' + shengMe + '一个都没有——这叫「杀重无印」，硬扛不住。' +
          '\n更好的路子是通关：用' + woKe + '把' + keMe + '的力量引走（' + keMe + '生' + woKe + '），' +
          '既卸了压力，又不至于伤到日主。' + woKe + '对你（身弱）不算忌神，因为它接的是' + keMe + '的势。';
        // 通关的中间五行要移出忌神列表，否则会出现「同一五行既喜又忌」
        out.ji = out.ji.filter(function (w) { return w !== woKe; });
        out.xi = [woKe, shengMe, dayWx].filter(Boolean);
      }
    }

    return out;
  }

  /* 统计某五行在命局中的数量（用 st 上挂的 wxCount 副本） */
  function countOfWx(st, w) {
    if (!w || !st.wxCount) return 0;
    return st.wxCount[w] || 0;
  }

  /* ============================================================
     四 · 调候用神（《穷通宝鉴》）
     ------------------------------------------------------------
     十天干 × 十二月令 → 调候所需
     这里只取「太冷 / 太燥」两类极端调候，不细化到具体干支排列。
     ============================================================ */

  /* 各月令的寒暖：寅卯辰春、巳午未夏、申酉戌秋、亥子丑冬 */
  var MONTH_TEMP = {
    '寅': '温', '卯': '温', '辰': '温',
    '巳': '热', '午': '热', '未': '燥',
    '申': '凉', '酉': '凉', '戌': '凉',
    '亥': '寒', '子': '寒', '丑': '寒'
  };

  /* 日主的本性温度：木火偏阳、金水偏阴、土居中 */
  var DAY_TEMP = {
    '甲': '阳', '乙': '阳', '丙': '阳', '丁': '阳', '戊': '阳',
    '己': '阴', '庚': '阳', '辛': '阴', '壬': '阴', '癸': '阴'
  };

  function tiaohou(st, r) {
    var temp = MONTH_TEMP[st.monthZhi] || '温';
    var out = { needed: false, what: '', why: '', dryRatio: null };

    /* 全局燥湿：火土多则燥，水金多则寒。
       月令只是起点，真正决定燥湿的是整盘的五行分布。 */
    if (r && r.wxCount) {
      var huoTu = (r.wxCount['火'] || 0) + (r.wxCount['土'] || 0);
      var shuiJin = (r.wxCount['水'] || 0) + (r.wxCount['金'] || 0);
      var sum = huoTu + shuiJin;
      var dryRatio = sum > 0 ? huoTu / sum : 0.5;
      out.dryRatio = Math.round(dryRatio * 100);

      if (dryRatio >= 0.72) {
        out.needed = true;
        out.what = '水';
        out.why = '整盘火土占压倒性（燥性 ' + out.dryRatio + '%），命局偏干。' +
          '这种情况下调候优先于扶抑——先用水把局润住，其他力量才谈得上运转。';
        return out;
      }
      if (dryRatio <= 0.28) {
        out.needed = true;
        out.what = '火';
        out.why = '整盘水金偏重（燥性仅 ' + out.dryRatio + '%），命局偏寒。' +
          '此时先要火来暖局，否则再多的生扶也是冷的、催不动。';
        return out;
      }
    }

    if (temp === '热' || temp === '燥') {
      out.needed = true;
      out.what = '水';
      out.why = '生于' + st.monthZhi + '月（' + temp + '），月令本身带燥气。' +
        '此时首务是调候——用水润局，让整个盘不至于干裂，再谈扶抑。';
    } else if (temp === '寒') {
      out.needed = true;
      out.what = '火';
      out.why = '生于' + st.monthZhi + '月（' + temp + '），月令本身带寒气。' +
        '此时首务是暖局——先用火驱寒，命局有了温度，其他力量才运转得动。';
    }
    return out;
  }

  /* ============================================================
     五 · 格局判断
     ------------------------------------------------------------
     以月令为准取格：月令本气透干 → 正格；不透 → 看中气；
     月令为比劫 → 看是否成专旺/从格。
     ============================================================ */

  var SHISHEN_FOR_GE = {
    '正官': '正官格', '七杀': '七杀格', '正财': '正财格', '偏财': '偏财格',
    '食神': '食神格', '伤官': '伤官格', '正印': '正印格', '偏印': '偏印格',
    '比肩': '建禄格', '劫财': '月刃格'
  };

  /* 天干相对日主的十神（简化版，与 index.js 的十神一致） */
  function shiShenOf(gan, dayGan) {
    var gWx = GAN_WX[gan], dWx = GAN_WX[dayGan];
    var sameYinYang = ((['甲','丙','戊','庚','壬'].indexOf(gan) >= 0) ===
                       (['甲','丙','戊','庚','壬'].indexOf(dayGan) >= 0));
    if (gWx === dWx) return sameYinYang ? '比肩' : '劫财';
    if (sheng(dWx) === gWx) return sameYinYang ? '食神' : '伤官';
    if (ke(dWx) === gWx) return sameYinYang ? '偏财' : '正财';
    if (ke(gWx) === dWx) return sameYinYang ? '七杀' : '正官';
    if (sheng(gWx) === dWx) return sameYinYang ? '偏印' : '正印';
    return '比肩';
  }

  function geJu(r, st) {
    var monthZhi = st.monthZhi;
    var dayGan = st.dayGan;
    var cang = CANG_GAN[monthZhi] || [];
    var out = { name: '', basis: '', confidence: 'common' };

    // 天干列表（不含日干）
    var gans = [r.pillars.year.gan, r.pillars.month.gan, r.pillars.hour.gan];

    // 1. 月令本气是否透干
    var benGan = cang[0] ? cang[0][0] : null;
    if (benGan && gans.indexOf(benGan) >= 0) {
      var ss = shiShenOf(benGan, dayGan);
      out.name = SHISHEN_FOR_GE[ss] || (ss + '格');
      out.basis = '月令本气「' + benGan + '」透干，取为' + out.name;
      return out;
    }

    // 2. 中气是否透干
    if (cang[1]) {
      var zhongGan = cang[1][0];
      if (gans.indexOf(zhongGan) >= 0) {
        var ss2 = shiShenOf(zhongGan, dayGan);
        out.name = SHISHEN_FOR_GE[ss2] || (ss2 + '格');
        out.basis = '月令中气「' + zhongGan + '」透干，取为' + out.name;
        return out;
      }
    }

    // 3. 都不透：按月令本气取格（力量仍在）
    if (benGan) {
      var ss3 = shiShenOf(benGan, dayGan);
      out.name = SHISHEN_FOR_GE[ss3] || (ss3 + '格');
      out.basis = '月令本气「' + benGan + '」虽未透干，但月令主气仍在此，按本气取' + out.name;
      out.confidence = 'dispute';
      return out;
    }

    out.name = '未定';
    out.basis = '月令藏干异常，未能取格';
    out.confidence = 'low';
    return out;
  }

  /* ============================================================
     六 · 对外接口
     ============================================================ */

  T.baziAnalysis = {
    /** 地支藏干 */
    cangGan: function (zhi) { return CANG_GAN[zhi] || []; },
    /** 查长生 */
    changSheng: function (gan, zhi) {
      return (CHANG_SHENG[gan] && CHANG_SHENG[gan][zhi]) || '—';
    },
    /** 月令旺衰 */
    wangShuai: wangShuai,
    /** 日主强弱 */
    strength: strength,
    /** 扶抑取用 */
    yongShen: yongShen,
    /** 调候 */
    tiaohou: tiaohou,
    /** 格局 */
    geJu: geJu,
    /** 综合：一次算全 */
    analyze: function (r) {
      var st = strength(r);
      return {
        strength: st,
        yong: yongShen(st),
        tiao: tiaohou(st, r),
        ge: geJu(r, st)
      };
    },
    /* 常量导出，供解读文案使用 */
    GAN_WX: GAN_WX,
    ZHI_WX: ZHI_WX,
    CANG_GAN: CANG_GAN,
    WX: WX
  };
})();
