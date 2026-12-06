/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 模块 · 命宅匹配
 * ============================================================
 * 把「人」和「房」接起来：日主五行 × 宅卦五行。
 *
 * 说明：正统八宅另有一套「命卦」法（东四命/西四命），需要出生年与性别的
 * 命卦推算。本模块走的是五行相性，算法可自证，但不等同于命卦法。
 * 两者结论可能不同，见解读里的对照说明。
 * ============================================================
 */
(function () {
  'use strict';

  var E = window.LuopanEngine;
  var C = window.Diting.calendar;
  var T = window.Diting.registry;
  if (!E || !C) return;

  var GUA_WX = { '坎': '水', '离': '火', '震': '木', '巽': '木', '艮': '土', '坤': '土', '乾': '金', '兑': '金' };
  var WX_DESC = {
    '木': '生长、计划、仁厚', '火': '热情、表达、行动',
    '土': '稳定、承载、信用', '金': '果断、规则、分寸', '水': '流动、智慧、财路'
  };
  var SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  /* 日主与宅卦的五行关系 */
  function relOf(dayWx, houseWx) {
    if (dayWx === houseWx) {
      return { key: 'same', label: '比和', score: 1,
        brief: '你和这处房子同属' + dayWx + '，气味相投，住着不别扭。',
        detail: '同气相求，彼此不耗。好处是安稳，坏处是遇到同类问题时没人拉你一把。' };
    }
    if (SHENG[houseWx] === dayWx) {
      return { key: 'houseSheng', label: '宅生我', score: 2,
        brief: '房子属' + houseWx + '，生你的' + dayWx + '——它在养你。',
        detail: '宅生人是五行关系里最好的一种。住进去容易得力：精神、身体、事情都顺一些。' };
    }
    if (SHENG[dayWx] === houseWx) {
      return { key: 'meSheng', label: '我生宅', score: 0,
        brief: '你属' + dayWx + '，去生房子的' + houseWx + '——你在养它。',
        detail: '人会有点累：精力往外流。不是凶，但久住容易觉得这里"耗人"。' };
    }
    if (KE[dayWx] === houseWx) {
      return { key: 'meKe', label: '我克宅', score: -1,
        brief: '你的' + dayWx + '克房子的' + houseWx + '，你压得住它，但也费劲。',
        detail: '住着不至于出事，但要一直"用力"。时间长了容易烦躁。' };
    }
    if (KE[houseWx] === dayWx) {
      return { key: 'houseKe', label: '宅克我', score: -2,
        brief: '房子的' + houseWx + '克你的' + dayWx + '——它在压你。',
        detail: '五行关系里最不利的一种。住久了容易觉得不顺、身体疲、事情卡。' };
    }
    return { key: 'none', label: '—', score: 0, brief: '', detail: '' };
  }

  var st = { date: '1990-06-15', time: '12:00', sit: 0 };
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('match', null);
    if (!s) return;
    if (s.date) st.date = s.date;
    if (s.time) st.time = s.time;
    if (typeof s.sit === 'number') st.sit = s.sit;
  })();

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function readInput() {
    var dp = st.date.split('-'), tp = st.time.split(':');
    var local = new Date(parseInt(dp[0], 10), parseInt(dp[1], 10) - 1, parseInt(dp[2], 10),
      parseInt(tp[0] || '0', 10), parseInt(tp[1] || '0', 10));
    /* 与八字一致：按设备时区读取，排盘前换算到北京时间 */
    var bj = new Date(local.getTime() + (local.getTimezoneOffset() + 480) * 60000);
    return {
      year: bj.getFullYear(), month: bj.getMonth() + 1, day: bj.getDate(),
      hour: bj.getHours(), minute: bj.getMinutes()
    };
  }

  function analyze() {
    var inp = readInput();
    var fp;
    try { fp = C.fourPillars(inp); } catch (e) { return { ok: false, message: e.message }; }

    var sitGua = E.guaFromDeg(st.sit);
    var houseWx = GUA_WX[sitGua.key];
    var dayWx = fp.dayMaster.wx;
    var rel = relOf(dayWx, houseWx);

    // 命主缺什么
    var missing = Object.keys(fp.wxCount).filter(function (k) { return fp.wxCount[k] === 0; });
    var fillsLack = missing.indexOf(houseWx) >= 0;

    var score = rel.score + (fillsLack ? 1 : 0);

    return {
      ok: true,
      input: inp,
      fp: fp,
      sit: { degree: Math.round(E.normalize(st.sit) * 10) / 10, shan: E.shanFromDeg(st.sit).shan, gua: sitGua.key, dir: sitGua.dir },
      houseWx: houseWx,
      dayWx: dayWx,
      dayGan: fp.dayMaster.gan,
      rel: rel,
      missing: missing,
      fillsLack: fillsLack,
      score: score
    };
  }

  /* ---------- 界面 ---------- */
  function create(el) {
    el.innerHTML =
      '<div class="mod">' +
        '<div class="block">' +
          '<p class="block-title">你的出生时间</p>' +
          '<div class="bazi-inputs">' +
            '<label><span>日期</span><input type="date" class="mt-date" value="' + st.date + '"></label>' +
            '<label><span>时间</span><input type="time" class="mt-time" value="' + st.time + '"></label>' +
          '</div>' +
        '</div>' +

        '<div class="block">' +
          '<p class="block-title">坐山（坐向）</p>' +
          '<div class="reading">' +
            '<div class="deg"><span class="deg-val">' + st.sit + '</span><span>°</span></div>' +
            '<div class="loc mt-loc"></div>' +
          '</div>' +
          '<p class="hint" style="margin:0 0 8px">这里填坐山；手机检测按朝向自动倒推。</p>' +
          '<input type="range" class="sit-range" min="0" max="359.5" step="0.5" value="' + st.sit + '">' +
          '<div class="presets mt-presets"></div>' +
          '<button class="btn mt-compass" style="margin-top:12px;width:100%">📱 检测朝向（单次）</button>' +
        '</div>' +

        '<div class="card card--hero"><div class="mt-result"></div></div>' +

        '<details class="card"><summary>规则依据</summary><div class="body mt-cite"></div></details>' +
      '</div>';

    var PRESETS = [
      { k: '乾', d: '西北', c: 315 }, { k: '坎', d: '北', c: 0 },
      { k: '艮', d: '东北', c: 45 }, { k: '震', d: '东', c: 90 },
      { k: '巽', d: '东南', c: 135 }, { k: '离', d: '南', c: 180 },
      { k: '坤', d: '西南', c: 225 }, { k: '兑', d: '西', c: 270 }
    ];

    /* 单次检测朝向：按一下取一次指南针读数，取完自动停 */
    var mtCompass = el.querySelector('.mt-compass');
    if (mtCompass && window.Diting.compass) {
      mtCompass.addEventListener('click', function () {
        var done = false;
        mtCompass.disabled = true;
        mtCompass.textContent = '📱 检测中…';
        var cb = function (heading) {
          if (done) return;
          done = true;
          // 手机读数 = 房屋正面朝向（向），坐山 = 向 + 180
          st.sit = Math.round(((heading + 180) % 360) * 10) / 10;
          var sl = el.querySelector('.sit-range');
          if (sl) {
            sl.value = st.sit;
            if (window.Diting.syncRangeFill) window.Diting.syncRangeFill(sl);
          }
          window.Diting.compass.stop(cb);
          mtCompass.disabled = false;
          mtCompass.textContent = '📱 检测朝向（单次）';
          refresh(el);
        };
        window.Diting.compass.start(cb, function (reason) {
          mtCompass.disabled = false;
          mtCompass.textContent = '📱 ' + reason + '，请手动拖动';
          setTimeout(function () { mtCompass.textContent = '📱 检测朝向（单次）'; }, 2600);
        });
        // 3 秒还没读到就放弃
        setTimeout(function () {
          if (done) return;
          done = true;
          window.Diting.compass.stop(cb);
          mtCompass.disabled = false;
          mtCompass.textContent = '📱 检测朝向（单次）';
        }, 3000);
      });
    }
    el.querySelector('.mt-presets').innerHTML = PRESETS.map(function (p) {
      return '<button data-deg="' + p.c + '"><b>' + p.k + '</b><i>' + p.d + '</i></button>';
    }).join('');

    el.querySelector('.mt-date').addEventListener('change', function () { st.date = this.value; refresh(el); });
    el.querySelector('.mt-time').addEventListener('change', function () { st.time = this.value; refresh(el); });
    el.querySelector('.sit-range').addEventListener('input', function () { st.sit = parseFloat(this.value); refresh(el); });
    el.querySelector('.mt-presets').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      st.sit = parseFloat(b.getAttribute('data-deg'));
      el.querySelector('.sit-range').value = st.sit;
    if (window.Diting.syncRangeFill) window.Diting.syncRangeFill(el.querySelector('.sit-range, [type=range]'));
      refresh(el);
    });

    refresh(el);
  }

  function refresh(el) {
    var r = analyze();
    if (!r.ok) return;

    var dEl = el.querySelector('.deg-val');
    if (window.Diting.util && window.Diting.util.setNum) window.Diting.util.setNum(dEl, r.sit.degree);
    else dEl.textContent = r.sit.degree;

    el.querySelector('.mt-loc').innerHTML =
      '坐 <b>' + r.sit.shan + '山</b><span class="gua">' + r.sit.gua + '</span>（' + r.sit.dir + '）';

    var lvlCls = r.rel.score >= 2 ? 'good' : (r.rel.score <= -1 ? 'bad' : 'flat');
    var lvlTxt = r.rel.score >= 2 ? '相合' : (r.rel.score <= -1 ? '相冲' : '平平');

    el.querySelector('.mt-result').innerHTML =
      '<div class="mh-hero" style="padding-bottom:16px">' +
        '<div class="mh-name" style="font-size:30px">' + r.rel.label + '</div>' +
        '<div class="mh-sub">日主 ' + r.dayGan + '（' + r.dayWx + '） · 宅卦 ' + r.sit.gua + '（' + r.houseWx + '）</div>' +
      '</div>' +
      '<div class="kv"><span>日主五行</span><b>' + r.dayWx + '——' + WX_DESC[r.dayWx] + '</b></div>' +
      '<div class="kv"><span>宅卦五行</span><b>' + r.houseWx + '——' + WX_DESC[r.houseWx] + '</b></div>' +
      '<div class="kv"><span>关系</span><b><span class="tag ' + lvlCls + '">' + lvlTxt + '</span> ' + r.rel.label + '</b></div>' +
      '<div class="kv"><span>五行互补</span><b>' +
        (r.fillsLack ? '<span class="tag good">补缺</span> 房子正好补上你缺的' + r.houseWx
          : (r.missing.length ? '你缺' + r.missing.join('、') + '，此宅不补' : '五行俱全，不存在补缺问题')) +
      '</b></div>' +
      '<p class="hint" style="margin-top:14px">' + r.rel.brief + '</p>';

    fillMatchCite(el);
    buildInsight(r);

    if (window.Diting.store) window.Diting.store.set('match', st);
  }

  /* 规则依据：说明本模块到底按什么推的，避免"空白块" */
  function fillMatchCite(el) {
    var c = el.querySelector('.mt-cite');
    if (!c || c.dataset.filled) return;
    c.dataset.filled = '1';
    c.innerHTML =
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">WUXING</b><br>' +
      '五行相性：以出生日天干（日主）的五行为一方，宅卦五行为另一方，按生克定关系 ——' +
      '比和/相生为「相合」，相克为「相冲」，其余为「平平」。<br>' +
      '<span style="color:var(--ink-3)">出处：五行生克，传统命理基础（《渊海子平》一系）</span></p>' +
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">BUQUE</b><br>' +
      '补缺：先数八字里五行各占几个，缺的那一行若正好是本宅五行，记为「补缺」加分。<br>' +
      '<span style="color:var(--ink-3)">做法：只数原局，不掺大运流年</span></p>' +
      '<p style="margin:0"><b style="color:var(--gold)">SCOPE</b><br>' +
      '注意：本模块走的是五行相性，不是八宅「命卦」法。命卦要按出生年与性别推东四命/西四命，' +
      '两者结论可能不同，别混着看。<br>' +
      '<span style="color:var(--ink-3)">参考用，不构成决策依据</span></p>';
  }

  function buildInsight(r) {
    if (!window.Diting.explain || !window.Diting.insight) return;
    var ex = window.Diting.explain;
    var items = [];

    items.push(ex.summary({
      headline: '你是' + r.dayGan + r.dayWx + '，这处房子属' + r.houseWx + '——' + r.rel.label + '。',
      points: [
        { text: r.rel.brief },
        { text: r.fillsLack
          ? '而且你八字缺' + r.houseWx + '，这房子正好补上，算是加分项。'
          : (r.missing.length ? '但你八字缺' + r.missing.join('、') + '，这房子的' + r.houseWx + '补不上。' : '你五行俱全，不需要靠房子来补。') },
        { text: '综合看来，' + (r.score >= 2 ? '这处房子很适合你。' : r.score <= -1 ? '这处房子和你不太合，能选别的就选别的。' : '合不合都不算极端，更多看其他条件。') }
      ],
      advice: r.score >= 2
        ? '遇到合适的可以下手。'
        : r.score <= -1
        ? '真要住，就在布局上做调整——把常待的位置往你觉得舒服的方位放，别硬扛。'
        : '不用纠结这一项，房子本身的格局（八宅）比命宅相性更值得看。',
      confidence: 'common'
    }));

    /* ===== 1.5 逐房间适配：同一个房子，不同房间感受不同 ===== */
    var ROOM = {
      '卧室': { key: '卧', weight: '最重——人一生三分之一时间在这里，这处不合最难忍' },
      '客厅': { key: '客', weight: '次重——待客与家人共处的主场，影响情绪与关系' },
      '书房/工位': { key: '书', weight: '重——工作学习的地方，影响专注与产出' },
      '厨房': { key: '厨', weight: '中——火气最重的地方，影响饮食与健康' },
      '卫生间': { key: '卫', weight: '轻——短暂停留，影响最小' }
    };

    var roomAdvice = [];
    var sameWx = r.dayWx === r.houseWx;
    var houseShengMe = ({ '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' })[r.houseWx] === r.dayWx;
    var meShengHouse = ({ '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' })[r.dayWx] === r.houseWx;
    var houseKeMe = ({ '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' })[r.houseWx] === r.dayWx;
    var meKeHouse = ({ '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' })[r.dayWx] === r.houseWx;

    if (sameWx) {
      roomAdvice.push({ room: '卧室', text: '同类相扶，这处睡得稳。但要注意「太熟」——住久了容易懒、缺乏刺激，适当换个环境透气。' });
      roomAdvice.push({ room: '客厅', text: '家人聚在这里舒服，气氛容易融洽。但同样的脾气容易一起犯——需要一个能打破惯性的人。' });
      roomAdvice.push({ room: '书房/工位', text: '专注度够，但容易钻牛角尖。建议每隔一段时间换个位置或换个环境。' });
    } else if (houseShengMe) {
      roomAdvice.push({ room: '卧室', text: '房子生你，是补能量的地方。睡这儿容易恢复得快、睡得沉。' });
      roomAdvice.push({ room: '客厅', text: '待着会变松，是好的。但要留意「太舒服不想动」——松弛久了会钝。' });
      roomAdvice.push({ room: '书房/工位', text: '这里能给你支持感，适合做需要持续投入的事，不适合做需要锐气的突破。' });
    } else if (meShengHouse) {
      roomAdvice.push({ room: '卧室', text: '你生房子，是「往外给」的关系。睡这儿容易觉得累、睡不解乏——因为你一直在输出。' });
      roomAdvice.push({ room: '客厅', text: '你会不自觉地照顾这个空间，久了自己会空。建议添一些让你「被照顾」的东西。' });
      roomAdvice.push({ room: '书房/工位', text: '出力多、回报少的感觉会明显。做需要「熬」的活可以，做需要「灵感迸发」的不利。' });
    } else if (houseKeMe) {
      roomAdvice.push({ room: '卧室', text: '房子克你，睡这儿最容易出问题——失眠、多梦、醒得早。这是五个关系里最需要调整的一处。' });
      roomAdvice.push({ room: '客厅', text: '待久了会有压迫感，容易烦躁。建议把主位换到房子不克你的方位。' });
      roomAdvice.push({ room: '书房/工位', text: '这处做事阻力大，容易被打断或自我怀疑。能做短时任务，不宜做长期攻坚。' });
    } else if (meKeHouse) {
      roomAdvice.push({ room: '卧室', text: '你克房子，你在这里是「主导」的一方。睡得踏实，但可能偏强势、不易放松。' });
      roomAdvice.push({ room: '客厅', text: '你在家里话语权重，气氛由你定。要注意别让家人觉得「都得听你的」。' });
      roomAdvice.push({ room: '书房/工位', text: '这处你掌控感强，适合做决策类的事，不适合做需要「被启发」的事。' });
    }

    items.push(ex.item({
      title: '逐房间看：哪个房间最该调整',
      subtitle: '卧室 > 客厅 > 书房 > 厨房 > 卫生间',
      level: 'flat',
      brief: '同一个房子，不同房间对你的影响差别很大——按「你在那待多久」排权重。' +
        '卧室最重（占人生三分之一），卫生间最轻（短暂停留）。',
      why: '为什么按房间分：\n' +
        '命宅相性算的是「你与这个房子的五行关系」，但人不是均匀分布在房子里的。\n' +
        '你 8 小时在卧室、8 小时在工位、几分钟在卫生间——' +
        '同一个不利的五行关系，落在卧室和落在卫生间，影响差十倍。\n\n' +
        '你与这处房子的关系是「' + r.rel.label + '」（日主' + r.dayWx + ' × 宅' + r.houseWx + '），逐房间说：\n' +
        roomAdvice.map(function (a) {
          return '【' + a.room + '】' + a.text;
        }).join('\n\n'),
      todo: '调整优先级：\n' +
        '1. 先看卧室——如果上面说卧室不利，这是最该动的一处（换房、调床向、加隔断）\n' +
        '2. 再看你待得最久的那个房间（工位或客厅）\n' +
        '3. 厨房和卫生间可以最后管——它们的影响小，且改造代价大\n\n' +
        '如果整体关系不利（' + (r.rel.score <= -1 ? '是的' : '不是，还算可以') + '），' +
        '最经济的做法不是改造房子，是「把最常待的那一处挪到有利方位」——' +
        '这就是命宅和八宅要配合看的原因。',
      caution: '命宅只算五行相性，不算朝向、通风、采光、楼层、邻居。' +
        '现实里后几项的影响远大于五行——一套五行合但暗、潮、吵的房子，不如五行不合但明亮通透的。',
      more: '很多人买房只看「合不合我的命」。其实先看采光、通风、噪音、通勤，' +
        '这些是每天都能感知的；五行合不合，是性格和能量的层面，排在后面。',
      source: '五行生克 · 命宅分房间',
      ruleId: 'MT-ROOM',
      confidence: 'common'
    }));

    /* ===== 分场景：这套房子的关系意味着什么 ===== */
    var MREL = ((window.Diting.matchLore || {}).RELATION || {})[r.rel.label];
    if (MREL) {
      items.push(ex.item({
        title: MREL.title + ' —— 具体意味着什么',
        subtitle: '日主' + r.dayWx + ' × 宅卦' + r.houseWx,
        level: MREL.level,
        brief: MREL.brief,
        why: '【本质】' + MREL.mean +
          '\n\n【现实里怎么体现】' + MREL.how,
        todo: '【怎么处理】\n' + MREL.fix,
        caution: MREL.caution,
        more: '听到「凶」就以为不能住。命宅只算五行相性这一层，房子的实际格局（朝向、通风、采光、八宅）影响更大。',
        source: '五行生克 · 命宅相性',
        ruleId: 'MT-RELATION-SCENE',
        confidence: 'common'
      }));
    }

    items.push(ex.item({
      title: '五行关系：' + r.rel.label,
      subtitle: '日主' + r.dayWx + ' × 宅卦' + r.houseWx,
      level: r.rel.score >= 2 ? 'good' : (r.rel.score <= -1 ? 'bad' : 'flat'),
      brief: r.rel.detail,
      why: '五行相生：木→火→土→金→水→木；相克：木→土→水→火→金→木。\n' +
        '你的日主是' + r.dayWx + '，宅卦是' + r.houseWx + '，两者比对得出「' + r.rel.label + '」。\n' +
        '五种关系从好到差：宅生我 > 比和 > 我生宅 > 我克宅 > 宅克我。',
      todo: r.rel.key === 'houseSheng'
        ? '这种关系最省力，不用额外做什么，正常住就好。'
        : r.rel.key === 'houseKe'
        ? '入住后如果觉得总不顺，优先考虑换房，而不是琢磨怎么化解。'
        : '关系不算极端，重点放在房子本身的格局上。',
      caution: '本模块只看日主与宅卦的五行，没有算你的喜用神。真正论命宅，喜用神才是关键——而喜用神需要判断格局与旺衰。',
      more: '把「宅生我」当成吉、把「宅克我」当成凶。五行关系只是一层，房子本身的风水格局、采光、位置往往更重要。',
      source: '五行生克 · 通行配法',
      ruleId: 'MATCH-WUXING',
      confidence: 'common'
    }));

    items.push(ex.item({
      title: '和八宅「命卦」不是一回事',
      subtitle: '两套方法的区别',
      level: 'flat',
      brief: '正统八宅看的是「命卦」——按出生年份和性别推算出坎/离/震/巽/乾/坤/艮/兑，再分东四命、西四命，与宅卦配。',
      why: '东四命（坎离震巽）宜住东四宅，西四命（乾坤艮兑）宜住西四宅，混住为凶。\n' +
        '那是另一套算法，需要出生年份与性别，本模块没有采用——因为命卦推算的细节各书有出入，我不确定。\n' +
        '本模块用的是五行相性，算法可自证，但结论可能和命卦法不同。',
      todo: '如果两套方法都想知道，可以先用本模块看五行，再请懂命卦的人帮你算一次命卦对照。',
      caution: '别把这两套结论混用。它们基础不同，得出一致或不一致都正常。',
      more: '以为所有「命宅匹配」都是一回事。八宅命卦、五行相性、玄空命星，是三套东西。',
      source: '八宅命卦法 vs 五行相性',
      ruleId: 'MATCH-NOTE',
      confidence: 'guess'
    }));

    /* ===== 4. 不合怎么办 ===== */
    items.push(ex.item({
      title: r.rel.score <= -1 ? '不合的话，怎么补救' : '合的话，怎么用好',
      subtitle: r.rel.label + ' · ' + r.dayWx + ' × ' + r.houseWx,
      level: 'flat',
      brief: r.rel.score <= -1
        ? '五行上是' + r.rel.label + '。不用急着换房——先把影响降到最小。'
        : '五行上是' + r.rel.label + '，这层不用担心。',
      why: '命宅五行不合，不改房、不改人，只能改「你在哪儿待着」和「待多久」。\n' +
        '· 卧室：影响最大，因为一躺八小时\n' +
        '· 书桌/工位：次之，因为白天长时间使用\n' +
        '· 客厅、走廊：影响最小，可以不调\n' +
        '所以调整的优先级是：先调卧室，再调座位，其他随缘。',
      todo: r.rel.score <= -1
        ? '具体做三件事：\n' +
          '1. 把床挪到你觉得顺的那个方位——身体的直觉比方位表可信\n' +
          '2. 常待的位置（书桌、沙发）别放在你最难受的方向\n' +
          '3. 如果整间房都别扭，那就缩短使用时间，别把它当长期居所'
        : '这层没问题，把精力放在房子本身的格局上（八宅、采光、通风）。',
      caution: '五行补救的作用有限。房子采光差、通风差、位置偏，五行再合也住不舒服——那些是硬伤。',
      more: '以为摆个什么东西就能改。命宅不合是"你和这个空间的气性不投"，靠摆件改不了，只能靠"在哪儿待"。',
      source: '五行相性调整通例',
      ruleId: 'MATCH-FIX',
      confidence: 'guess'
    }));

    window.Diting.insight.set(items);
  }

  T.register({
    id: 'match',
    name: '命宅',
    icon: '⌂',
    subtitle: '你的人 × 这处房子',
    order: 16,
    create: create
  });

  window.Diting.match = { analyze: analyze, relOf: relOf };
})();
