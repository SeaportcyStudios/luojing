/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 模块 · 玄空飞星
 * ============================================================
 * 内容：三元九运、运星盘、山星、向星
 * 算法：洛书飞宫（中→乾→兑→艮→离→坎→坤→震→巽），阳顺阴逆
 *
 * 可靠度：飞宫路径与阴阳顺逆为通行法则；山向飞星的取数规则待专业校对。
 * ============================================================
 */
(function () {
  'use strict';

  var E = window.LuopanEngine;
  var T = window.Diting.registry;
  var S = window.Diting.svg;
  if (!E) return;

  /* 洛书九宫格：上南下北（传统盘式）
     巽4 离9 坤2
     震3 中5 兑7
     艮8 坎1 乾6  */
  var GRID = [
    ['巽', '离', '坤'],
    ['震', '中', '兑'],
    ['艮', '坎', '乾']
  ];

  /* 飞宫路径：中→乾→兑→艮→离→坎→坤→震→巽 */
  var FLY = [
    [1, 1], [2, 2], [1, 2], [2, 0], [0, 1], [2, 1], [0, 2], [1, 0], [0, 0]
  ];

  /* 八卦 → 洛书数 */
  var GUA_NUM = { '坎': 1, '坤': 2, '震': 3, '巽': 4, '乾': 6, '兑': 7, '艮': 8, '离': 9 };

  /* 九星白话 */
  var STAR_MEAN = {
    1: { n: '一白贪狼', m: '主桃花、人缘、智慧，属水' },
    2: { n: '二黑巨门', m: '主疾病、口舌，属土，是病符星' },
    3: { n: '三碧禄存', m: '主是非、官非、争执，属木' },
    4: { n: '四绿文曲', m: '主文昌、学业、考试，属木' },
    5: { n: '五黄廉贞', m: '主灾病、凶险，属土，是玄空里最忌的一颗' },
    6: { n: '六白武曲', m: '主权贵、偏财、决断，属金' },
    7: { n: '七赤破军', m: '主破耗、变动、口舌，属金' },
    8: { n: '八白左辅', m: '主财富、置产、文昌，属土' },
    9: { n: '九紫右弼', m: '主喜庆、桃花、文书，属火' }
  };

  /* 知识库：九星按山盘/向盘/旺衰分开解释 */
  function LORE() { return (window.Diting.xuankongLore || {}).STAR || {}; }

  /* 三元九运 */
  function yunOf(year) {
    var n = Math.floor((year - 1864) / 20) + 1;
    var yun = ((n - 1) % 9) + 1;
    var start = 1864 + (n - 1) * 20;
    return { yun: yun, startYear: start, endYear: start + 19 };
  }

  /** 数字阴阳：1,3,5,7,9 阳顺；2,4,6,8 阴逆 */
  function isYang(n) { return n % 2 === 1; }

  /** 飞布九宫 → 返回 3×3 数字阵 */
  function fly(centerNum, forward) {
    var g = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var i = 0; i < 9; i++) {
      var num = forward
        ? ((centerNum - 1 + i) % 9) + 1
        : (((centerNum - 1 - i) % 9) + 9) % 9 + 1;
      g[FLY[i][0]][FLY[i][1]] = num;
    }
    return g;
  }

  /** 找某宫在 3×3 阵里的数字 */
  function numAt(g, gua) {
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        if (GRID[r][c] === gua) return g[r][c];
      }
    }
    return null;
  }

  /**
   * 排盘
   * @param {number} sitDeg 坐山度数
   * @param {number} year 建宅/参考年份
   */
  function chart(sitDeg, year) {
    var y = yunOf(year);
    var yunStar = y.yun;

    // 运星盘：运星入中，阳顺阴逆
    var yunPan = fly(yunStar, isYang(yunStar));

    // 坐山卦、向首卦
    var sitGua = E.guaFromDeg(sitDeg);
    var facingGua = E.guaFromDeg(E.normalize(sitDeg + 180));

    // 山星：坐山宫的运星数入中
    var sitPalaceStar = numAt(yunPan, sitGua.key);
    var shanPan = fly(sitPalaceStar, isYang(sitPalaceStar));

    // 向星：向首宫的运星数入中
    var facePalaceStar = numAt(yunPan, facingGua.key);
    var xiangPan = fly(facePalaceStar, isYang(facePalaceStar));

    // 组装九宫
    var cells = [];
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        cells.push({
          row: r, col: c,
          gua: GRID[r][c],
          yun: yunPan[r][c],
          shan: shanPan[r][c],
          xiang: xiangPan[r][c]
        });
      }
    }

    return {
      ok: true,
      year: year,
      yun: y,
      sit: { degree: Math.round(E.normalize(sitDeg) * 10) / 10, gua: sitGua.key, dir: sitGua.dir },
      facing: { gua: facingGua.key, dir: facingGua.dir },
      sitPalaceStar: sitPalaceStar,
      facePalaceStar: facePalaceStar,
      cells: cells,
      citations: [
        { id: 'YUN', text: '三元九运：每运 20 年，1864 年起一运', source: '三元九运通行分运' },
        { id: 'FEI', text: '洛书飞宫路径：中→乾→兑→艮→离→坎→坤→震→巽', source: '玄空飞星通行飞法' },
        { id: 'SHUNNI', text: '阳数（1,3,5,7,9）顺飞，阴数（2,4,6,8）逆飞', source: '玄空阴阳顺逆法则' },
        { id: 'SHANXIANG', text: '山星取坐山所在宫的运星数入中飞布，向星取向首所在宫的运星数入中飞布', source: '通行取数法，待专业校对' }
      ]
    };
  }

  /* ---------- 界面 ---------- */
  var st = { sit: 0, year: new Date().getFullYear() };
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('xuankong', null);
    if (!s) return;
    if (typeof s.sit === 'number') st.sit = s.sit;
    if (typeof s.year === 'number') st.year = s.year;
  })();

  function create(el) {
    el.innerHTML =
      '<div class="mod">' +
        '<div class="block">' +
          '<p class="block-title">坐向与年份</p>' +
          '<div class="reading">' +
            '<div class="deg"><span class="deg-val">' + st.sit + '</span><span>°</span></div>' +
            '<div class="loc"></div>' +
          '</div>' +
          '<input type="range" class="sit-range" min="0" max="359.5" step="0.5" value="' + st.sit + '">' +
          '<div class="presets"></div>' +
          '<button class="btn xk-compass" style="margin-top:12px;width:100%">📱 检测朝向（单次）</button>' +
          '<div class="row" style="margin-top:16px">' +
            '<label>参考年份<small>定元运</small></label>' +
            '<input type="number" class="xk-year" value="' + st.year + '" step="1" min="1864" max="2100">' +
          '</div>' +
        '</div>' +
        '<div class="card card--hero">' +
          '<div class="xk-meta"></div>' +
          '<div class="xk-grid"></div>' +
          '<p class="hint" style="margin-top:14px">每宫三数：上为运星，下左山星，下右向星。</p>' +
        '</div>' +
        '<details class="block"><summary>规则依据</summary><div class="body xk-cite"></div></details>' +
      '</div>';

    var PRESETS = [
      { k: '乾', d: '西北', c: 315 }, { k: '坎', d: '北', c: 0 },
      { k: '艮', d: '东北', c: 45 }, { k: '震', d: '东', c: 90 },
      { k: '巽', d: '东南', c: 135 }, { k: '离', d: '南', c: 180 },
      { k: '坤', d: '西南', c: 225 }, { k: '兑', d: '西', c: 270 }
    ];

    /* 单次检测朝向：按一下取一次指南针读数，取完自动停 */
    var xkCompass = el.querySelector('.xk-compass');
    if (xkCompass && window.Diting.compass) {
      xkCompass.addEventListener('click', function () {
        var done = false;
        xkCompass.disabled = true;
        xkCompass.textContent = '📱 检测中…';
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
          xkCompass.disabled = false;
          xkCompass.textContent = '📱 检测朝向（单次）';
          refresh(el);
        };
        window.Diting.compass.start(cb, function (reason) {
          xkCompass.disabled = false;
          xkCompass.textContent = '📱 ' + reason + '，请手动拖动';
          setTimeout(function () { xkCompass.textContent = '📱 检测朝向（单次）'; }, 2600);
        });
        setTimeout(function () {
          if (done) return;
          done = true;
          window.Diting.compass.stop(cb);
          xkCompass.disabled = false;
          xkCompass.textContent = '📱 检测朝向（单次）';
        }, 3000);
      });
    }
    el.querySelector('.presets').innerHTML = PRESETS.map(function (p) {
      return '<button data-deg="' + p.c + '"><b>' + p.k + '</b><i>' + p.d + '</i></button>';
    }).join('');

    el.querySelector('.sit-range').addEventListener('input', function () {
      st.sit = parseFloat(this.value); refresh(el);
    });
    el.querySelector('.presets').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      st.sit = parseFloat(b.getAttribute('data-deg'));
      el.querySelector('.sit-range').value = st.sit;
    if (window.Diting.syncRangeFill) window.Diting.syncRangeFill(el.querySelector('.sit-range, [type=range]'));
      refresh(el);
    });
    el.querySelector('.xk-year').addEventListener('change', function () {
      var v = parseInt(this.value, 10);
      if (!isFinite(v)) v = new Date().getFullYear();
      v = Math.max(1800, Math.min(2200, v));   // 夹住范围，避免算出离谱元运
      this.value = v;
      st.year = v;
      refresh(el);
    });

    refresh(el);
  }

  function starColor(n, base) {
    // 当运、近运高亮
    var d = Math.abs(n - base);
    if (d === 0) return '#d4a851';
    if (d === 1) return 'var(--gold)';
    if (n === 5) return '#c8563c';
    return '#9c9284';
  }

  function refresh(el) {
    var r = chart(st.sit, st.year);

    var degEl2 = el.querySelector('.deg-val');
    if (window.Diting.util && window.Diting.util.setNum) window.Diting.util.setNum(degEl2, r.sit.degree);
    else degEl2.textContent = r.sit.degree;
    el.querySelector('.loc').innerHTML =
      '坐 <b>' + r.sit.gua + '</b>（' + r.sit.dir + '） · 向 <b>' + r.facing.gua +
      '</b>（' + r.facing.dir + '）';

    el.querySelector('.xk-meta').innerHTML =
      '<div class="kv"><span>元运</span><b>' + r.yun.yun + ' 运（' + r.yun.startYear + '–' + r.yun.endYear + '）</b></div>' +
      '<div class="kv"><span>坐山宫运星</span><b>' + r.sitPalaceStar + '</b></div>' +
      '<div class="kv"><span>向首宫运星</span><b>' + r.facePalaceStar + '</b></div>';

    el.querySelector('.xk-grid').innerHTML = r.cells.map(function (c) {
      var mid = c.gua === '中';
      return '<div class="xk-cell' + (mid ? ' center' : '') + '">' +
        '<div class="xk-gua">' + c.gua + '</div>' +
        '<div class="xk-yun" style="color:' + starColor(c.yun, r.yun.yun) + '">' + c.yun + '</div>' +
        '<div class="xk-tri">' +
          '<span class="xk-shan">' + c.shan + '</span>' +
          '<span class="xk-xiang">' + c.xiang + '</span>' +
        '</div>' +
      '</div>';
    }).join('');

    el.querySelector('.xk-cite').innerHTML = r.citations.map(function (c) {
      return '<p style="margin:0 0 10px"><b style="color:var(--gold)">' + c.id + '</b><br>' + c.text +
        '<br><span style="color:var(--ink-3)">出处：' + c.source + '</span></p>';
    }).join('');

    buildInsight(r);
    if (window.Diting.store) window.Diting.store.set('xuankong', st);
  }

  /* ---------- 解读 ---------- */
  function buildInsight(r) {
    if (!window.Diting.explain || !window.Diting.insight) return;
    var ex = window.Diting.explain;
    var items = [];

    var yunStar = r.yun.yun;
    var yunCell = r.cells.filter(function (c) { return c.yun === yunStar; })[0];
    var five = r.cells.filter(function (c) { return c.yun === 5 || c.shan === 5 || c.xiang === 5; });
    var bestShan = null, bestXiang = null;
    r.cells.forEach(function (c) {
      if (c.shan === yunStar) bestShan = c;
      if (c.xiang === yunStar) bestXiang = c;
    });

    /* ===== 1. 综合 ===== */
    var pts = [];
    pts.push({ text: '当前第 ' + yunStar + ' 运（' + r.yun.startYear + '–' + r.yun.endYear + '），' +
      yunStar + ' 是当旺之星——它落到哪一宫，哪一宫就得力。' });
    if (yunCell) {
      pts.push({ text: '这一盘里 ' + yunStar + ' 落在 ' + yunCell.gua + '宫（' +
        (yunCell.gua === '中' ? '中宫' : '') + '），也就是当运之位。' });
    }
    if (five.length) {
      pts.push({ text: '五黄（最忌的一颗）出现在 ' + five.map(function (c) { return c.gua + '宫'; }).join('、') +
        '，这几处宜静不宜动，别在这儿动土、装修。' });
    }
    pts.push({ text: '坐' + r.sit.gua + '向' + r.facing.gua + '，山星 ' + r.sitPalaceStar +
      ' 入中主丁、向星 ' + r.facePalaceStar + ' 入中主财，两个要分开看。' });

    items.push(ex.summary({
      headline: '你的房子坐' + r.sit.gua + '向' + r.facing.gua + '，走第 ' + yunStar + ' 运。' +
        (bestShan || bestXiang ? '当运之星落在 ' + (bestShan || bestXiang).gua + '宫。' : ''),
      points: pts,
      advice: '玄空看的是「时间 × 方位」——同一个方位，换个元运可能由吉转凶。所以别拿这套盘当永久答案，二十年后要重排。',
      confidence: 'common'
    }));

    /* ===== 1.5 逐宫吉凶：九宫各自该怎么用 ===== */
    var LORE_STAR = LORE();
    var palaceUse = {
      '坎': '北 · 中男 · 水 · 主智慧、隐秘、流动',
      '坤': '西南 · 母 · 土 · 主养育、包容、积累',
      '震': '东 · 长男 · 木 · 主启动、行动、开创',
      '巽': '东南 · 长女 · 木 · 主渗透、传播、渐进',
      '中': '中央 · 土 · 主全局、中枢',
      '乾': '西北 · 父 · 金 · 主权柄、主导、决断',
      '兑': '西 · 少女 · 金 · 主交流、悦、口舌',
      '艮': '东北 · 少男 · 土 · 主停止、守住、转折',
      '离': '南 · 中女 · 火 · 主名声、显露、文明'
    };

    /* 按山星×向星的组合判吉凶（简化：以当运星、生旺星为吉，退死煞为凶） */
    function starLevel(num) {
      var diff = (num - yunStar + 9) % 9;
      // 当运：吉；未来一位（生气）：吉；未来两位（进气）：平；已退一位（退气）：平；退多位：凶
      if (diff === 0) return { t: '当运', v: 2 };
      if (diff === 1) return { t: '生气', v: 2 };
      if (diff === 2) return { t: '进气', v: 1 };
      if (diff === 8) return { t: '退气', v: 0 };
      if (diff === 7) return { t: '衰气', v: -1 };
      return { t: '死气', v: -2 };
    }

    var cellRows = r.cells.map(function (c) {
      var shanLv = starLevel(c.shan);
      var xiangLv = starLevel(c.xiang);
      var yunLv = starLevel(c.yun);
      var total = shanLv.v + xiangLv.v + yunLv.v;
      return {
        gua: c.gua,
        use: palaceUse[c.gua] || '',
        yun: c.yun, shan: c.shan, xiang: c.xiang,
        lv: total >= 3 ? '大吉' : (total >= 1 ? '吉' : (total >= -1 ? '平' : '凶')),
        total: total,
        shanT: shanLv.t, xiangT: xiangLv.t, yunT: yunLv.t,
        isFive: (c.yun === 5 || c.shan === 5 || c.xiang === 5)
      };
    }).sort(function (a, b) { return b.total - a.total; });

    items.push(ex.item({
      title: '九宫逐宫：哪个方位最好、哪里最该避',
      subtitle: '最好的 ' + cellRows[0].gua + '宫 · 最差的 ' + cellRows[cellRows.length - 1].gua + '宫',
      level: 'flat',
      brief: '按当运星排下来，' + cellRows[0].gua + '宫（' + cellRows[0].lv + '）最得力，' +
        cellRows[cellRows.length - 1].gua + '宫（' + cellRows[cellRows.length - 1].lv + '）最该避开。',
      why: '玄空看一宫三层：\n' +
        '· 运星——这宫中「时代」的力量\n' +
        '· 山星——这宫中「人丁、健康」的力量\n' +
        '· 向星——这宫中「财富、机会」的力量\n\n' +
        '三层叠加才知道这一宫整体如何。只报一个数字，等于只说了一成话。\n\n' +
        '九宫的完整排布（按综合吉凶排序）：\n' +
        cellRows.map(function (c) {
          return '· ' + c.gua + '宫（' + c.use + '）\n' +
            '　运' + c.yun + '（' + c.yunT + '）山' + c.shan + '（' + c.shanT + '）向' + c.xiang + '（' + c.xiangT + '）' +
            ' → ' + c.lv + (c.isFive ? '　⚠ 含五黄' : '');
        }).join('\n'),
      todo: '按吉凶落位：\n' +
        '· 最吉的三宫：' + cellRows.slice(0, 3).map(function (c) { return c.gua + '宫'; }).join('、') +
        '——主卧、书桌、沙发、收银台往这几处放。\n' +
        '· 最凶的三宫：' + cellRows.slice(-3).map(function (c) { return c.gua + '宫'; }).join('、') +
        '——卫生间、储物、少待；若已有床或灶，考虑调整。\n' +
        '· 含五黄的宫（' + (cellRows.filter(function (c) { return c.isFive; }).map(function (c) { return c.gua + '宫'; }).join('、') || '无') +
        '）宜静——不动土、不装修、不放动静大的电器。',
      caution: '这里是简化判法：以「运、山、向三层与当运的距离」定吉凶。' +
        '正统玄空还要看「山向飞星的组合」（如 1-4、2-5、8-9 各有专名与断语），' +
        '以及「替卦」、「七星打劫」等特殊格局。本盘未做到那一层，所以只能给方位级的建议。',
      more: '玄空最容易被用成「看哪个数字好」。其实单看数字没有意义——' +
        '要看三层组合，还要看它在当运的哪个位置。数字本身不说话，关系才说话。',
      source: '玄空飞星 · 运山向三层',
      ruleId: 'XUANKONG-PALACE',
      confidence: 'dispute'
    }));

    /* ===== 1.6 五黄与动土禁忌 ===== */
    if (five.length) {
      items.push(ex.item({
        title: '五黄的应对：最该避开的那一处',
        subtitle: five.map(function (c) { return c.gua + '宫'; }).join('、'),
        level: 'bad',
        brief: '五黄是玄空里最忌的一颗，代表「病、灾、意外」。这一盘它落在 ' +
          five.map(function (c) { return c.gua + '宫'; }).join('、') + '。',
        why: '五黄为什么最忌：\n' +
          '· 五行上五黄属土，居中宫，本无定向——它落在哪，哪里的「土气」就过重\n' +
          '· 土重则滞，滞则堵，堵就容易出事\n' +
          '· 玄空讲「五黄宜静不宜动」，动土、装修、敲打是最忌的\n\n' +
          '这一盘的五黄出现在：\n' +
          five.map(function (c) {
            return '· ' + c.gua + '宫（运' + c.yun + ' 山' + c.shan + ' 向' + c.xiang + '）';
          }).join('\n'),
        todo: '处理方式：\n' +
          '· 这处不要动土、不要装修、不要敲打墙面\n' +
          '· 不要放音响、跑步机、大功率电器（震动 + 声音都属「动」）\n' +
          '· 若这处是卧室，床头调开；是门口，进出时脚步轻一点\n' +
          '· 传统化解用「金」来泄五黄土气——金属摆件、铜铃（但不能响）、白灰色系\n' +
          '· 保持安静整洁，比摆任何东西都有效',
        caution: '五黄的忌讳主要在「动」和「响」。很多说法把五黄讲得极可怕（血光、大灾），' +
          '那是夸张。实际影响通常是「这处容易让人烦躁、易出小磕碰」，不是大祸。',
        more: '五黄位上堆杂物的人家很多，堆着的时候没事，一搬动就出事——' +
          '这不是玄学灵验，是「长期不动的重物移动时会闪腰」。',
        source: '玄空飞星 · 五黄廉贞',
        ruleId: 'XUANKONG-WUHUANG',
        confidence: 'common'
      }));
    }

    /* ===== 2. 元运详解 ===== */
    items.push(ex.item({
      title: '第 ' + yunStar + ' 运',
      subtitle: r.yun.startYear + '–' + r.yun.endYear,
      level: 'flat',
      brief: '现在是' + yunStar + '运，' + (STAR_MEAN[yunStar] ? STAR_MEAN[yunStar].m : '') +
          (LORE()[yunStar] ? '\n\n【当运期的特性】' + LORE()[yunStar].whenOn : '') +
          '。这一运当旺二十年。',
      why: '三元九运把时间分成九段，每段二十年，1864 年起一运。' +
        '玄空的逻辑是：当运之星最得力，退运的星力量递减，所以同一个数字在不同年代吉凶不同。',
      todo: '找 ' + yunStar + ' 落在哪一宫——那一宫是这二十年的「气口」。当运之位上做重要用途，最容易借上力。',
      caution: '元运是宏观周期，管的是趋势，不管具体的人。同一套房子，不同人住，效果也不同。',
      more: '以为「八运过去了八白就没用了」。退运之星不是废了，是力量减弱，还要结合山向组合看。',
      source: '三元九运通行分运',
      ruleId: 'XK-YUN-' + yunStar,
      confidence: 'verified'
    }));

    /* ===== 3. 山星与向星 ===== */
    items.push(ex.item({
      title: '山星 ' + r.sitPalaceStar + ' · 向星 ' + r.facePalaceStar,
      subtitle: '坐 ' + r.sit.gua + ' · 向 ' + r.facing.gua,
      level: 'flat',
      brief: '山星管人丁、健康，向星管财禄、进项。你的山星取 ' + r.sitPalaceStar +
        '、向星取 ' + r.facePalaceStar + '，分别入中飞布。',
      why: '取数方法：坐山所在的宫，看它在运星盘里是几，那个数就是山星的入中数；' +
        '向首所在的宫同理，得向星的入中数。\n' +
        '坐山在' + r.sit.gua + '宫，该宫运星为 ' + r.sitPalaceStar + '；' +
        '向首在' + r.facing.gua + '宫，该宫运星为 ' + r.facePalaceStar + '。',
      todo: (function () {
        var L = (window.Diting.xuankongLore || {}).STAR || {};
        var ms = L[r.sitPalaceStar], mf = L[r.facePalaceStar];
        var out = [];
        out.push('【坐山星 ' + r.sitPalaceStar + '】管人丁与健康');
        out.push(ms ? ms.mountain : (STAR_MEAN[r.sitPalaceStar] || {}).m || '');
        if (ms && ms.note) out.push('· ' + ms.note);
        out.push('');
        out.push('【向首星 ' + r.facePalaceStar + '】管财禄与进项');
        out.push(mf ? mf.water : (STAR_MEAN[r.facePalaceStar] || {}).m || '');
        if (mf && mf.note) out.push('· ' + mf.note);
        out.push('');
        out.push('【旺衰】');
        if (ms) out.push('山星当运：' + ms.whenOn + '　退运：' + ms.whenOff);
        if (mf) out.push('向星当运：' + mf.whenOn + '　退运：' + mf.whenOff);
        return out.join('\n');
      })(),
      caution: '山向飞星的取数规则各家略有出入，本引擎用的是通行法，未经师承确认。',
      more: '把山星和向星混着看。这两颗管的事完全不同——一个管人，一个管钱，得分开判断。',
      source: '通行取数法，待专业校对',
      ruleId: 'XK-SX',
      confidence: 'common'
    }));

    /* ===== 4. 九宫里的关键数字 ===== */
    var keyCells = r.cells.filter(function (c) {
      return c.yun === yunStar || c.yun === 5 || c.yun === 2;
    });
    if (keyCells.length) {
      items.push(ex.item({
        title: '这几宫要多看两眼',
        subtitle: '当运星与五黄二黑所在',
        level: 'flat',
        brief: keyCells.map(function (c) {
          return c.gua + '宫（运星' + c.yun + '）';
        }).join('、') + '——当运的借力，五黄二黑的避开。',
        why: keyCells.map(function (c) {
          var sm = STAR_MEAN[c.yun];
          return c.gua + '宫运星 ' + c.yun + '：' + (sm ? sm.n + '，' + sm.m : '');
        }).join('\n'),
        todo: '当运（' + yunStar + '）的宫位：做重要功能，借它的气。\n五黄、二黑的宫位：别动土、别放床，宜静。',
        caution: '这是单看运星盘的粗筛。真正判断还要看山星、向星在这一宫的配合，本版未做组合断法。',
        more: '只看一个数字定吉凶。玄空是「三星同宫」的组合判断，单星说明不了什么。',
        source: '九星白话 · 通行说法',
        ruleId: 'XK-KEY',
        confidence: 'guess'
      }));
    }

    /* ===== 5. 各宫怎么用 ===== */
    var goodCells = r.cells.filter(function (c) { return c.yun === yunStar; });
    var badCells = r.cells.filter(function (c) { return c.yun === 5 || c.yun === 2; });
    var midCells = r.cells.filter(function (c) {
      return c.yun !== yunStar && c.yun !== 5 && c.yun !== 2;
    });

    items.push(ex.item({
      title: '哪一宫该做什么',
      subtitle: '按运星给方位分工',
      level: 'flat',
      brief: '玄空不是告诉你"这房子好不好"，而是告诉你"哪个方位适合干什么"。',
      why: '每个方位的运星不同，力量也不同：\n' +
        '· 当运之星（' + yunStar + '）所在的宫，气最旺\n' +
        '· 五黄、二黑所在的宫，气最浊\n' +
        '· 其余各宫，随星性各有偏重',
      todo:
        (goodCells.length ? '【旺位】' + goodCells.map(function (c) { return c.gua + '宫'; }).join('、') +
          '\n放在这里：书桌、床头、常用座椅、财位。人常在的地方，借它的气。\n\n' : '') +
        (badCells.length ? '【忌位】' + badCells.map(function (c) { return c.gua + '宫'; }).join('、') +
          '\n别放在这里：床、灶、长期坐的位置。也别在这儿动土、砸墙、放尖锐物。\n平时保持干净通风，越静越好。\n\n' : '') +
        (midCells.length ? '【平位】' + midCells.map(function (c) {
          return c.gua + '宫（' + c.yun + '）';
        }).join('、') + '\n这些方位没有明显吉凶，按生活方便安排就行，不用刻意调。' : ''),
      caution: '这是按运星单层给的粗建议。玄空真正断事要看山星、向星与运星三者同宫的组合，本版没做那个计算。',
      more: '一看五黄就说"那间房不能住"。五黄是忌动土、忌久坐，不是忌经过。走廊、储物间放这儿没问题。',
      source: '九星性理 · 通行说法',
      ruleId: 'XK-USAGE',
      confidence: 'guess'
    }));

    /* ===== 6. 这套盘的局限 ===== */
    items.push(ex.item({
      title: '这套盘能看到什么、看不到什么',
      subtitle: '用之前先知道边界',
      level: 'flat',
      brief: '能看：时间维度上的旺衰（哪二十年、哪一年哪方得力）。看不到：具体住的人适不适合。',
      why: '玄空是「时间 + 方位」的模型，它假设人是一样的。\n' +
        '但同样一套房，甲住着顺、乙住着别扭——那是人的问题，玄空管不了。\n' +
        '要看人，得用八字、命宅匹配。',
      todo: '用玄空定「方位策略」，用八字定「人合不合适」，两个一起看才完整。',
      caution: '山向飞星的取数规则各家略有出入，本引擎用的是通行法，未经师承确认。',
      more: '把玄空当万能。它只回答"这个方位在这个时间旺不旺"，不回答"我该不该买这房"。',
      source: '玄空学理边界',
      ruleId: 'XK-LIMIT',
      confidence: 'common'
    }));

    window.Diting.insight.set(items);
  }

  T.register({
    id: 'xuankong',
    name: '玄空',
    icon: '✦',
    subtitle: '三元九运 · 山向飞星',
    order: 26,
    create: create
  });

  window.Diting.xuankong = { chart: chart, yunOf: yunOf, fly: fly, GRID: GRID };
})();
