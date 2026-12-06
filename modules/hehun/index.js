/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 模块 · 合婚
 * ============================================================
 * 看两个人的八字相性：天干五合、地支六合六冲、日主生克、五行互补。
 * 全部是确定性的干支关系，不涉及「谁克谁命」这类断言。
 * ============================================================
 */
(function () {
  'use strict';

  var C = window.Diting.calendar;
  var T = window.Diting.registry;
  if (!C) return;

  var SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  var ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

  /* 天干五合 */
  var GAN_HE = { '甲己': '土', '乙庚': '金', '丙辛': '水', '丁壬': '木', '戊癸': '火' };
  /* 地支六合 */
  var ZHI_HE = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'];
  /* 地支六冲 */
  var ZHI_CHONG = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];

  function pairHit(a, b, list) {
    var s1 = a + b, s2 = b + a;
    for (var i = 0; i < list.length; i++) {
      if (list[i] === s1 || list[i] === s2) return true;
    }
    return false;
  }
  function ganHe(a, b) {
    var k = a + b, k2 = b + a;
    return GAN_HE[k] || GAN_HE[k2] || null;
  }

  var st = {
    a: { date: '1995-06-15', time: '12:00' },
    b: { date: '1993-09-20', time: '08:00' }
  };
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('hehun', null);
    if (!s) return;
    if (s.a && s.a.date) st.a = s.a;
    if (s.b && s.b.date) st.b = s.b;
  })();

  function parse(o) {
    var dp = o.date.split('-'), tp = o.time.split(':');
    var local = new Date(parseInt(dp[0], 10), parseInt(dp[1], 10) - 1, parseInt(dp[2], 10),
      parseInt(tp[0] || '0', 10), parseInt(tp[1] || '0', 10));
    /* 与八字一致：按设备时区读取，排盘前换算到北京时间 */
    var bj = new Date(local.getTime() + (local.getTimezoneOffset() + 480) * 60000);
    return {
      year: bj.getFullYear(), month: bj.getMonth() + 1, day: bj.getDate(),
      hour: bj.getHours(), minute: bj.getMinutes()
    };
  }

  function analyzeOne(o) {
    try { return C.fourPillars(parse(o)); } catch (e) { return null; }
  }

  /** 核心比对 */
  function compare(fa, fb) {
    var out = { signals: [], score: 0 };

    function add(s, v, kind) { out.signals.push({ t: s, v: v, kind: kind }); out.score += v; }

    // 1. 日主五行关系
    var wa = fa.dayMaster.wx, wb = fb.dayMaster.wx;
    if (wa === wb) add('日主同为' + wa + '（比和，性情相近）', 1, 'same');
    else if (SHENG[wa] === wb) add('你的' + wa + '生对方' + wb + '（你付出多）', 0, 'sheng');
    else if (SHENG[wb] === wa) add('对方的' + wb + '生你' + wa + '（对方照拂多）', 1, 'sheng');
    else if (KE[wa] === wb) add('你的' + wa + '克对方' + wb + '（你主导，易压人）', -1, 'ke');
    else if (KE[wb] === wa) add('对方的' + wb + '克你' + wa + '（对方主导，你易受压）', -1, 'ke');

    // 2. 日干五合
    var gzA = fa.pillars.day.gan, gzB = fb.pillars.day.gan;
    var he = ganHe(gzA, gzB);
    if (he) add('日干「' + gzA + gzB + '」五合化' + he + '（相投）', 2, 'he');

    // 3. 日支六合 / 六冲
    var zA = fa.pillars.day.zhi, zB = fb.pillars.day.zhi;
    if (pairHit(zA, zB, ZHI_HE)) add('日支「' + zA + zB + '」六合（相处融洽）', 2, 'he');
    if (pairHit(zA, zB, ZHI_CHONG)) add('日支「' + zA + zB + '」六冲（易起摩擦）', -2, 'chong');

    // 4. 年支（生肖）关系
    var yA = fa.pillars.year.zhi, yB = fb.pillars.year.zhi;
    if (pairHit(yA, yB, ZHI_HE)) add('生肖' + ZODIAC[C.ZHI.indexOf(yA)] + ZODIAC[C.ZHI.indexOf(yB)] + '六合', 1, 'he');
    if (pairHit(yA, yB, ZHI_CHONG)) add('生肖' + ZODIAC[C.ZHI.indexOf(yA)] + ZODIAC[C.ZHI.indexOf(yB)] + '相冲', -1, 'chong');

    // 5. 五行互补
    var needA = Object.keys(fa.wxCount).filter(function (k) { return fa.wxCount[k] === 0; });
    var needB = Object.keys(fb.wxCount).filter(function (k) { return fb.wxCount[k] === 0; });
    var bHasA = needA.filter(function (k) { return fb.wxCount[k] > 0; });
    var aHasB = needB.filter(function (k) { return fa.wxCount[k] > 0; });
    if (bHasA.length) add('对方补上你缺的' + bHasA.join('、'), 1, 'fill');
    if (aHasB.length) add('你补上对方缺的' + aHasB.join('、'), 1, 'fill');
    if (!needA.length && !needB.length) add('双方五行俱全，不存在互补需求', 0, 'none');

    return out;
  }

  function analyze() {
    var fa = analyzeOne(st.a), fb = analyzeOne(st.b);
    if (!fa || !fb) return { ok: false, message: '排盘失败，请检查出生时间' };
    var cmp = compare(fa, fb);

    var level, label;
    if (cmp.score >= 5) { level = 'good'; label = '相性很好'; }
    else if (cmp.score >= 2) { level = 'good'; label = '相性不错'; }
    else if (cmp.score >= -1) { level = 'flat'; label = '相性平平'; }
    else { level = 'bad'; label = '有冲克'; }

    return { ok: true, fa: fa, fb: fb, cmp: cmp, level: level, label: label };
  }

  /* ---------- 界面 ---------- */
  function create(el) {
    el.innerHTML =
      '<div class="mod">' +
        '<div class="block">' +
          '<p class="block-title">两个人</p>' +
          '<div class="hh-pair">' +
            '<div class="hh-side">' +
              '<div class="hh-lab">甲方</div>' +
              '<input type="date" class="hh-ad" value="' + st.a.date + '">' +
              '<input type="time" class="hh-at" value="' + st.a.time + '">' +
            '</div>' +
            '<div class="hh-side">' +
              '<div class="hh-lab">乙方</div>' +
              '<input type="date" class="hh-bd" value="' + st.b.date + '">' +
              '<input type="time" class="hh-bt" value="' + st.b.time + '">' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card"><p class="card-title">双方四柱</p><div class="hh-pillars"></div></div>' +
        '<div class="card card--hero"><div class="hh-result"></div></div>' +

        '<details class="card"><summary>规则依据</summary><div class="body hh-cite"></div></details>' +
      '</div>';

    var map = [['.hh-ad', 'a', 'date'], ['.hh-at', 'a', 'time'], ['.hh-bd', 'b', 'date'], ['.hh-bt', 'b', 'time']];
    map.forEach(function (m) {
      el.querySelector(m[0]).addEventListener('change', function () {
        st[m[1]][m[2]] = this.value;
        refresh(el);
      });
    });

    refresh(el);
  }

  function pillarRow(fp, name) {
    var p = fp.pillars;
    return '<div class="hh-row">' +
      '<span class="hh-name">' + name + '</span>' +
      '<span class="hh-gz">' + p.year.gz + '</span>' +
      '<span class="hh-gz">' + p.month.gz + '</span>' +
      '<span class="hh-gz day">' + p.day.gz + '</span>' +
      '<span class="hh-gz">' + p.hour.gz + '</span>' +
      '<span class="hh-wx">日主' + fp.dayMaster.gan + '·' + fp.dayMaster.wx + '</span>' +
    '</div>';
  }

  function refresh(el) {
    var r = analyze();
    if (!r.ok) { el.querySelector('.hh-result').innerHTML = '<p class="hint">' + r.message + '</p>'; return; }

    el.querySelector('.hh-pillars').innerHTML =
      '<div class="hh-row hh-head"><span class="hh-name"></span><span>年</span><span>月</span><span>日</span><span>时</span><span></span></div>' +
      pillarRow(r.fa, '甲') + pillarRow(r.fb, '乙');

    var lvlCls = r.level === 'good' ? 'good' : (r.level === 'bad' ? 'bad' : 'flat');

    el.querySelector('.hh-result').innerHTML =
      '<div class="mh-hero" style="padding-bottom:14px">' +
        '<div class="mh-name" style="font-size:30px">' + r.label + '</div>' +
        '<div class="mh-sub">综合 ' + (r.cmp.score > 0 ? '+' : '') + r.cmp.score + ' 分</div>' +
      '</div>' +
      r.cmp.signals.map(function (s) {
        var cls = s.v > 0 ? 'good' : (s.v < 0 ? 'bad' : 'flat');
        return '<div class="kv"><span><span class="tag ' + cls + '">' +
          (s.v > 0 ? '+' + s.v : s.v) + '</span></span><b style="text-align:left">' + s.t + '</b></div>';
      }).join('');

    fillHehunCite(el);
    buildInsight(r);
    if (window.Diting.store) window.Diting.store.set('hehun', st);
  }

  /* 规则依据：把合婚用的几条规则写清楚 */
  function fillHehunCite(el) {
    var c = el.querySelector('.hh-cite');
    if (!c || c.dataset.filled) return;
    c.dataset.filled = '1';
    c.innerHTML =
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">TIANGAN</b><br>' +
      '天干五合：甲己合土、乙庚合金、丙辛合水、丁壬合木、戊癸合火。双方日干成合，记加分。<br>' +
      '<span style="color:var(--ink-3)">出处：天干五合，传统命理通例</span></p>' +
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">DIZHI</b><br>' +
      '地支六合：子丑合土、寅亥合木、卯戌合火、辰酉合金、巳申合水、午未合土；' +
      '地支六冲：子午、丑未、寅申、卯酉、辰戌、巳亥。合记加分，冲记扣分。<br>' +
      '<span style="color:var(--ink-3)">出处：六合六冲，同上</span></p>' +
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">RIZHU</b><br>' +
      '日主生克：看两人日干五行的生克方向，相生为顺、相克为耗；再看五行互补，' +
      '一方缺的行另一方是否正好补上。<br>' +
      '<span style="color:var(--ink-3)">做法：只比原局四柱，不掺大运流年</span></p>' +
      '<p style="margin:0"><b style="color:var(--gold)">SCOPE</b><br>' +
      '合计分只是把上述几条相加，权重是人为定的，不等于「能不能成」。<br>' +
      '<span style="color:var(--ink-3)">参考用，不构成决策依据</span></p>';
  }

  function buildInsight(r) {
    if (!window.Diting.explain || !window.Diting.insight) return;
    var ex = window.Diting.explain;
    var pos = r.cmp.signals.filter(function (s) { return s.v > 0; });
    var neg = r.cmp.signals.filter(function (s) { return s.v < 0; });
    var items = [];

    items.push(ex.summary({
      headline: '两人' + r.label + '（综合 ' + (r.cmp.score > 0 ? '+' : '') + r.cmp.score + ' 分）。',
      points: [
        { text: '甲方日主 ' + r.fa.dayMaster.gan + r.fa.dayMaster.wx + '，乙方日主 ' + r.fb.dayMaster.gan + r.fb.dayMaster.wx + '。' },
        { text: pos.length ? '加分项：' + pos.map(function (s) { return s.t; }).join('；') + '。' : '没有明显的加分项。' },
        { text: neg.length ? '减分项：' + neg.map(function (s) { return s.t; }).join('；') + '。' : '没有明显的冲克。' }
      ],
      advice: r.level === 'good'
        ? '这套配法看下来是顺的。但合婚只是参考，能不能过下去，看的是两个人怎么处理矛盾。'
        : r.level === 'bad'
        ? '有几处冲克。冲不等于不能在一起，只是提醒你们在某些方面天然容易撞——知道了反而好办。'
        : '不好不坏。这种情况占多数，说明你们的关系质量主要取决于相处，而不是八字。',
      confidence: 'common'
    }));

    /* ===== 1.5 相处模式：谁主导、谁让步、怎么吵起来 ===== */
    var wa = r.fa.dayMaster.wx, wb = r.fb.dayMaster.wx;
    var SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
    var KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

    var mode = '', modeWhy = '', modeTodo = '';
    if (wa === wb) {
      mode = '同类相处';
      modeWhy = '两人日主同属' + wa + '。同类之间最大的优点是「懂」——不用解释就能明白对方的路数；' +
        '最大的风险也是「懂」——因为太像，所以谁也不觉得该退一步。';
      modeTodo = '· 同类的矛盾往往不是观点不同，是「都在等对方先说」。\n' +
        '· 建议指定一个「破冰规则」：吵起来后 24 小时内，轮流做那个先开口的人。\n' +
        '· 同类的优点是默契，别把它浪费在冷战上。';
    } else if (SHENG[wa] === wb) {
      mode = '你生我受';
      modeWhy = '甲方（' + wa + '）生乙方（' + wb + '）。甲是主动付出的一方，乙是承接的一方。' +
        '这种结构里，甲容易越付出越累，乙容易越接受越理所应当。';
      modeTodo = '· 甲要注意：付出不是筹码，别攒着「我为你做了多少」到最后一次算总账。\n' +
        '· 乙要注意：承接也要回应，一句「我知道你辛苦了」比什么都管用。\n' +
        '· 长期看，甲需要被看见，乙需要主动一点。';
    } else if (SHENG[wb] === wa) {
      mode = '我受你生';
      modeWhy = '乙方（' + wb + '）生甲方（' + wa + '）。乙是付出的一方，甲是承接的一方。' +
        '模式和上一条反过来——付出方是乙方。';
      modeTodo = '· 乙要注意：别把付出当成身份，人不能只靠「对别人好」来确认自己的价值。\n' +
        '· 甲要注意：承接要有回应，长期单向接收会消耗对方。\n' +
        '· 建议：把「谁照顾谁」这件事说出来，别让它成为默认。';
    } else if (KE[wa] === wb) {
      mode = '我克你受';
      modeWhy = '甲方（' + wa + '）克乙方（' + wb + '）。' +
        '这种结构里甲天然占主导，乙容易感到被推动或压着。' +
        '但注意：克不等于「伤害」，也可以是「管束、带领、负责」。';
      modeTodo = '· 甲要注意：你的「为你好」在乙听来可能是压力。多问一句「你想怎么做」比直接安排有效。\n' +
        '· 乙要注意：被推着走久了会积累怨气，要在小事上表达出来，别憋到大事上爆发。\n' +
        '· 这个组合能成，前提是甲学会放手，乙学会发声。';
    } else if (KE[wb] === wa) {
      mode = '你克我受';
      modeWhy = '乙方（' + wb + '）克甲方（' + wa + '）。乙方占主导，甲方容易被推动。';
      modeTodo = '· 乙要注意：主导不等于控制。你习惯了安排，但甲需要的是空间。\n' +
        '· 甲要注意：不舒服要早说，别用沉默代替沟通。\n' +
        '· 建议：把分工明确下来，谁负责什么，减少「谁说了算」的拉扯。';
    } else {
      mode = '互不相干';
      modeWhy = '两人日主五行既不同类，也不直接生克。这种组合的关系质量几乎完全取决于相处本身，' +
        '八字给不出倾向——既没有天生的黏合，也没有天生的摩擦。';
      modeTodo = '· 这类组合最自由，也最需要主动经营。\n' +
        '· 因为八字不「管」你们，所以你们怎么相处，关系就长什么样。\n' +
        '· 这是好事：没有被命定的剧本，全凭自己写。';
    }

    items.push(ex.item({
      title: '相处模式：谁主导、谁让步',
      subtitle: mode + ' · ' + wa + ' / ' + wb,
      level: 'flat',
      brief: modeWhy,
      why: '日主五行的关系决定了关系的「力学结构」：\n' +
        '· 同类（' + wa + '/' + wb + '）：平等但容易僵持\n' +
        '· 相生：一方付出，一方承接\n' +
        '· 相克：一方主导，一方被推动\n\n' +
        '这不是说谁好谁坏，而是说「你们的结构里，力量自然往哪个方向流」。' +
        '知道了结构的倾斜，才能有意识地去平衡。',
      todo: modeTodo,
      caution: '相处模式描述的是「倾向」，不是「宿命」。' +
        '同一种结构下，有人过得很顺，有人天天吵——差别在于有没有意识到这个结构。' +
        '看不见结构的人被结构推着走，看见了的人可以逆着调。',
      more: '合婚最没用的问法是「我们配不配」。该问的是「我们的结构里，谁容易累、谁容易憋着」。' +
        '前者要一个答案，后者能让人真的做点什么。',
      source: '子平法 · 日主五行生克',
      ruleId: 'HEHUN-MODE',
      confidence: 'common'
    }));

    /* ===== 1.6 冲克怎么办 ===== */
    var chongSig = r.cmp.signals.filter(function (s) { return s.v < 0 && s.t.indexOf('冲') >= 0; });
    if (chongSig.length) {
      items.push(ex.item({
        title: '冲克的具体应对',
        subtitle: chongSig.length + ' 处相冲',
        level: 'flat',
        brief: '你们有四柱上的相冲：' + chongSig.map(function (s) { return s.t; }).join('；') + '。',
        why: '地支六冲的含义不是「注定不合」，而是「这两个部分天然对立」。\n' +
          '· 子午冲：想法与行动的节奏冲突\n' +
          '· 丑未冲：家庭的务实面与情感面拉扯\n' +
          '· 寅申冲：扩张与收敛的张力\n' +
          '· 卯酉冲：表达方式与规则意识的碰撞\n' +
          '· 辰戌冲：稳定性与变动性的矛盾\n' +
          '· 巳亥冲：理性与直觉的对立\n\n' +
          '冲的本质是「两股力量互相顶」，所以化解的关键不是消除冲，是给这两股力量各自的空间。',
        todo: '具体做法：\n' +
          '· 不要试图说服对方「你的方式是错的」——冲的结构里，双方都觉得自己有理。\n' +
          '· 找出你们在哪些事上天然对立（比如一个人要立刻决定，一个要想想再说），' +
          '在这些事上定规则，而不是每次临场吵。\n' +
          '· 给彼此独立空间。冲的关系最怕「黏太紧」，一黏就没有缓冲带。\n' +
          '· 有冲不代表不能长久——很多几十年的夫妻都有冲，他们只是学会了「绕开那个话题」。',
        caution: '「六冲婚必离」是最常见的误导。六冲只是说明「有张力」，' +
          '而张力既可能是破坏力，也可能是让关系有生命力的东西。' +
          '真正决定关系的是沟通方式，不是地支。',
        more: '很多人看到冲就慌了。其实你去看身边那些过得好的老夫妻，' +
          '八字合得完美的极少，能吵能和的居多。',
        source: '子平法 · 地支六冲',
        ruleId: 'HEHUN-CHONG',
        confidence: 'dispute'
      }));
    }

    /* ===== 每项对比的分场景解读 ===== */
    var HITEM = (window.Diting.hehunLore || {}).ITEM || {};
    var HSCORE = (window.Diting.hehunLore || {}).SCORE || {};
    /* 信号是自然语言（"对方的木生你火"），按关键词归到分类 */
    function classifySig(t) {
      if (t.indexOf('补上') >= 0 || t.indexOf('缺的') >= 0) return '五行互补';
      if (t.indexOf('冲') >= 0) return '地支六冲';
      if (t.indexOf('六合') >= 0 || (t.indexOf('合') >= 0 && t.indexOf('冲') < 0)) return '地支六合';
      if (t.indexOf('生') >= 0 || t.indexOf('克') >= 0) return '日主五行';
      return null;
    }
    var named = [];
    var usedKeys = {};
    r.cmp.signals.forEach(function (s) {
      var k = classifySig(s.t);
      if (k && HITEM[k] && !usedKeys[k]) {
        usedKeys[k] = 1;
        named.push({ sig: s, lore: HITEM[k], key: k });
      }
    });
    if (named.length) {
      items.push(ex.item({
        title: '这几项具体意味着什么',
        subtitle: named.length + ' 项有话说',
        level: 'flat',
        brief: '合婚的分不是「命好命坏」，是「哪一方面容易对上、哪一方面容易撞」。',
        why: named.map(function (n) {
          return '【' + n.key + '】' + n.lore.what +
            '\n· ' + (n.sig.v > 0 ? n.lore.good : n.lore.bad) +
            '\n· 影响的是：' + n.lore.real;
        }).join('\n\n'),
        todo: named.map(function (n) {
          return '【' + n.key + '】' + n.lore.action;
        }).join('\n\n'),
        caution: '每一项都只是某个侧面。合婚算不出「愿不愿意为对方改」这件事。',
        more: '把分数当成判决。分低不代表不能结婚，只看你们肯不肯在冲的地方各让一步。',
        source: '八字合婚 · 五项比对',
        ruleId: 'HH-ITEM-SCENE',
        confidence: 'common'
      }));
    }

    var hs = r.cmp.score >= 5 ? HSCORE.high : r.cmp.score >= 2 ? HSCORE.mid : r.cmp.score >= -1 ? HSCORE.low : HSCORE.neg;
    if (hs) {
      items.push(ex.item({
        title: '这个分数怎么理解',
        subtitle: '综合 ' + (r.cmp.score > 0 ? '+' : '') + r.cmp.score + ' 分',
        level: r.level === 'good' ? 'good' : (r.level === 'bad' ? 'bad' : 'flat'),
        brief: hs.title + '——' + hs.mean,
        why: '分数区间：' + hs.range + '。\n这个分段代表的是「传统命理上的匹配度」，不是「感情质量的预测」。',
        todo: hs.caution,
        caution: '合婚是参考，不是判决。',
        more: '把「很合」当成不用经营的理由。',
        source: '八字合婚 · 总分',
        ruleId: 'HH-SCORE',
        confidence: 'common'
      }));
    }

    items.push(ex.item({
      title: '怎么算的',
      subtitle: '五项比对',
      level: 'flat',
      brief: '看五个方面：日主五行、日干五合、日支合冲、生肖关系、五行互补。',
      why:
        '1. 日主五行：两人的日主是相生还是相克\n' +
        '2. 天干五合：甲己合土、乙庚合金、丙辛合水、丁壬合木、戊癸合火\n' +
        '3. 地支六合：子丑、寅亥、卯戌、辰酉、巳申、午未\n' +
        '4. 地支六冲：子午、丑未、寅申、卯酉、辰戌、巳亥\n' +
        '5. 五行互补：一方缺的，另一方是否有',
      todo: '加分最多的是「日干五合」和「日支六合」，各 +2；减分最多的是「日支六冲」，-2。',
      caution: '本模块只比对这五项，没算双方的用神喜忌、大运走势、家庭关系。传统合婚还有「年柱纳音」「属相宜忌」等说法，各派差异很大，未纳入。',
      more: '把分数当判决书。这个分数只衡量八字层面的「顺不顺手」，跟你们是否合适、能不能长久，是两回事。',
      source: '干支合冲 · 通行配法',
      ruleId: 'HH-COMPARE',
      confidence: 'common'
    }));

    items.push(ex.item({
      title: '冲不一定坏',
      subtitle: '关于六冲',
      level: 'flat',
      brief: '看到「日支六冲」别慌。冲是「容易撞」，不是「注定散」。',
      why: '冲代表两股气方向相反，相处时更容易起摩擦、意见相左。但反过来，这种人往往也更能互相刺激、不容易腻。',
      todo: '有冲的两个人，吵架频率可能高一些。知道这一点，就能提前约定「吵架不过夜」这类规则。',
      caution: '把「无冲」当成好。很多无冲的夫妻照样过不下去，冲只是众多因素之一。',
      more: '以为八字的冲合能决定婚姻成败。决定权在两个人手里。',
      source: '地支六冲释义',
      ruleId: 'HH-CHONG',
      confidence: 'guess'
    }));

    items.push(ex.item({
      title: '冲的地方怎么处',
      subtitle: '相性不是判决',
      level: 'flat',
      brief: neg.length
        ? '这几处会撞：' + neg.map(function (s) { return s.t; }).join('；') + '。知道了反而好办。'
        : '这套比法里没有明显的冲克。',
      why: '八字合冲说的是「两个人的默认反应模式会不会撞车」。\n' +
        '· 冲：遇到同一件事，一个想进一个想退\n' +
        '· 合：节奏天然接近，不用商量就同步\n' +
        '冲不等于不能在一起，只是需要更明确的约定。',
      todo: neg.length
        ? '对有冲的夫妻/伴侣，实际管用的做法：\n' +
          '1. 事先定规则，别临场争——比如"超过多少钱必须一起商量"\n' +
          '2. 吵架不过夜，但可以各自冷静两小时\n' +
          '3. 分清"这件事谁做主"，别每件事都要共识'
        : '没冲的话，问题往往出在"太像"——都退让、都不说。这种要主动表达。',
      caution: '八字合冲只管"性格与节奏"，不管人品、三观、经济能力。后者才是婚姻的主体。',
      more: '以为有冲就不能结婚。现实里冲得厉害但过得好的夫妻多得是，关键在有没有约定。',
      source: '合婚实务通例',
      ruleId: 'HH-FIX',
      confidence: 'guess'
    }));

    items.push(ex.item({
      title: '五行互补怎么用',
      subtitle: '缺什么、谁给',
      level: 'flat',
      brief: '一个人的缺口，往往是另一个人的长项——这是合婚里最实在的一条。',
      why: '五行互补不是说"你缺的对方有就行"，而是：\n' +
        '· 你缺的那一行，对方旺 → 他在那方面能带你\n' +
        '· 你旺的那一行，对方缺 → 你在他弱的领域有话语权\n' +
        '互相补位，比两个都强或都弱更稳。',
      todo: '看你们各自的五行分布：\n' +
        '· 甲方：' + Object.keys(r.fa.wxCount).map(function (k) {
          return k + r.fa.wxCount[k];
        }).join(' ') + '\n' +
        '· 乙方：' + Object.keys(r.fb.wxCount).map(function (k) {
          return k + r.fb.wxCount[k];
        }).join(' ') + '\n' +
        '对照一下，谁在哪块更强，那件事上就听谁的——这不是谁高谁低，是分工。',
      caution: '五行统计是按天干地支本气粗算的，藏干的中气余气没算。所以只能看大概倾向。',
      more: '把五行互补当"天生一对"。它只说明你们在某些能力上能互相托底，感情仍要经营。',
      source: '五行互补通例',
      ruleId: 'HH-WUXING',
      confidence: 'common'
    }));

    window.Diting.insight.set(items);
  }

  T.register({
    id: 'hehun',
    name: '合婚',
    icon: '⚭',
    subtitle: '两人八字相性',
    order: 17,
    create: create
  });

  window.Diting.hehun = { analyze: analyze, compare: compare };
})();
