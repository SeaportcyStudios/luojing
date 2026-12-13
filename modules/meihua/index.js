/*! © 2026 SeaportcyStudios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 SeaportcyStudios. All rights reserved.
 * 模块 · 梅花易数
 * ============================================================
 * 起卦：时间起卦 / 数字起卦
 * 分析：本卦、互卦、变卦、体用生克
 * 全部本地计算，不需要任何外部数据。
 * ============================================================
 */
(function () {
  'use strict';

  var T = window.Diting.registry;
  var L = window.Diting.lunar;

  /* 先天八卦数：乾1 兑2 离3 震4 巽5 坎6 艮7 坤8 */
  var BAGUA = [
    { num: 1, name: '乾', xian: '☰', wx: '金', bits: 7 },
    { num: 2, name: '兑', xian: '☱', wx: '金', bits: 6 },
    { num: 3, name: '离', xian: '☲', wx: '火', bits: 5 },
    { num: 4, name: '震', xian: '☳', wx: '木', bits: 4 },
    { num: 5, name: '巽', xian: '☴', wx: '木', bits: 3 },
    { num: 6, name: '坎', xian: '☵', wx: '水', bits: 2 },
    { num: 7, name: '艮', xian: '☶', wx: '土', bits: 1 },
    { num: 8, name: '坤', xian: '☷', wx: '土', bits: 0 }
  ];

  /* 64 卦名：GUA64[上卦名][下卦名] */
  var GUA64 = {
    '乾': { '乾': '乾为天', '兑': '天泽履', '离': '天火同人', '震': '天雷无妄', '巽': '天风姤', '坎': '天水讼', '艮': '天山遁', '坤': '天地否' },
    '兑': { '乾': '泽天夬', '兑': '兑为泽', '离': '泽火革', '震': '泽雷随', '巽': '泽风大过', '坎': '泽水困', '艮': '泽山咸', '坤': '泽地萃' },
    '离': { '乾': '火天大有', '兑': '火泽睽', '离': '离为火', '震': '火雷噬嗑', '巽': '火风鼎', '坎': '火水未济', '艮': '火山旅', '坤': '火地晋' },
    '震': { '乾': '雷天大壮', '兑': '雷泽归妹', '离': '雷火丰', '震': '震为雷', '巽': '雷风恒', '坎': '雷水解', '艮': '雷山小过', '坤': '雷地豫' },
    '巽': { '乾': '风天小畜', '兑': '风泽中孚', '离': '风火家人', '震': '风雷益', '巽': '巽为风', '坎': '风水涣', '艮': '风山渐', '坤': '风地观' },
    '坎': { '乾': '水天需', '兑': '水泽节', '离': '水火既济', '震': '水雷屯', '巽': '水风井', '坎': '坎为水', '艮': '水山蹇', '坤': '水地比' },
    '艮': { '乾': '山天大畜', '兑': '山泽损', '离': '山火贲', '震': '山雷颐', '巽': '山风蛊', '坎': '山水蒙', '艮': '艮为山', '坤': '山地剥' },
    '坤': { '乾': '地天泰', '兑': '地泽临', '离': '地火明夷', '震': '地雷复', '巽': '地风升', '坎': '地水师', '艮': '地山谦', '坤': '坤为地' }
  };

  var WX_SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var WX_KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  function guaByNum(n) {
    var i = ((n - 1) % 8 + 8) % 8;
    return BAGUA[i];
  }
  function guaByBits(b) {
    for (var i = 0; i < BAGUA.length; i++) if (BAGUA[i].bits === b) return BAGUA[i];
    return null;
  }
  /** 取三爻（下、中、上） */
  function yaoOf(bits) {
    return [(bits >> 2) & 1, (bits >> 1) & 1, bits & 1];
  }
  function bitsOf(yao) {
    return (yao[0] << 2) | (yao[1] << 1) | yao[2];
  }

  /* ---------- 起卦 ---------- */
  /** 时间起卦：年支序 + 农历月 + 农历日 + 时辰 */
  function fromTime(y, m, d, hour) {
    var lunar = L.solarToLunar(y, m, d);
    var yearZhi = (lunar.yearGanZhiIdx % 12) + 1;       // 子=1 … 亥=12
    var mon = lunar.month;
    var day = lunar.day;
    var hourZhi = Math.floor(((hour + 1) % 24) / 2) + 1; // 子=1

    var sum1 = yearZhi + mon + day;
    var sum2 = sum1 + hourZhi;

    var up = guaByNum(sum1 % 8 === 0 ? 8 : sum1 % 8);
    var down = guaByNum(sum2 % 8 === 0 ? 8 : sum2 % 8);
    var dong = sum2 % 6 === 0 ? 6 : sum2 % 6;

    return build({
      up: up, down: down, moving: dong,
      method: '时间起卦',
      seed: { yearZhi: yearZhi, month: mon, day: day, hourZhi: hourZhi, sum1: sum1, sum2: sum2 }
    });
  }

  /** 数字起卦 */
  function fromNumbers(n1, n2) {
    var up = guaByNum(n1 % 8 === 0 ? 8 : n1 % 8);
    var down = guaByNum(n2 % 8 === 0 ? 8 : n2 % 8);
    var dong = (n1 + n2) % 6 === 0 ? 6 : (n1 + n2) % 6;
    return build({
      up: up, down: down, moving: dong,
      method: '数字起卦',
      seed: { n1: n1, n2: n2 }
    });
  }

  /** 由上下卦 + 动爻构造完整盘面 */
  function build(o) {
    var upYao = yaoOf(o.up.bits);       // [下,中,上]（相对上卦）
    var downYao = yaoOf(o.down.bits);

    // 本卦六爻：从初爻到上爻
    var ben = [downYao[0], downYao[1], downYao[2], upYao[0], upYao[1], upYao[2]];

    // 变卦：动爻取反（动爻 1-6，1 为初爻）
    var bian = ben.slice();
    bian[o.moving - 1] = bian[o.moving - 1] ? 0 : 1;

    // 互卦：2-3-4 爻为下卦，3-4-5 爻为上卦
    var huDown = bitsOf([ben[1], ben[2], ben[3]]);
    var huUp = bitsOf([ben[2], ben[3], ben[4]]);

    // 变卦的上下卦
    var bianDown = bitsOf([bian[0], bian[1], bian[2]]);
    var bianUp = bitsOf([bian[3], bian[4], bian[5]]);

    var gDown = guaByBits(bitsOf([ben[0], ben[1], ben[2]]));
    var gUp = guaByBits(bitsOf([ben[3], ben[4], ben[5]]));
    var bDown = guaByBits(bianDown);
    var bUp = guaByBits(bianUp);

    // 体用：动爻在上卦则上卦为用、下卦为体，反之为上体下用
    var movingInUp = o.moving >= 4;
    var ti = movingInUp ? gDown : gUp;
    var yong = movingInUp ? gUp : gDown;

    var relation = analyzeRelation(ti.wx, yong.wx);

    return {
      ok: true,
      method: o.method,
      seed: o.seed,
      moving: o.moving,
      ben: {
        up: gUp.name, down: gDown.name,
        name: GUA64[gUp.name][gDown.name],
        yao: ben,
        text: yaoText(ben)
      },
      hu: {
        up: guaByBits(huUp).name,
        down: guaByBits(huDown).name,
        name: GUA64[guaByBits(huUp).name][guaByBits(huDown).name]
      },
      bian: {
        up: bUp.name, down: bDown.name,
        name: GUA64[bUp.name][bDown.name],
        yao: bian,
        text: yaoText(bian)
      },
      tiYong: {
        ti: { gua: ti.name, wx: ti.wx },
        yong: { gua: yong.name, wx: yong.wx },
        relation: relation.text,
        level: relation.level,
        detail: relation.detail
      },
      citations: [
        { id: 'QIGUA', text: '时间起卦：上卦=(年支+月+日)除8取余，下卦加时辰除8取余，动爻除6取余', source: '梅花易数通行起卦法' },
        { id: 'TIYONG', text: '动爻所在卦为「用」，另一卦为「体」，以五行生克判吉凶', source: '梅花易数体用诀' },
        { id: 'HU', text: '互卦取本卦二三四爻为下卦、三四五爻为上卦', source: '互卦通例' }
      ]
    };
  }

  function yaoText(yao) {
    return yao.map(function (v, i) {
      return (i + 1) + (v ? '阳' : '阴');
    }).join(' ');
  }

  function analyzeRelation(ti, yong) {
    if (ti === yong) {
      return { text: '体用比和', level: '吉', detail: '体用同属' + ti + '，气势相合，事情顺遂。' };
    }
    if (WX_SHENG[yong] === ti) {
      return { text: '用生体', level: '吉', detail: '用（' + yong + '）生体（' + ti + '），外来助力，多有获益。' };
    }
    if (WX_SHENG[ti] === yong) {
      return { text: '体生用', level: '平', detail: '体（' + ti + '）生用（' + yong + '），主方付出，耗气费力。' };
    }
    if (WX_KE[ti] === yong) {
      return { text: '体克用', level: '吉', detail: '体（' + ti + '）克用（' + yong + '），主方可控，但需用力。' };
    }
    if (WX_KE[yong] === ti) {
      return { text: '用克体', level: '凶', detail: '用（' + yong + '）克体（' + ti + '），外力压制，宜守不宜进。' };
    }
    return { text: '—', level: '平', detail: '' };
  }

  /* ---------- 界面 ---------- */
  var st = { mode: 'time', n1: 8, n2: 15, result: null };
  var mhSwitchTimer = 0;
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('meihua', null);
    if (!s) return;
    if (s.mode) st.mode = s.mode;
    if (typeof s.n1 === 'number') st.n1 = s.n1;
    if (typeof s.n2 === 'number') st.n2 = s.n2;
  })();

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function create(el) {
    el.innerHTML =
      '<div class="mod">' +
        '<div class="block">' +
          '<p class="block-title">起卦方式</p>' +
          '<div class="chips">' +
            '<button class="chip' + (st.mode === 'time' ? ' on' : '') + '" data-mode="time">时间起卦</button>' +
            '<button class="chip' + (st.mode === 'num' ? ' on' : '') + '" data-mode="num">数字起卦</button>' +
          '</div>' +
                    '<div class="mh-input"></div>' +
        '</div>' +
        '<div class="card card--hero mh-result"><div class="mh-body"></div></div>' +
        '<details class="block"><summary>规则依据</summary><div class="body mh-cite"></div></details>' +
      '</div>';

    el.querySelector('.chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      var next = b.getAttribute('data-mode');
      if (next === st.mode) return;
      st.mode = next;
      st.result = null;                 // 换模式即作废上一卦，避免张冠李戴
      try { if (window.Diting && window.Diting.share) window.Diting.share.clearCard(); } catch (e) {}
      try { if (window.Diting && window.Diting.insight) window.Diting.insight.clear(); } catch (e) {}
      el.querySelectorAll('.chip').forEach(function (c) {
        c.classList.toggle('on', c.getAttribute('data-mode') === st.mode);
      });
      var body = el.querySelector('.mh-body');
      if (body) body.innerHTML = '<p class="hint" style="margin:0">已切换起卦方式，请重新起卦。</p>';
      /* 切换模式后重建输入区，日期/数字输入不能停留在旧模式。
         先让旧输入区淡出，再替换内容并淡入，避免硬切。 */
      var inputBox = el.querySelector('.mh-input');
      if (inputBox) inputBox.classList.add('mh-out');
      if (mhSwitchTimer) clearTimeout(mhSwitchTimer);
      mhSwitchTimer = setTimeout(function () {
        renderInput(el);
        var nextBox = el.querySelector('.mh-input');
        if (nextBox) {
          nextBox.classList.remove('mh-out');
          nextBox.classList.add('mh-in');
          setTimeout(function () { nextBox.classList.remove('mh-in'); }, 280);
        }
      }, 150);
    });

    renderInput(el);
  var imBtn = el.querySelector('.mh-immersive');
      if (imBtn) imBtn.addEventListener('click', function () {
        if (!window.Diting || !window.Diting.shakeCast) return;
        window.Diting.shakeCast.open({
      share: function () {
        try {
          if (window.Diting && window.Diting.share && st.result) window.Diting.share.setHex(st.result, 'meihua');
        } catch (e) {}
      },
          cast: function () {
            var d = new Date();
            st.result = fromTime(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours());
            renderResult(el);
          },
          build: function () {
            var r = st.result;
            /* 沉浸模式：build 时直接登记分享卡 */
            if (r && window.Diting && window.Diting.share) {
              try { window.Diting.share.setHex(r, 'meihua'); } catch (e) {}
            }
            var back = document.getElementById('insightBody');
            if (!r) return null;
            var order = [];
            for (var i = 5; i >= 0; i--) order.push(i);
            /* 梅花只有一个动爻：金色只标这一个动爻，符号按阴阳给 ○ / × */
            var anyMoving = true;
            var bars = order.map(function (idx) {
              var yang = r.ben.yao[idx] === 1;
              var moving = (idx + 1) === r.moving;
              return '<div class="sc-yao' + (moving ? ' moving gold' : '') + '">' +
                (yang
                  ? '<i class="sc-line"></i>'
                  : '<i class="sc-line half"></i><i class="sc-line half"></i>') +
                (moving ? '<em class="sc-mark">' + (yang ? '○' : '×') + '</em>' : '') +
                '</div>';
            }).join('');
            var front =
              '<div class="sc-gua">' +
                '<div class="sc-gua-name">' + r.ben.name + '</div>' +
                '<div class="sc-gua-meta">' + r.ben.up + '上 · ' + r.ben.down + '下 · 动第 ' + r.moving + ' 爻</div>' +
                '<div class="sc-gua-lines">' + bars + '</div>' +
              '<div class="sc-gua-legend">' + (r.moving ? (r.ben.yao[r.moving-1] === 1 ? '○ 老阳动' : '× 老阴动') : '') + '</div>' +
              '</div>';
            var foot = '本卦 ' + r.ben.name + ' → 变卦 ' + (r.bian ? r.bian.name : '—') + ' · ' + (r.method || '时间起卦');
            return { front: front, foot: foot, back: back ? back.innerHTML : '' };
          }
        });
      });


    if (!st.result) {
      el.querySelector('.mh-body').innerHTML =
        '<p class="hint" style="margin:0">尚未起卦。选好日期与时辰，点上方「起卦」。</p>';
    }
  }

  function renderInput(el) {
    var box = el.querySelector('.mh-input');

    if (st.mode === 'time') {
      box.innerHTML =
        '<div class="bazi-inputs" style="margin-top:14px">' +
          '<label><span>日期</span><input type="date" class="mh-date" value="' + todayStr() + '"></label>' +
          '<label><span>时辰（0-23 时）</span><input type="number" class="mh-hour" value="' + new Date().getHours() + '" min="0" max="23"></label>' +
        '</div>' +
        '<button class="btn mh-go" data-haptic="cast" style="margin-top:16px">起卦</button>' +
    '<button class="btn btn-ghost mh-immersive" style="margin-top:12px">摇一摇起卦<small style="opacity:.6">（沉浸模式）</small></button>';
      box.querySelector('.mh-go').addEventListener('click', function () {
    setTimeout(function () {
      if (window.Diting && window.Diting.haptic) window.Diting.haptic('success');
    }, 260);
        var dp = box.querySelector('.mh-date').value.split('-');
        var hh = parseInt(box.querySelector('.mh-hour').value, 10) || 0;
        st.result = fromTime(parseInt(dp[0], 10), parseInt(dp[1], 10), parseInt(dp[2], 10), hh);
        renderResult(el);
      });
    } else {
      box.innerHTML =
        '<div class="bazi-inputs" style="margin-top:14px">' +
          '<label><span>第一个数</span><input type="number" class="mh-n1" value="' + st.n1 + '" min="1"></label>' +
          '<label><span>第二个数</span><input type="number" class="mh-n2" value="' + st.n2 + '" min="1"></label>' +
        '</div>' +
        '<button class="btn mh-go" style="margin-top:16px">起卦</button>';
      box.querySelector('.mh-go').addEventListener('click', function () {
        st.n1 = parseInt(box.querySelector('.mh-n1').value, 10) || 1;
        st.n2 = parseInt(box.querySelector('.mh-n2').value, 10) || 1;
        st.result = fromNumbers(st.n1, st.n2);
        renderResult(el);
      });
    }

    if (st.result) renderResult(el);
  }

  function yaoGlyph(v) {
    return v ? '▅▅▅▅▅' : '▅▅　▅▅';
  }

  function renderResult(el) {
    var r = st.result;
    if (!r) return;

    var lvlCls = r.tiYong.level === '吉' ? 'good' : (r.tiYong.level === '凶' ? 'bad' : 'flat');

    var rows = '';
    for (var i = 5; i >= 0; i--) {
      var isMoving = (i + 1) === r.moving;
      rows += '<div class="yao-row' + (isMoving ? ' moving' : '') + '">' +
        '<span class="yao-idx">' + (i + 1) + '</span>' +
        '<span class="yao-glyph">' + yaoGlyph(r.ben.yao[i]) + '</span>' +
        (isMoving ? '<span class="yao-dot">●</span>' : '<span class="yao-dot"></span>') +
      '</div>';
    }

    el.querySelector('.mh-body').innerHTML =
      '<div class="mh-hero">' +
        '<div class="mh-name">' + r.ben.name + '</div>' +
        '<div class="mh-sub">上' + r.ben.up + ' 下' + r.ben.down + ' · 动第' + r.moving + '爻</div>' +
      '</div>' +
      '<div class="mh-yao">' + rows + '</div>' +
      '<div class="kv"><span>互卦</span><b>' + r.hu.name + '</b></div>' +
      '<div class="kv"><span>变卦</span><b>' + r.bian.name + '</b></div>' +
      '<div class="kv"><span>体用</span><b>体' + r.tiYong.ti.gua + '(' + r.tiYong.ti.wx + ') · 用' +
        r.tiYong.yong.gua + '(' + r.tiYong.yong.wx + ')</b></div>' +
      '<div class="kv"><span>关系</span><b><span class="tag ' + lvlCls + '">' + r.tiYong.level +
        '</span> ' + r.tiYong.relation + '</b></div>' +
      '<p class="hint">' + r.tiYong.detail + '</p>' +
      '';

    // 结果进场：先移除再重排，保证每次起卦都重播
    var mbox = el.querySelector('.mh-body');
    if (mbox) {
      mbox.classList.remove('mh-enter');
      void mbox.offsetHeight;
      mbox.classList.add('mh-enter');
    }

    el.querySelector('.mh-cite').innerHTML = r.citations.map(function (c) {
      return '<p style="margin:0 0 10px"><b style="color:var(--gold)">' + c.id + '</b><br>' + c.text +
        '<br><span style="color:var(--ink-3)">出处：' + c.source + '</span></p>';
    }).join('');

    buildInsight(r);
    if (window.Diting.store) window.Diting.store.set('meihua', { mode: st.mode, n1: st.n1, n2: st.n2 });
  }

  /* 八卦的象意 */
  var GUA_MEAN = {
    '乾': '天 · 刚健、主导、有担当',
    '兑': '泽 · 喜悦、口才、也主口舌',
    '离': '火 · 光明、文明、看得见的成果',
    '震': '雷 · 行动、启动、变化',
    '巽': '风 · 渗入、顺从、慢慢推进',
    '坎': '水 · 险陷、智慧、也主阻滞',
    '艮': '山 · 停止、阻碍、守住不动',
    '坤': '地 · 柔顺、承载、厚积'
  };

  /* ---------- 解读 ---------- */
  function buildInsight(r) {
    /* 结果出来就登记分享卡数据（模块页与摇一摇共用） */
    try {
      if (window.Diting && window.Diting.share) window.Diting.share.setHex(r, 'meihua');
    } catch (e) {}
    if (!window.Diting.explain || !window.Diting.insight) return;
    var ex = window.Diting.explain;
    var items = [];
    var ty = r.tiYong;

    /* ===== 1. 综合 ===== */
    var pts = [];
    pts.push({ text: '体卦是 ' + ty.ti.gua + '（' + (GUA_MEAN[ty.ti.gua] || '') + '），代表你自己。' });
    pts.push({ text: '用卦是 ' + ty.yong.gua + '（' + (GUA_MEAN[ty.yong.gua] || '') + '），代表所问之事。' });
    pts.push({ text: '两者是「' + ty.relation + '」——' + ty.detail });

    items.push(ex.summary({
      headline: '得「' + r.ben.name + '」，' + ty.relation + '，' + ty.level + '。',
      points: pts,
      advice: ty.level === '吉'
        ? '这事本身有助力，可以推进。但梅花只断一件事的势，不替代具体准备。'
        : ty.level === '凶'
        ? '这事目前受阻，宜守不宜进。等时机或换路子，比硬推强。'
        : '势均力敌，顺逆各半。先看自己愿不愿意下力气。',
      confidence: 'verified'
    }));

    /* ===== 1.5 体用分场景 ===== */
    var MTY = ((window.Diting.meihuaLore || {}).TIYONG || {})[ty.relation];
    var MGUA = (window.Diting.meihuaLore || {}).GUA || {};
    var mTi = MGUA[ty.ti.gua], mYong = MGUA[ty.yong.gua];
    if (MTY) {
      items.push(ex.item({
        title: '体用「' + ty.relation + '」意味着什么',
        subtitle: '体 ' + ty.ti.gua + ' · 用 ' + ty.yong.gua,
        level: ty.level === '吉' ? 'good' : (ty.level === '凶' ? 'bad' : 'flat'),
        brief: MTY.brief,
        why: MTY.mean +
          (mTi ? '\n\n【体卦 ' + ty.ti.gua + '】' + mTi.nature : '') +
          (mYong ? '\n【用卦 ' + ty.yong.gua + '】' + mYong.nature : ''),
        todo: '【问财】' + MTY.money +
          '\n\n【问事业】' + MTY.career +
          '\n\n【问感情】' + MTY.love +
          '\n\n【该怎么做】' + MTY.action,
        caution: MTY.caution,
        more: '只看卦名不看体用。梅花断的是「我与事的关系」，不是「事的绝对好坏」。',
        source: '梅花体用',
        ruleId: 'MH-TIYONG-SCENE',
        confidence: 'common'
      }));
    }

    /* ===== 1.6 应期：梅花怎么定时间 ===== */
    var GUA_NUM = { '乾': 1, '兑': 2, '离': 3, '震': 4, '巽': 5, '坎': 6, '艮': 7, '坤': 8 };
    var tiNum = GUA_NUM[ty.ti.gua] || 0;
    var yongNum = GUA_NUM[ty.yong.gua] || 0;

    var speed = '';
    if (ty.relation.indexOf('用生体') >= 0 || ty.relation === '用生体') {
      speed = '快——用生体是「事来就我」，不用你去找，它自己会来。应期偏短。';
    } else if (ty.relation.indexOf('体生用') >= 0) {
      speed = '慢——体生用是「我去求事」，要你主动去推才动。应期偏长。';
    } else if (ty.relation.indexOf('体克用') >= 0) {
      speed = '可成但费力——体克用是「我制得住事」，能成，但每一步都要用力。应期中等。';
    } else if (ty.relation.indexOf('用克体') >= 0) {
      speed = '难——用克体是「事来压我」，这时候推只会更僵。要等对方的力量过去。';
    } else {
      speed = '平——比和之局，顺逆各半，应期取决于你什么时候动手。';
    }

    items.push(ex.item({
      title: '应期：这事什么时候见分晓',
      subtitle: '体' + ty.ti.gua + '(' + tiNum + ') · 用' + ty.yong.gua + '(' + yongNum + ')',
      level: 'flat',
      brief: speed,
      why: '梅花的应期有两套算法，这里给的是通行做法：\n\n' +
        '【一是看体用关系定快慢】\n' + speed + '\n\n' +
        '【二是用卦数定日子】\n' +
        '先天八卦数是：乾1、兑2、离3、震4、巽5、坎6、艮7、坤8。\n' +
        '体卦 ' + ty.ti.gua + ' 数 ' + tiNum + '，用卦 ' + ty.yong.gua + ' 数 ' + yongNum + '。\n' +
        '· 取两数之和：' + (tiNum + yongNum) + ' → 约 ' + (tiNum + yongNum) + ' 天内的某个节点\n' +
        '· 也有取体卦之数 ' + tiNum + ' 的：' + tiNum + ' 天，或 ' + tiNum + ' 个月\n' +
        '· 若问的是当天的事，则按 ' + (tiNum + yongNum) + ' 个时辰推算',
      todo: '· 先按快慢判：' + (speed.indexOf('快') >= 0 ? '这卦偏快，七天之内留意。' :
        speed.indexOf('慢') >= 0 ? '这卦偏慢，按「月」为单位看，不要天天追问。' :
        speed.indexOf('难') >= 0 ? '这卦受阻，先别盯时间——等阻力自己过去。' : '按你动手的时间起算，一周到一月之间。') + '\n' +
        '· 记下落卦的时间点，事后再对——这才有验证价值。\n' +
        '· 梅花应期不宜算得太细。古法就说到「日」或「月」，精确到时辰是后人加的。',
      caution: '梅花的应期比六爻更粗。六爻有月建日辰可依，梅花主要靠卦数推，' +
        '误差本来就大。把它当「大致什么时候」看，别当日程表。',
      more: '梅花易数最迷人的地方是「随时可起卦」，最危险的地方也是这个——' +
        '起卦太容易，就容易反复问同一件事。一事一卦，这是规矩。',
      source: '梅花易数 · 体用与卦数应期',
      ruleId: 'MH-YINGQI',
      confidence: 'dispute'
    }));

    /* ===== 1.7 互卦与变卦：事情的中间和结局 ===== */
    items.push(ex.item({
      title: '过程与结局：互卦、变卦怎么读',
      subtitle: '互' + r.hu.name + ' · 变' + r.bian.name,
      level: 'flat',
      brief: '梅花一卦三层：本卦是「当下的局面」，互卦是「过程中的变化」，变卦是「最后的走向」。',
      why: '【本卦】' + r.ben.name + '——你现在面对的局面。\n' +
        '【互卦】' + r.hu.name + '——事情在中途会变成什么样。互卦取本卦的中间四爻，' +
        '代表事情发展到中段时的格局。\n' +
        '【变卦】' + r.bian.name + '——最终的落点。' +
        '变卦由动爻变来，代表「动了之后的结果」。\n\n' +
        '为什么看三层：本卦好而变卦坏，是「开头顺、收尾崩」；' +
        '本卦坏而变卦好，是「先难后易」。只看本卦，会漏掉一半信息。',
      todo: '对照你这卦看：\n' +
        '· 本卦「' + r.ben.name + '」→ 你现在的处境\n' +
        '· 互卦「' + r.hu.name + '」→ 中间会遇到的转折（这是最容易忽略的一段）\n' +
        '· 变卦「' + r.bian.name + '」→ 最终结果\n\n' +
        '判断口诀：本互变三层里，如果「变卦」是吉的，即便现在很难也值得推；' +
        '如果「变卦」是凶的，现在再顺也要留后手。',
      caution: '互卦的取法有两说（取二三四爻+三四五爻，或取中四爻），' +
        '不同流派结果可能不同。这里用的是通行取法。',
      more: '只看本卦就下结论，是梅花最常见的误用。' +
        '本卦只是「现在」，而你问的是「会怎样」——那是变卦的事。',
      source: '梅花易数 · 本互变三卦',
      ruleId: 'MH-THREE',
      confidence: 'common'
    }));

    /* ===== 2. 本卦详解 ===== */
    items.push(ex.item({
      title: r.ben.name,
      subtitle: '上' + r.ben.up + ' 下' + r.ben.down + ' · 动' + r.moving + '爻',
      level: 'flat',
      brief: '这一卦是上' + r.ben.up + '下' + r.ben.down + '。' +
        '上卦' + r.ben.up + '（' + (GUA_MEAN[r.ben.up] || '') + '），下卦' + r.ben.down + '（' + (GUA_MEAN[r.ben.down] || '') + '）。',
      why: '梅花易数把一件事拆成两个卦看：上面的卦看外部环境与对方，下面的卦看自身处境。\n' +
        '两卦相叠就得到「' + r.ben.name + '」，这个卦名是整件事的"标题"。\n' +
        '动爻是事情的着力点——第 ' + r.moving + ' 爻动，说明关键在这一爻。',
      todo: '本卦看「现在是什么局面」，不要拿它当结果——结果看变卦。',
      caution: '梅花以象数为本，同一个卦问不同的事，取象不同。这里是通用解读。',
      more: '把卦名当结论。比如见「山水蒙」就说"糊涂"，其实要看体用和动爻，卦名只是提示。',
      source: '梅花易数起卦法',
      ruleId: 'MH-BEN',
      confidence: 'verified'
    }));

    /* ===== 3. 体用详解 ===== */
    items.push(ex.item({
      title: ty.relation,
      subtitle: '体' + ty.ti.gua + '(' + ty.ti.wx + ') · 用' + ty.yong.gua + '(' + ty.yong.wx + ')',
      level: ty.level === '吉' ? 'good' : (ty.level === '凶' ? 'bad' : 'flat'),
      brief: ty.detail,
      why: '梅花的核心是体用：\n' +
        '· 动爻所在的那个卦是「用」，代表所问的事、对方、外力\n' +
        '· 另一个卦是「体」，代表你自己\n' +
        '· 然后看两个卦的五行生克：\n' +
        '　用生体（事来帮我）→ 吉\n' +
        '　体克用（我能控住）→ 吉但费力\n' +
        '　体用比和（同气相求）→ 顺\n' +
        '　体生用（我付出）→ 耗\n' +
        '　用克体（事来压我）→ 凶\n' +
        '本例：体' + ty.ti.wx + '、用' + ty.yong.wx + '，故判「' + ty.relation + '」。',
      todo: ty.level === '吉'
        ? '这一段是整卦最要紧的信息：势头在你这边。'
        : ty.level === '凶'
        ? '势头不占优。可以等——梅花断的是当下之势，势会变。'
        : '不输不赢，取决于你投入多少。',
      caution: '体用只论五行生克，很粗。梅花真正精微处在于取象，那部分本版没有做。',
      more: '以为体用定生死。体用是骨架，还要看旺衰与时令——冬天的火，再"生体"也生不动。',
      source: '梅花易数体用诀',
      ruleId: 'MH-TIYONG',
      confidence: 'verified'
    }));

    /* ===== 5. 互卦与变卦分开讲 ===== */
    items.push(ex.item({
      title: '互卦 ' + r.hu.name,
      subtitle: '事情的过程',
      level: 'flat',
      brief: '互卦看的是「中间会经历什么」。' +
        '上' + r.hu.up + '下' + r.hu.down + '——' +
        (GUA_MEAN[r.hu.up] || '') + ' 遇上 ' + (GUA_MEAN[r.hu.down] || '') + '。',
      why: '互卦取自本卦内部：把二三四爻作下卦、三四五爻作上卦，得到一个新卦。\n' +
        '它不代表开始，也不代表结束，代表过程中会呈现的状态。',
      todo: '过程里有' + r.hu.up + '（' + (GUA_MEAN[r.hu.up] || '') + '）的味道——' +
        '这意味着事情推进时，会遇到这一类的阻力或助力。',
      caution: '互卦是辅助。主体仍然是体用，别因为互卦好就忽略体用已定的格局。',
      more: '跳过互卦直接看变卦。过程不看，就容易误判结果什么时候来。',
      source: '梅花互卦法',
      ruleId: 'MH-HU-2',
      confidence: 'verified'
    }));

    items.push(ex.item({
      title: '变卦 ' + r.bian.name,
      subtitle: '事情的归宿',
      level: 'flat',
      brief: '变卦看「最后会变成什么样」。上' + r.bian.up + '下' + r.bian.down + '——' +
        (GUA_MEAN[r.bian.up] || '') + ' 遇上 ' + (GUA_MEAN[r.bian.down] || '') + '。',
      why: '动爻一变，阴变阳、阳变阴，就得到变卦。\n' +
        '· 本卦：现在的局面\n· 互卦：中间的过程\n· 变卦：最后的走向\n' +
        '三个连起来读，才是完整的时间线。',
      todo: '把三个卦名串起来看走势：' + r.ben.name + ' → ' + r.hu.name + ' → ' + r.bian.name + '。',
      caution: '梅花断的是「当下之势」。势会变，隔一段时间再起卦，结果可能不同。这不是矛盾。',
      more: '把变卦当最终判决。它只是此刻看到的方向。',
      source: '梅花变卦法',
      ruleId: 'MH-BIAN',
      confidence: 'verified'
    }));

    /* ===== 6. 该怎么办 ===== */
    var adviceText;
    if (ty.level === '吉') {
      adviceText = '势头在你这边。' +
        (ty.relation === '用生体' ? '是事情来帮你，可以顺势推。' :
          ty.relation === '体克用' ? '你控得住，但要用力——别以为不费劲就能成。' :
          '彼此相当，稳着来。');
    } else if (ty.level === '凶') {
      adviceText = '势头不占优。' +
        (ty.relation === '用克体' ? '是事情在压你，硬顶只会更耗。' :
          '你在付出，但收不回来。') +
        '这时候该做的不是加力，而是换角度：等、退、或者换件事做。';
    } else {
      adviceText = '不输不赢。这种结果最常见——说明成败主要看你怎么做，而不是时机。';
    }

    items.push(ex.item({
      title: '这一卦该怎么用',
      subtitle: '体用 ' + ty.relation,
      level: 'flat',
      brief: adviceText,
      why: '梅花不断具体事，只断「势」。势是环境给的条件，不是结果。\n' +
        '· 势吉：阻力小，可以做\n· 势凶：阻力大，宜等\n· 势平：阻力普通，看你投入\n' +
        '所以看到吉不要躺，看到凶也不要停——它只说明推起来费不费劲。',
      todo: ty.level === '吉'
        ? '趁势推进。具体怎么落，仍要自己拿主意。'
        : ty.level === '凶'
        ? '先别决定。等三天到一周再起一卦，看势头有没有变。'
        : '按原计划走，把注意力放在执行上，别纠结卦象。',
      caution: '梅花起卦靠的是"机"——心动那一刻的数。心里反复琢磨再起卦，准度就差了。',
      more: '把梅花当算命。它更像"此刻这件事的天气"，告诉你今天出门要不要带伞。',
      source: '梅花易数断法要旨',
      ruleId: 'MH-ADVICE',
      confidence: 'common'
    }));

    window.Diting.insight.set(items);
  }

  T.register({
    id: 'meihua',
    name: '梅花',
    icon: '🌸',
    subtitle: '时间/数字起卦 · 体用生克',
    order: 41,
    create: create
  });

  window.Diting.meihua = {
    fromTime: fromTime, fromNumbers: fromNumbers, build: build,
    GUA64: GUA64, BAGUA: BAGUA, guaByNum: guaByNum
  };
})();
