/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 模块 · 八字（四柱排盘 · 纯本地）
 * ============================================================
 * 依赖 core/calendar.js：节气解算 + 干支 + 十神
 * 不做任何网络请求，不上传出生信息。
 * ============================================================
 */
(function () {
  'use strict';

  var C = window.Diting.calendar;
  var T = window.Diting.registry;
  if (!C) return;

  var COL = { '木': '#7FA86B', '火': '#C8563C', '土': '#B99A5B', '金': '#C9C2B2', '水': '#6E8CA8' };

  var st = {
    date: '1990-06-15',
    time: '12:00',
    gender: 'm'
  };
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('bazi', null);
    if (!s) return;
    if (s.date) st.date = s.date;
    if (s.time) st.time = s.time;
    if (s.gender) st.gender = s.gender;
  })();

  function readInput() {
    var dp = st.date.split('-');
    var tp = st.time.split(':');
    return {
      year: parseInt(dp[0], 10),
      month: parseInt(dp[1], 10),
      day: parseInt(dp[2], 10),
      hour: parseInt(tp[0] || '0', 10),
      minute: parseInt(tp[1] || '0', 10)
    };
  }

  /* 十天干性格倾向（通行解读，非定论） */
  var GAN_TRAIT = {
    '甲': '参天之木——直、向上、有担当，认定的事不轻易改。用对了是主心骨，用错了就是固执。',
    '乙': '藤萝之木——柔、会借势、善于迂回，适应力强。柔不是弱，但过度依赖环境会失去方向。',
    '丙': '太阳之火——外放、热情、乐于照亮别人，天生表达欲强。留意话说得比事想得快。',
    '丁': '灯烛之火——内敛、细腻、能持续，不像丙火那样刺眼。长于持久，短于爆发。',
    '戊': '城墙之土——厚、稳、能承重，是别人靠得住的那种人。稳的代价是慢。',
    '己': '田园之土——包容、细致、务实，擅长把事一点点办成。务实过头容易在小事上反复。',
    '庚': '刀剑之金——刚、果断、讲义气，遇事敢出头。最该练的是「什么时候不出手」。',
    '辛': '首饰之金——锐、精细、讲分寸体面，对品质挑剔。敏锐的人容易受伤。',
    '壬': '江河之水——动、聪明、格局大，看得到远处。要防「什么都懂一点，什么都不深」。',
    '癸': '雨露之水——静、敏锐、善察人心，不动声色地看明白。看得太清容易内耗。'
  };

  /* 十神的日常含义（把术语翻译成人事） */
  var SHISHEN_MEANING = {
    '正财': '稳定收入、工资、务实积累',
    '偏财': '投资、意外之财、交际面',
    '正官': '职位、责任、社会规范',
    '七杀': '压力、竞争、魄力，也主突发的考核',
    '正印': '学历、靠山、长辈庇护',
    '偏印': '偏门学问、直觉、独处',
    '食神': '才艺、口福、温和的表达',
    '伤官': '才华外露、口才、锋芒',
    '比肩': '自我、同辈、独立',
    '劫财': '分夺、竞争、合作中的消耗'
  };

  /* 五行的性味 */
  var WX_MEANING = {
    '木': '生长、计划、仁厚',
    '火': '热情、表达、行动',
    '土': '稳定、承载、信用',
    '金': '果断、规则、分寸',
    '水': '流动、智慧、财路'
  };

  /* 缺某一行时怎么办——必须分「喜用」与「忌神」两条路。
     见缺就补是命理里最常见的误区：缺不等于需要，忌神补了反而添乱。 */
  var WX_FIX = {
    '木': { lack: '容易起头难、做事没章法，计划常常停在纸上',
            like: '给自己立规矩：把计划写下来、按期交付；学一门要动脑又动手的手艺。',
            dislike: '木若为忌，别再往上加——先看是不是木多克身，该做的是减法。',
            note: '比摆盆发财树实在。' },
    '火': { lack: '容易冷淡、闷、不主动表达，机会送到眼前也不开口',
            like: '增加热度和曝光：多出门见人、运动出汗、练当众开口。',
            dislike: '火若为忌，反而要降温——减少应酬、稳住作息，别再往外烧。',
            note: '比点一盏红灯笼有用。' },
    '土': { lack: '容易坐不住、飘、承诺了却难兑现',
            like: '建立固定节奏：规律作息、少搬家、记账、养一盆需要天天照顾的东西。',
            dislike: '土若为忌，别再加重——少囤东西、少背不属于你的责任，学会往外卸。',
            note: '比摆个陶瓷摆件管用。' },
    '金': { lack: '容易决断难、拖着、该拒绝时拒绝不了',
            like: '练「做减法」：定期清东西、学规则性强的事（财务、法务、合同）、该断的断。',
            dislike: '金若为忌，别一味硬断——先看是不是太刚易折，该留的余地要留。',
            note: '比挂串铜钱有效。' },
    '水': { lack: '容易思路僵、路子窄、认死理',
            like: '增加流动：学理财、多出差走动、游泳、读杂书。',
            dislike: '水若为忌，别盲目奔波——把节奏稳住，先把手上这段路走扎实。',
            note: '比放个鱼缸有用。' }
  };

  /* 大运所处的年龄段主题 */
  function stageOf(age) {
    if (age < 11) return '童年到少年，主题多半由家庭环境决定';
    if (age < 21) return '求学阶段，主题在读书、长本事';
    if (age < 31) return '立业之初，主题在找工作、定方向';
    if (age < 41) return '成家立业的十年，主题在家庭与事业的成型';
    if (age < 51) return '中段发力，主题在积累与稳固';
    if (age < 61) return '中年转折，主题在守成与调整';
    return '晚年，主题在收束与传承';
  }

  /**
   * 流年：从今年起若干年，每年配十神并对应所行大运
   */
  function computeLiunian(r, dy, birthYear, count) {
    var now = new Date().getFullYear();
    var out = [];
    var dayGan = r.pillars.day.ganIdx;

    for (var i = 0; i < (count || 6); i++) {
      var y = now + i;
      var yearIdx = ((y - 4) % 60 + 60) % 60;
      var gan = yearIdx % 10;
      var zhi = yearIdx % 12;
      var age = y - birthYear;

      var dyItem = null;
      if (dy && dy.list.length) {
        for (var k = dy.list.length - 1; k >= 0; k--) {
          if (age >= dy.list[k].age) { dyItem = dy.list[k]; break; }
        }
        if (!dyItem && age >= 0) dyItem = dy.list[0];
      }

      out.push({
        year: y,
        gz: C.GAN[gan] + C.ZHI[zhi],
        ss: C.shiShen(dayGan, gan),
        age: age,
        isNow: i === 0,
        dyun: dyItem ? dyItem.gz : '未起运',
        dyunSs: dyItem ? dyItem.ss : ''
      });
    }
    return out;
  }

  /* ---------- 大运 ---------- */
  function gzIndex(g, z) {
    for (var i = 0; i < 60; i++) if (i % 10 === g && i % 12 === z) return i;
    return -1;
  }

  /**
   * 起运与大运
   * 阳男阴女顺行、阴男阳女逆行；3 天折 1 年
   */
  function computeDayun(fp, gender, inp) {
    var birthJD = C.jdFromBeijing(inp.year, inp.month, inp.day,
      (inp.hour || 0) + (inp.minute || 0) / 60);

    var yearGan = fp.pillars.year.ganIdx;
    var isYang = yearGan % 2 === 0;          // 甲丙戊庚壬为阳
    var isMale = gender === 'm';
    var forward = (isYang && isMale) || (!isYang && !isMale);

    // 找顺行后的下一个节 / 逆行前的上一个节
    var best = null;
    var y = inp.year;
    [y - 1, y, y + 1].forEach(function (yy) {
      C.JIE.forEach(function (j) {
        var t = C.termJD(yy, j);
        var diff = t - birthJD;
        if (forward && diff > 0 && (!best || diff < best.diff)) best = { t: t, diff: diff, jie: j };
        if (!forward && diff < 0 && (!best || -diff < best.diff)) best = { t: t, diff: -diff, jie: j };
      });
    });

    if (!best) return null;

    // 3 天 = 1 年；1 天 = 4 个月；1 时辰 = 10 天
    var totalMonths = best.diff * 4;                 // 天数 × 4 月
    var startYear = Math.floor(totalMonths / 12);
    var startMonth = Math.round(totalMonths % 12);

    var mGan = fp.pillars.month.ganIdx;
    var mZhi = fp.pillars.month.zhiIdx;
    var base = gzIndex(mGan, mZhi);

    var list = [];
    for (var i = 1; i <= 10; i++) {
      var idx = forward ? (base + i) % 60 : ((base - i) % 60 + 60) % 60;
      var g = idx % 10, z = idx % 12;
      var age = startYear + (i - 1) * 10;
      list.push({
        gz: C.GAN[g] + C.ZHI[z],
        gan: C.GAN[g], zhi: C.ZHI[z],
        age: age,
        year: inp.year + age,
        ss: C.shiShen(fp.pillars.day.ganIdx, g)
      });
    }

    return {
      forward: forward,
      direction: forward ? '顺行' : '逆行',
      startAge: startYear,
      startMonth: startMonth,
      startText: startYear + '岁' + (startMonth ? startMonth + '个月' : '') + '起运',
      list: list
    };
  }

  /* ---------- 卦位 HTML ---------- */
  function pillarsHtml(r) {
    var p = r.pillars;
    var cols = [
      { k: 'year', n: '年柱', extra: '' },
      { k: 'month', n: '月柱', extra: '' },
      { k: 'day', n: '日柱', extra: '日主' },
      { k: 'hour', n: '时柱', extra: '' }
    ];
    return '<div class="pillars">' + cols.map(function (c) {
      var pl = p[c.k];
      var isDay = c.k === 'day';
      var ssGan = isDay ? '日主' : pl.shiShenGan;
      var cang = pl.shiShenZhi.map(function (x) {
        return x.gan + '<span class="ss">' + x.shiShen + '</span>';
      }).join(' · ');
      return '<div class="pillar' + (isDay ? ' is-day' : '') + '">' +
        '<div class="pn">' + c.n + '</div>' +
        '<div class="ss">' + ssGan + '</div>' +
        '<div class="gz">' +
          '<span class="gan" style="color:' + COL[pl.ganWx] + '">' + pl.gan + '</span>' +
          '<span class="zhi" style="color:' + COL[pl.zhiWx] + '">' + pl.zhi + '</span>' +
        '</div>' +
        '<div class="wxc">' + pl.ganWx + ' · ' + pl.zhiWx + '</div>' +
        '<div class="cang">' + cang + '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  /* ---------- 五行 HTML ---------- */
  function wxHtml(r) {
    var total = 0;
    Object.keys(r.wxCount).forEach(function (k) { total += r.wxCount[k]; });
    var max = Math.max.apply(null, Object.keys(r.wxCount).map(function (k) { return r.wxCount[k]; })) || 1;

    var bars = ['木', '火', '土', '金', '水'].map(function (k) {
      var n = r.wxCount[k];
      var pct = Math.round(n / total * 100);
      var w = Math.round(n / max * 100);
      return '<div class="wx-row">' +
        '<span class="wx-k" style="color:' + COL[k] + '">' + k + '</span>' +
        '<div class="wx-track"><div class="wx-fill" style="width:' + w + '%;background:' + COL[k] + '"></div></div>' +
        '<span class="wx-n">' + n + ' <i>' + pct + '%</i></span>' +
      '</div>';
    }).join('');

    var missing = Object.keys(r.wxCount).filter(function (k) { return r.wxCount[k] === 0; });

    return bars +
      '<p class="hint" style="margin-top:14px">' +
      (missing.length
        ? '五行中未出现：<b style="color:var(--ink)">' + missing.join('、') + '</b>。缺不等于差，是否需补要看整体格局与需要。'
        : '五行俱全。') +
      ' 先天日主为 <b style="color:var(--ink)">' + r.dayMaster.gan + '（' + r.dayMaster.yy + r.dayMaster.wx + '）</b>。</p>';
  }

  /* ---------- 节气 HTML ---------- */
  function jieHtml(r) {
    var rows = [];
    rows.push(['所处节气', r.jie ? (r.jie.name + '（' + r.jie.branch + '月）') : '—']);
    if (r.jie) rows.push(['交节时刻', r.jie.time]);
    rows.push(['当年立春', r.liChun]);
    rows.push(['年柱按立春换', r.yearChangedByLiChun ? '是（未到立春，作上一年）' : '否']);
    rows.push(['子时换日', r.dayShifted ? '是（23 时后作次日）' : '否']);
    return rows.map(function (x) {
      return '<div class="kv"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>';
    }).join('');
  }

  /* ---------- 挂载 ---------- */
  function create(el) {
    el.innerHTML =
      '<div class="mod">' +
        '<div class="block">' +
          '<p class="block-title">出生信息</p>' +
          '<div class="bazi-inputs">' +
            '<label><span>日期</span><input type="date" class="bi-date" value="' + st.date + '"></label>' +
            '<label><span>时间</span><input type="time" class="bi-time" value="' + st.time + '"></label>' +
          '</div>' +
          '<div class="row" style="margin-top:16px">' +
            '<label>性别<small>用于后续排大运（阳男阴女顺行）</small></label>' +
            '<div class="segmented bi-gender" role="group">' +
              '<button type="button" data-g="m" class="' + (st.gender === 'm' ? 'on' : '') + '">男</button>' +
              '<button type="button" data-g="f" class="' + (st.gender === 'f' ? 'on' : '') + '">女</button>' +
            '</div>' +
          '</div>' +
          '<p class="hint">时间按北京时间计算，暂未做真太阳时校正。出生信息只在本机计算，不上传。</p>' +
        '</div>' +

        '<div class="card card--hero">' +
          '<div class="bazi-pillars"></div>' +
        '</div>' +

        '<div class="card">' +
          '<p class="card-title">五行分布</p>' +
          '<div class="bazi-wx"></div>' +
        '</div>' +

        '<div class="card">' +
          '<p class="card-title">大运</p>' +
          '<div class="bazi-dayun"></div>' +
        '</div>' +

        '<div class="card">' +
          '<p class="card-title">流年</p>' +
          '<div class="bazi-liunian"></div>' +
        '</div>' +

        '<div class="card">' +
          '<p class="card-title">节气定位</p>' +
          '<div class="bazi-jie"></div>' +
        '</div>' +

        '<details class="block"><summary>规则依据</summary><div class="body bazi-cite"></div></details>' +
      '</div>';

    var dateEl = el.querySelector('.bi-date');
    var timeEl = el.querySelector('.bi-time');
    var genEl = el.querySelector('.bi-gender');

    function refresh() {
      var inp = readInput();
      if (!inp.year || !inp.month || !inp.day) return;

      var r;
      try {
        r = C.fourPillars(inp);
      } catch (err) {
        el.querySelector('.bazi-pillars').innerHTML =
          '<p style="color:var(--cinnabar-lt);margin:0">排盘出错：' + err.message + '</p>';
        return;
      }

      el.querySelector('.bazi-pillars').innerHTML = pillarsHtml(r);
      el.querySelector('.bazi-wx').innerHTML = wxHtml(r);
    if (window.Diting && window.Diting.prov) {
      var bzHost = el.querySelector('.bazi-wx');
      window.Diting.prov.clean(bzHost.parentNode);
      bzHost.insertAdjacentHTML('afterend',
        window.Diting.prov.render(['BZ-YUELING-01', 'BZ-YONGSHEN-01', 'BZ-WANGSHUAI-01', 'BZ-MINGYUN-01', 'BZ-BINGYAO-01']));
    }
      el.querySelector('.bazi-jie').innerHTML = jieHtml(r);

      // 大运
      var dy = computeDayun(r, st.gender, inp);
      if (dy) {
        el.querySelector('.bazi-dayun').innerHTML =
          '<div class="kv"><span>排法</span><b>' + dy.direction +
            '（' + (r.pillars.year.ganIdx % 2 === 0 ? '阳年' : '阴年') +
            (st.gender === 'm' ? '男' : '女') + '）</b></div>' +
          '<div class="kv"><span>起运</span><b>' + dy.startText + '</b></div>' +
          '<div class="dy-list">' + dy.list.map(function (d, i) {
            return '<div class="dy-item">' +
              '<div class="dy-gz">' + d.gan + '<br>' + d.zhi + '</div>' +
              '<div class="dy-ss">' + d.ss + '</div>' +
              '<div class="dy-age">' + d.age + '岁</div>' +
              '<div class="dy-yr">' + d.year + '</div>' +
            '</div>';
          }).join('') + '</div>';
      } else {
        el.querySelector('.bazi-dayun').innerHTML = '<p class="hint">无法计算起运。</p>';
      }

      // 流年
      var ln = computeLiunian(r, dy, inp.year, 6);
      el.querySelector('.bazi-liunian').innerHTML =
        '<div class="ln-head"><span>年份</span><span>干支</span><span>十神</span><span>年龄</span><span>大运</span></div>' +
        ln.map(function (x) {
          return '<div class="ln-row' + (x.isNow ? ' now' : '') + '">' +
            '<span class="ln-year">' + x.year + (x.isNow ? ' <i>今</i>' : '') + '</span>' +
            '<span class="ln-gz">' + x.gz + '</span>' +
            '<span class="ln-ss">' + x.ss + '</span>' +
            '<span class="ln-age">' + x.age + '</span>' +
            '<span class="ln-dy">' + x.dyun + '</span>' +
          '</div>';
        }).join('');

      buildInsight(r, dy, ln);

      el.querySelector('.bazi-cite').innerHTML = r.citations.map(function (c) {
        return '<p style="margin:0 0 10px"><b style="color:var(--gold)">' + c.id + '</b><br>' + c.text +
          '<br><span style="color:var(--ink-3)">出处：' + c.source + '</span></p>';
      }).join('') +
        '<p style="margin:0;color:var(--ink-3)">神煞尚未实现，当前出四柱、十神、大运与流年。</p>';

      if (window.Diting.store) window.Diting.store.set('bazi', st);
    }

    /* ---------- 解读 ---------- */
    function buildInsight(r, dy, ln) {
      if (!window.Diting.explain || !window.Diting.insight) return;
      var ex = window.Diting.explain;
      var items = [];
      var BZ_LORE = (window.Diting.baziLore || {}).SHISHEN || {};
      var BZ_WX = (window.Diting.baziLore || {}).WX_DEPTH || {};
      var dm = r.dayMaster;
      var trait = GAN_TRAIT[dm.gan] || '';

      /* 命局分析：强弱 / 用神 / 调候 / 格局 */
      var AA = window.Diting.baziAnalysis;
      var A = AA ? AA.analyze(r) : null;

      var missing = Object.keys(r.wxCount).filter(function (k) { return r.wxCount[k] === 0; });
      var maxWx = Object.keys(r.wxCount).reduce(function (a, b) {
        return r.wxCount[a] >= r.wxCount[b] ? a : b;
      });
      var minWx = Object.keys(r.wxCount).reduce(function (a, b) {
        return r.wxCount[a] <= r.wxCount[b] ? a : b;
      });

      /* ===== 1. 综合：把数值翻译成人 ===== */
      var pts = [];

      // 日主强弱：优先用命局分析的结果，没有引擎时退回粗算
      var strong = A ? (A.strength.score >= 55) : (r.wxCount[dm.wx] >= 3);
      var levelText = A ? A.strength.level : (strong ? '偏旺' : '不重');

      pts.push({
        text: '你是' + dm.gan + dm.wx + '，命局判为「' + levelText + '」' +
          (A ? '（强弱 ' + A.strength.score + ' 分）' : '') + '。' +
          (strong
            ? '这意味着「' + WX_MEANING[dm.wx] + '」这一路是你身上最重的底色，用得好是长处，用过头就是短板。'
            : '这意味着你的底色不极端，适应面较宽，但也少了那股一往无前的劲。')
      });

      // 用神：这才是「该怎么办」
      if (A) {
        pts.push({
          text: '喜用取' + A.yong.xi.join('、') + '，忌' + A.yong.ji.join('、') + '。' +
            '取用方法是「' + A.yong.method + '」——' +
            (A.yong.xi.length
              ? '凡属' + A.yong.xi.join('、') + '的方位、颜色、行业、做事方式，对你是助力；' +
                '属' + A.yong.ji.join('、') + '的，则容易越用力越拧。'
              : '')
        });
        // 通关是特殊情况，要单独讲，否则用户看不懂为什么多了个「中间五行」
        if (A.yong.tongGuan) {
          pts.push({
            text: '这里要靠「通关」：' + A.yong.xi[0] + '不是直接帮你，而是把克你的力量引走。' +
              '直接对抗（硬补印星）你没有底子，绕一道反而走得通。'
          });
        }
      }

      // 调候：太燥太寒时要压过扶抑
      if (A && A.tiao.needed) {
        var tiaoWx = A.tiao.what;
        var tiaoIsJi = A.yong.ji.indexOf(tiaoWx) >= 0;
        pts.push({
          text: '调候上需要「' + tiaoWx + '」。' + A.tiao.why +
            (tiaoIsJi
              ? '\n注意这里有个张力：' + tiaoWx + '对你在扶抑上是' + A.yong.ji.indexOf(tiaoWx) +
                '忌神，但局太燥又不能没有它。做法是「用而不纵」——少量调和（比如居住近水、作息规律），' +
                '不要把它变成主攻方向。'
              : '这一点比扶抑更优先——局不调好，补什么都不进。')
        });
      }

      // 格局
      if (A) {
        pts.push({
          text: '格局取「' + A.ge.name + '」。' + A.ge.basis + '。' +
            (A.ge.confidence === 'dispute'
              ? '注意：月令主气未透干，此格局判定有流派分歧，仅供参考。'
              : '')
        });
      }

      // 最旺的一行 → 强项
      if (maxWx !== dm.wx) {
        pts.push({
          text: maxWx + '最多（' + r.wxCount[maxWx] + '个）。' + WX_MEANING[maxWx] +
            '是你相对突出的地方，做事时下意识会走这条路子。'
        });
      }

      // 缺的一行 → 短板，但说清楚不等于差
      if (missing.length) {
        pts.push({
          text: '缺' + missing.join('、') + '。缺不是「没有」，是这一路的力量来得慢、要靠后天补。' +
            '但补之前先确认它是喜是忌——上面的喜用里若有它才该补。'
        });
      }

      // 大运主题
      if (dy && dy.list.length) {
        var cur = dy.list[0];
        pts.push({
          text: '眼下第一步大运是' + cur.gz + '（' + cur.ss + '），约 ' + cur.age + ' 岁起。' +
            cur.ss + '主' + (SHISHEN_MEANING[cur.ss] || '—') +
            '，这十年的重心多半落在这一块。'
        });
      }

      items.push(ex.summary({
        headline: '你是' + dm.gan + dm.wx + '（' + dm.yy + '），' +
          (A ? '命局' + A.strength.level + '，喜' + A.yong.xi.join('、') : (strong ? dm.wx + '偏旺' : dm.wx + '不重')) +
          (missing.length ? '；八字里没有' + missing.join('和') : '；五行俱全') + '。',
        points: pts,
        advice: '这里的强弱按「三得 + 党众」四项判定（得令、得地、得势、党众各 25 分，泄耗按全盘占比扣），' +
          '取用走子平法扶抑，辅以调候。不同流派权重不同，结论供参照——但方向可以作为决策的参考，' +
          '不再只是罗列现象。',
        confidence: 'common'
      }));

      /* ===== 2. 日主详解 ===== */
      items.push(ex.item({
        title: '日主 ' + dm.gan,
        subtitle: dm.yy + dm.wx + ' · 命主',
        level: 'flat',
        brief: '你的日主是' + dm.gan + '——' + trait.replace('——', '，'),
        why: '日主就是日柱的天干，代表你自己。八字里其他七个字跟它的五行生克、阴阳异同，构成了十神关系——财、官、印、食伤、比劫，都是相对它而言的。',
        todo: A
          ? '日主强弱已判为「' + A.strength.level + '」（' + A.strength.score + ' 分）。' +
            '四柱的用法是：先定日主强弱 → 再取喜用 → 最后落到具体的事。'
          : '看命先看日主强弱，再看用神喜忌，最后才轮到具体的事。',
        caution: '性格倾向是通行的归纳，不是给你下定义。甲木的人也有不倔的，辛金的人也有钝感的——别拿它当标签。',
        more: '以为日主就是「命运」。它只是你在这套体系里的坐标原点，走到哪儿还要看大运、流年和你自己怎么选。',
        source: '子平法通例',
        ruleId: 'BAZI-DAYMASTER',
        confidence: 'common'
      }));

      /* ===== 2.5 命局判断：强弱拆解 + 用神 + 调候 + 格局 ===== */
      if (A) {
        var st = A.strength;
        var p2 = st.parts;

        // 强弱拆解：逐项说分从哪来
        var strongWhy = '四项各 25 分，再加泄耗扣分：\n' +
          '· 得令 ' + p2.deLing + ' —— 生于' + st.monthZhi + '月，日主在此为「' + st.wangShuai + '」' +
            '（' + st.changSheng + '）\n' +
          '· 得地 ' + p2.deDi + ' —— 地支通根 ' + st.gen.length + ' 处' +
            (st.gen.length
              ? '：' + st.gen.map(function (g) { return g.gan + '（' + g.position + '·' + g.cangPos + '）'; }).join('、')
              : '') + '\n' +
          '· 得势 ' + p2.deShi + ' —— 天干帮扶 ' + st.support.length + ' 处' +
            (st.support.length
              ? '：' + st.support.map(function (s) { return s.gan + '（' + s.type + '）'; }).join('、')
              : '，没有比劫或印星透干') + '\n' +
          '· 党众 ' + p2.dangZhong + ' —— 全盘帮扶五行占 ' + st.helpRatio + '%（' +
            st.helpWx + '/' + st.allWx + '）\n' +
          '· 泄耗 −' + st.drainScore + ' —— 克泄耗五行占 ' + (st.drainRatio || 0) + '%' +
            '\n\n合计 ' + st.score + ' 分，判为「' + st.level + '」。';

        var judgeTodo = '';
        if (A.tiao.needed) {
          judgeTodo += '【调候优先】' + A.tiao.what + '。' + A.tiao.why + '\n\n';
        }
        judgeTodo += '【取用】' + A.yong.reason + '\n\n';
        judgeTodo += '【喜忌落地】喜' + A.yong.xi.join('、') + '，忌' + A.yong.ji.join('、') + '。\n' +
          '· 方位：' + A.yong.xi.map(function (w) {
            return w + '对应' + ({ '木': '东', '火': '南', '土': '中/西南东北', '金': '西', '水': '北' }[w] || '—');
          }).join('；') + '\n' +
          '· 颜色与材质：' + A.yong.xi.map(function (w) {
            return w + '用' + ({ '木': '青绿、木质', '火': '红紫、暖光', '土': '黄褐、陶瓷石材', '金': '白金银、金属', '水': '黑蓝、水景' }[w] || '—');
          }).join('；') + '\n' +
          '· 行业倾向：' + A.yong.xi.map(function (w) {
            return w + '主' + ({ '木': '教育、文化、成长型', '火': '传播、能源、热度型', '土': '地产、农业、稳定型', '金': '金融、法务、规则型', '水': '贸易、物流、流动型' }[w] || '—');
          }).join('；');

        items.push(ex.item({
          title: '命局判断：' + st.level,
          subtitle: st.score + ' 分 · ' + A.ge.name + (A.yong.tongGuan ? ' · 通关' : ''),
          level: (st.score >= 55 ? 'good' : (st.score < 30 ? 'bad' : 'flat')),
          brief: st.dayGan + st.dayWx + '生于' + st.monthZhi + '月（' + st.wangShuai + '），' +
            '通根 ' + st.gen.length + ' 处、天干帮扶 ' + st.support.length + ' 处、' +
            '全盘帮扶占 ' + st.helpRatio + '%，判为「' + st.level + '」。' +
            (A.yong.tongGuan ? '特殊之处在于要靠' + A.yong.tongGuan + '通关。' : ''),
          why: strongWhy,
          todo: judgeTodo,
          caution: '强弱权重在各流派间有差异（有人月令为主，有人党众为主）。' +
            '本引擎四项等权，倾向「看党众之势」。若你的盘处在分级边界（比如 43 分），' +
            '换一种权重可能得出不同结论——这时更该看用神是否一致，而不是纠结强弱标签。' +
            (A.ge.confidence === 'dispute' ? '\n格局方面：月令主气未透干，取格存在分歧。' : ''),
          more: '命理判断的价值不在「准不准」，在「有没有把话说清楚」。一个只给结论不说依据的判断，' +
            '和一个把权重、假设、分歧都摆出来的判断，前者更让你舒服，后者更能让你做对决定。',
          source: '子平法 · 三得党众强弱法；扶抑取用；《穷通宝鉴》调候',
          ruleId: 'BAZI-STRENGTH',
          confidence: A.strength.borderline ? 'dispute' : 'common'
        }));
      }

      /* ===== 2.6 C 层：性格 / 事业 ===== */
      if (A) {
        /* 十神统计：天干 + 地支藏干 */
        var ssCount = {};
        var addSs = function (ss) {
          if (!ss) return;
          ssCount[ss] = (ssCount[ss] || 0) + 1;
        };
        ['year', 'month', 'hour'].forEach(function (k) { addSs(r.pillars[k].shiShenGan); });
        ['year', 'month', 'day', 'hour'].forEach(function (k) {
          (r.pillars[k].shiShenZhi || []).forEach(function (x) { addSs(x.shiShen); });
        });
        var ssKeys = Object.keys(ssCount).sort(function (a, b) { return ssCount[b] - ssCount[a]; });
        var topSs = ssKeys.slice(0, 2);

        var SS_CAT = {
          '比肩': '同辈·自我', '劫财': '同辈·争夺',
          '食神': '输出·才华', '伤官': '表达·锋芒',
          '正财': '稳健之财', '偏财': '流动之财',
          '正官': '规矩·责任', '七杀': '压力·魄力',
          '正印': '庇荫·学识', '偏印': '偏才·孤慧'
        };

        /* ---- 性格 ---- */
        var strongText = A.strength.score >= 55
          ? '身强的人，能量往外走——主动、能扛、不易被推动，但也容易过刚。'
          : (A.strength.score < 30
            ? '身弱的人，能量往内收——敏感、能觉察、不硬碰，但也容易内耗。'
            : '身量居中的人，进退都有余地——不极端，也不容易被一眼看穿。');

        var ssText = topSs.length
          ? topSs.map(function (k) {
              return k + '（' + (SS_CAT[k] || '') + '）出现 ' + ssCount[k] + ' 次';
            }).join('；')
          : '十神分布均匀';

        items.push(ex.item({
          title: '性格底色',
          subtitle: dm.gan + dm.wx + ' · ' + A.strength.level,
          level: 'flat',
          brief: trait.replace('——', '，') + '。' + strongText,
          why: '性格在三处成型：\n' +
            '① 日主本性——' + dm.gan + '的' +
              ({ '木': '生发、直、想长', '火': '向上、亮、要人看见', '土': '厚、承、稳', '金': '锐、断、讲规则', '水': '流、藏、通变' }[dm.wx] || '') + '\n' +
            '② 强弱——' + strongText + '\n' +
            '③ 十神分布——' + ssText + '。' +
            (topSs.length ? '\n次数最多的十神会主导行为模式：' +
              topSs.map(function (k) { return k + ' 主' + (SS_CAT[k] || ''); }).join('，') + '。' : ''),
          todo: '照着改：' +
            (A.strength.score >= 55
              ? '你不需要更努力，需要更「听劝」。身强的人最大的坑是「我觉得对」，而问题往往出在没听见别人说的那句。'
              : '你不需要更谨慎，需要更「露面」。身弱的人最大的坑是「等准备好了」，而机会往往在准备到七成时就过去了。'),
          caution: '性格标签只能描述倾向，不能预测行为。同样日主的人，一个沉一个跳，差别在教养、环境和选择。',
          more: '命理里的「性格」其实是倒推——先看见行为，再找八字解释。所以别拿它当自我实现的剧本。',
          source: '子平法 · 日主与十神性情',
          ruleId: 'BAZI-CHARACTER',
          confidence: 'common'
        }));

        /* ---- 事业 ---- */
        var guanN = (ssCount['正官'] || 0) + (ssCount['七杀'] || 0);
        var caiN = (ssCount['正财'] || 0) + (ssCount['偏财'] || 0);
        var shiN = (ssCount['食神'] || 0) + (ssCount['伤官'] || 0);
        var yinN = (ssCount['正印'] || 0) + (ssCount['偏印'] || 0);
        var biN = (ssCount['比肩'] || 0) + (ssCount['劫财'] || 0);

        var paths = [
          { name: '官杀路', n: guanN, desc: '走组织、管理、体制、专业资格——靠位置和规矩说话' },
          { name: '财星路', n: caiN, desc: '走经营、交易、资源整合——靠钱和关系说话' },
          { name: '食伤路', n: shiN, desc: '走技术、创作、表达——靠作品和手艺说话' },
          { name: '印星路', n: yinN, desc: '走学问、资历、依附平台——靠知识和背书说话' }
        ].sort(function (a, b) { return b.n - a.n; });

        var mainPath = paths[0];
        var emptyPath = paths.filter(function (p) { return p.n === 0; }).map(function (p) { return p.name; });

        items.push(ex.item({
          title: '事业路数与适合的位置',
          subtitle: (mainPath.n ? mainPath.name + '最重' : '各路过均衡') + ' · ' + A.strength.level,
          level: 'flat',
          brief: mainPath.n
            ? mainPath.name + '在你盘里最重（' + mainPath.n + ' 处）——' + mainPath.desc + '。'
            : '官、财、食伤、印四路都不突出，你的路更依赖具体环境而非天生倾向。',
          why: '四路力量：\n' +
            paths.map(function (p) {
              return '· ' + p.name + ' ' + p.n + ' 处 —— ' + p.desc;
            }).join('\n') +
            '\n\n为什么这样分：官杀代表「被组织认可」，财代表「能调动资源」，' +
            '食伤代表「有独立产出」，印代表「有背书」。四条路没有高下，只有顺逆。',
          todo: (mainPath.n
            ? '· 主攻：' + mainPath.name + '。这是你最省力的方向，硬换别的路会事倍功半。\n'
            : '') +
            (emptyPath.length
              ? '· 短板：' + emptyPath.join('、') + ' 在盘里是空的。这些路上你不会天然占优——要么补，要么绕开。\n'
              : '') +
            '· 时机：' + (A.yong.xi.length
              ? '走' + A.yong.xi.join('、') + '运（大运或流年）时，事业推进最顺；反之' + A.yong.ji.join('、') + '当头时，宜守不宜攻。'
              : '看大运流年的五行走向定进退。'),
          caution: '这不是「你该做什么工作」的答案。同一个官杀重的人，可以是公务员，也可以是项目经理——' +
            '路数描述的是「靠什么立身」，不是具体职位。',
          more: '很多人问「我适合什么」，其实问错了。该问的是「我靠什么能持续换到资源」，' +
            '前者是猜，后者能验证。',
          source: '子平法 · 十神配事业',
          ruleId: 'BAZI-CAREER',
          confidence: 'common'
        }));
      }

      /* ===== 2.7 C 层：六亲 / 婚姻 / 健康 ===== */
      if (A) {
        var ssC2 = {};
        var add2 = function (ss) { if (ss) ssC2[ss] = (ssC2[ss] || 0) + 1; };
        ['year', 'month', 'hour'].forEach(function (k) { add2(r.pillars[k].shiShenGan); });
        ['year', 'month', 'day', 'hour'].forEach(function (k) {
          (r.pillars[k].shiShenZhi || []).forEach(function (x) { add2(x.shiShen); });
        });

        var yinN2 = (ssC2['正印'] || 0) + (ssC2['偏印'] || 0);
        var caiN2 = (ssC2['正财'] || 0) + (ssC2['偏财'] || 0);
        var biN2 = (ssC2['比肩'] || 0) + (ssC2['劫财'] || 0);
        var guanN2 = (ssC2['正官'] || 0) + (ssC2['七杀'] || 0);
        var shiN2 = (ssC2['食神'] || 0) + (ssC2['伤官'] || 0);

        /* ---- 六亲 ---- */
        items.push(ex.item({
          title: '六亲关系',
          subtitle: '父母 · 兄弟 · 配偶 · 子女',
          level: 'flat',
          brief: '印星 ' + yinN2 + ' 处（母/长辈）、财星 ' + caiN2 + ' 处（父/妻缘）、' +
            '比劫 ' + biN2 + ' 处（兄弟姐妹/同辈）、官杀 ' + guanN2 + ' 处、食伤 ' + shiN2 + ' 处。',
          why: '六亲的对应关系：\n' +
            '· 母亲、长辈、庇护 → 印星（生我者）\n' +
            '· 父亲、妻子（男命）、可控资源 → 财星（我克者）\n' +
            '· 兄弟姐妹、同辈、竞争者 → 比劫（同我者）\n' +
            '· 子女 → 男命看官杀，女命看食伤\n\n' +
            '某一路多，代表这类关系在生活里占的比重大；某一路空，不代表没有这个人，' +
            '而是这段关系对你的助力或牵绊较弱。',
          todo: '· 印 ' + yinN2 + ' 处：' + (yinN2 >= 2
            ? '容易依赖长辈或平台。好处是有靠山，坏处是难独立决断。'
            : (yinN2 === 0 ? '少有现成的庇护，凡事得自己挣。这不是坏事，是逼你早独立。' : '有正常的长辈缘，不至于孤立也不至于依赖。')) + '\n' +
            '· 财 ' + caiN2 + ' 处：' + (caiN2 >= 2
            ? '与父亲或配偶的联结深，也容易因钱或情分散精力。'
            : (caiN2 === 0 ? '对钱的敏感度不高，或与父亲的缘分淡。' : '财缘平顺，不特别紧绷。')) + '\n' +
            '· 比劫 ' + biN2 + ' 处：' + (biN2 >= 2
              ? '同辈多、竞争多，合伙要先把规矩写清楚。'
              : '同辈关系不密，独立性强。'),
          caution: '六亲判断是这套体系里最容易伤人的部分——「克父」「克妻」这类说法没有依据，' +
            '也不该用来解释任何现实中的疏远。关系是互相的，不是八字决定的。',
          more: '古书里六亲的断语，很多是那个时代家庭结构的映射（多妻、宗族、早婚）。' +
            '今天照搬会失真。看关系，看现实互动比看八字准。',
          source: '子平法 · 六亲配十神',
          ruleId: 'BAZI-KINSHIP',
          confidence: 'dispute'
        }));

        /* ---- 婚姻 ---- */
        var isMale = true;
        if (r.input && r.input.gender) isMale = (r.input.gender === '男');
        var spouseN2 = isMale ? caiN2 : guanN2;
        var spouseStar = isMale ? '财星（妻星）' : '官星（夫星）';

        var ZHIWX2 = { '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火', '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水' };
        var SHENG2 = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
        var KE2 = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

        var dayZhi2 = r.pillars.day.zhi;
        var dzWx = ZHIWX2[dayZhi2] || '';
        var gongRel = '';
        if (dzWx === dm.wx) {
          gongRel = '配偶宫与日主同五行——找的人多半和你脾性相近，好处是懂你，坏处是吵架时谁也不让。';
        } else if (SHENG2[dzWx] === dm.wx) {
          gongRel = '配偶宫生扶日主——对方是给你补能量的那类，相处久了你会变松。';
        } else if (KE2[dzWx] === dm.wx) {
          gongRel = '配偶宫克日主——关系里有张力，需要一方让、一方接，硬顶会消耗。';
        } else if (SHENG2[dm.wx] === dzWx) {
          gongRel = '日主生配偶宫——你会主动付出多，注意别把自己耗空。';
        } else {
          gongRel = '日主克配偶宫——你在关系里偏主导，需要留意对方的感受。';
        }

        items.push(ex.item({
          title: '婚姻与感情',
          subtitle: spouseStar + ' ' + spouseN2 + ' 处 · 配偶宫' + dayZhi2,
          level: 'flat',
          brief: spouseStar + '在盘里有 ' + spouseN2 + ' 处。' +
            (spouseN2 === 0 ? '这一路偏空——感情上你不会天然被动或主动，更多取决于遇到的人。' : '') +
            gongRel,
          why: '婚姻看两处：\n' +
            '① 配偶星——' + (isMale ? '男命看财（妻星）' : '女命看官（夫星）') + '。' +
            '这颗星有力、有根，代表感情缘分自然来；空或受克，代表要主动经营。\n' +
            '② 配偶宫——日柱的地支，也就是你坐的那一格。它和日主的生克，' +
            '反映的是「你和伴侣的相处模式」。\n\n' +
            '注意：配偶星的判定按你的性别区分，所以同一天同一时辰出生的男女，婚姻解读不同。',
          todo: '· ' + (spouseN2 >= 2
            ? '配偶星有 ' + spouseN2 + ' 处：缘分不缺，但也容易同时有多个选择或牵扯。'
            : (spouseN2 === 0
              ? '配偶星空：不主动创造机会，感情就容易停在原地。这不是「没有」，是「要主动」。'
              : '配偶星一处：感情走向比较清晰，不太会出现意料之外的转折。')) + '\n' +
            '· ' + gongRel + '\n' +
            '· 时机：遇' + (A.yong.xi[0] || '喜用') + '旺的流年，感情推进会顺一截。',
          caution: '「夫妻宫受冲必离」「官星弱命不好」这类断语，属于旧时代的话术，' +
            '没有统计依据。婚姻质量取决于两个人的沟通和选择，不是天干地支。',
          more: '看婚姻最没用的就是看八字——它看不出你会不会沟通，会不会道歉，' +
            '会不会在对方累的时候递一杯水。这些才是决定婚姻的东西。',
          source: '子平法 · 夫妻星与夫妻宫',
          ruleId: 'BAZI-MARRIAGE',
          confidence: 'dispute'
        }));

        /* ---- 健康 ---- */
        var ORGAN = {
          '木': { organ: '肝、胆、筋膜、眼睛', over: '木过旺易动怒、偏头痛、眼疲劳', lack: '木弱则疏泄不足，容易郁、乏力、指甲脆' },
          '火': { organ: '心、小肠、血脉、舌', over: '火过旺易上火、失眠、心悸、口疮', lack: '火弱则循环差、手脚凉、精神不振' },
          '土': { organ: '脾、胃、肌肉、口唇', over: '土过旺易湿滞、腹胀、倦怠', lack: '土弱则消化弱、易胖易瘦、血糖不稳' },
          '金': { organ: '肺、大肠、皮肤、鼻', over: '金过旺易咳、皮肤干、鼻塞', lack: '金弱则免疫偏弱、易过敏、声低' },
          '水': { organ: '肾、膀胱、骨、耳', over: '水过旺易寒湿、水肿、腰重', lack: '水弱则腰酸、口干、耳鸣、夜尿多' }
        };
        var maxWx2 = Object.keys(r.wxCount).reduce(function (a, b) {
          return r.wxCount[a] >= r.wxCount[b] ? a : b;
        });
        var missing2 = Object.keys(r.wxCount).filter(function (k) { return r.wxCount[k] === 0; });

        var healthPts = [];
        healthPts.push(maxWx2 + '偏旺（' + r.wxCount[maxWx2] + ' 个）：' + ORGAN[maxWx2].over +
          '对应' + ORGAN[maxWx2].organ + '。');
        missing2.forEach(function (k) {
          healthPts.push('缺' + k + '：' + ORGAN[k].lack + '对应' + ORGAN[k].organ + '。');
        });
        if (A.tiao.needed) {
          healthPts.push('调候偏' + (A.tiao.what === '水' ? '燥' : '寒') + '：' +
            (A.tiao.what === '水'
              ? '容易内热、口干、皮肤紧——多补水、少熬夜、少吃辛辣。'
              : '容易循环慢、怕冷、手脚凉——多晒太阳、少生冷、适当动起来。'));
        }

        items.push(ex.item({
          title: '体质与健康倾向',
          subtitle: maxWx2 + '最旺' + (missing2.length ? ' · 缺' + missing2.join('、') : ''),
          level: 'flat',
          brief: '五行偏枯是这套体系看体质的依据：过旺的那一行，对应的脏腑容易被「用过头」；' +
            '缺的那一行，对应的功能容易「供不上」。',
          why: healthPts.join('\n') +
            '\n\n五行与脏腑的对应出自《黄帝内经》的五行归类，不是八字独创——所以这套对应在中医里也是通的。',
          todo: healthPts.map(function (s) { return '· ' + s; }).join('\n') +
            '\n· 体检优先查：' + (function () {
              var organs = [ORGAN[maxWx2].organ];
              missing2.forEach(function (k) { organs.push(ORGAN[k].organ); });
              return organs.slice(0, 3).join('；');
            })() + '。',
          caution: '五行断病是最不可靠的一环——同一八字的人可以得完全不同的病，' +
            '同一病症的人八字可以完全不同。这里的价值只是「提醒你留意哪类系统」，绝不能替代体检和就医。',
          more: '古书里「某命某年必患某病」的断法，在统计上站不住。' +
            '把八字当健康指南，不如把体检报告当健康指南。',
          source: '《黄帝内经》五行归类',
          ruleId: 'BAZI-HEALTH',
          confidence: 'low'
        }));
      }

      /* ===== 3. 五行详解：每一行都落到生活 ===== */
      var wxLines = ['木', '火', '土', '金', '水'].map(function (k) {
        var n = r.wxCount[k];
        return k + ' ' + (n === 0 ? '○ 没有' : '●'.repeat(n) + ' ' + n + '个') + '　' + WX_MEANING[k];
      }).join('\n');

      var wxTodo = [];
      wxTodo.push(maxWx + '最旺：' + WX_MEANING[maxWx] + '这条路你走得顺，但也容易过头——长处用老了就是短处。');

      if (missing.length) {
        wxTodo.push('缺 ' + missing.join('、') + '。缺不等于需要——先看这一行对你是喜还是忌，再决定补不补。逐行说：');
        missing.forEach(function (k) {
          var f = WX_FIX[k];
          if (f) {
            wxTodo.push('· ' + k + '——' + f.lack +
              '\n　若为喜用：' + f.like + f.note +
              '\n　若为忌神：' + f.dislike);
          }
        });
        wxTodo.push('注意：八字讲的「补」，补的是行为与习惯，不是摆件。摆件顶多提醒你，改不了你。');
      } else {
        wxTodo.push('五行俱全：分布还算完整，没有哪一项彻底断掉。');
      }

      items.push(ex.item({
        title: '五行五项，你各有多少',
        subtitle: ['木', '火', '土', '金', '水'].map(function (k) { return k + r.wxCount[k]; }).join(' · '),
        level: 'flat',
        brief: '四柱八个字里，' + maxWx + '占 ' + r.wxCount[maxWx] + ' 个' +
          (missing.length ? '，' + missing.join('、') + '一个都没有' : '') + '。',
        why: wxLines,
        todo: wxTodo.join('\n'),
        caution: '这是按「天干＋地支本气」粗算的八个字，藏干里的中气余气没算进去。真正的旺衰还要看月令——生在冬天的火，数量再多也弱。',
        more: '一看到「缺某行」就急着补。该问的是——这一行对你是喜还是忌。喜则补，忌则不必，见缺就补往往补错。',
        source: '子平法五行统计',
        ruleId: 'BAZI-WUXING',
        confidence: 'common'
      }));

      /* ===== 4. 大运详解：每一步都说清楚是什么 ===== */
      if (dy && dy.list.length) {
        var dyLines = dy.list.map(function (d) {
          var ssInfo = BZ_LORE[d.ss];
          var meaning = ssInfo ? ssInfo.core : (SHISHEN_MEANING[d.ss] || '');
          return d.age + '岁起 ' + d.gz + '　' + d.ss + '（' + meaning + '）\n　　' +
            stageOf(d.age) +
            (ssInfo ? '\n　　【这十年的课题】' + ssInfo.inDayun : '');
        }).join('\n\n');

        var first = dy.list[0];
        items.push(ex.item({
          title: '大运：你这一生的十步',
          subtitle: dy.direction + ' · ' + dy.startText,
          level: 'flat',
          brief: '从 ' + dy.startAge + ' 岁起，每十年换一步，共 ' + dy.list.length + ' 步。' +
            '眼下在' + first.gz + '运，主题是' + (SHISHEN_MEANING[first.ss] || '') + '。',
          why: dyLines,
          todo: '看大运不要只看干支，要看这十年落在你人生的哪个阶段。' +
            '同样是「正财」运，1 岁和 41 岁完全是两回事——前者是家庭条件，后者才是自己的收入。',
          caution: '起运时间依赖节气精度，本引擎节气误差数分钟，折算下来可能差几天到几周，属正常。',
          more: '把大运当「这十年一定怎样」。大运是背景气候，具体下雨还是晴天，还要看流年和你的选择。',
          source: '子平法起运通例',
          ruleId: 'BAZI-DAYUN',
          confidence: 'common'
        }));
      }

      /* ===== 5. 流年：今年怎么样 ===== */
      if (ln && ln.length) {
        var nowY = ln[0];
        var nextFew = ln.slice(1, 4);
        items.push(ex.item({
          title: '今年 ' + nowY.year + '　' + nowY.gz,
          subtitle: nowY.ss + ' · ' + nowY.age + '岁 · 行' + nowY.dyun + '运',
          level: 'flat',
          brief: '今年是' + nowY.gz + '年，' + nowY.ss + '当值——' + (BZ_LORE[nowY.ss] ? BZ_LORE[nowY.ss].core : (SHISHEN_MEANING[nowY.ss] || '')) +
            '是这一年的主题。你 ' + nowY.age + ' 岁，正走' + nowY.dyun + '（' + nowY.dyunSs + '）运。' +
            (BZ_LORE[nowY.ss] ? '\n\n【这一年】' + BZ_LORE[nowY.ss].inLiunian : ''),
          why: '流年是当年的干支，以日主为基准取十神。大运管十年、流年管一年，两个叠在一起才是这一年的底色。\n今年 ' +
            nowY.ss + ' × 大运' + nowY.dyunSs + '，就是你要面对的组合。',
          todo: nextFew.length ? '往后几年：\n' + nextFew.map(function (x) {
            return x.year + '　' + x.gz + '（' + x.ss + '）' + x.age + '岁·' + x.dyun + '运　' +
              (SHISHEN_MEANING[x.ss] || '');
          }).join('\n') : '',
          caution: '流年只算到十神层面，没细分到月份，也没结合神煞。真要断事，还得看流月与大运的配合。',
          more: '把流年当「今年运气好坏」。它只是主题提示——同样是正官年，有人升职有人被查，差别在人和事上。',
          source: '子平法流年',
          ruleId: 'BAZI-LIUNIAN',
          confidence: 'common'
        }));
      }

      window.Diting.insight.set(items);
    }

    dateEl.addEventListener('change', function () { st.date = this.value; refresh(); });
    timeEl.addEventListener('change', function () { st.time = this.value; refresh(); });
    genEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-g]');
      if (!b) return;
      st.gender = b.getAttribute('data-g');
      Array.prototype.forEach.call(this.querySelectorAll('button'), function (x) {
        x.classList.toggle('on', x === b);
      });
      refresh();
    });

    refresh();
  }

  T.register({
    id: 'bazi',
    name: '八字',
    icon: '☯',
    subtitle: '四柱 · 十神 · 五行 · 大运',
    order: 3,
    create: create
  });

  window.Diting.bazi = { computeDayun: computeDayun };
})();
