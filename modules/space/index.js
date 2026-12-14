/*! © 2026 SeaportcyStudios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 SeaportcyStudios. All rights reserved.
 * 模块 · 空间（通用空间定向 · 八宅）
 * ============================================================
 * 核心抽象：任何空间 = 立极点 + 朝向 + 可选门位 + 一个类型
 * 房子、办公室、店铺、工位、书桌都套这个模型，八宫规则共用，关注点按类型配。
 *
 * 渲染策略：静态骨架只建一次，改数值只刷动态区域，避免拖动滑块时整块重建。
 * ============================================================
 */
(function () {
  'use strict';

  var E = window.LuopanEngine;
  var U = window.Diting.util;
  var S = window.Diting.svg;
  var T = window.Diting.registry;
  if (!E) return;

  /* ---------- 空间类型配置 ---------- */
  var SPACE_TYPES = [
    { key: 'residence', name: '住宅', icon: '🏠', spots: [
      { k: 'gate',  n: '大门',     tip: '进出的主口' },
      { k: 'bed',   n: '床／卧室', tip: '睡觉的位置' },
      { k: 'stove', n: '灶／厨房', tip: '做饭的位置' },
      { k: 'bath',  n: '卫生间',   tip: '洗漱排污' },
      { k: 'desk',  n: '书桌',     tip: '工作学习' },
      { k: 'altar', n: '神位',     tip: '供奉位置' }
    ]},
    { key: 'office', name: '办公室', icon: '🏢', spots: [
      { k: 'gate', n: '工区入口' },
      { k: 'desk', n: '办公桌' },
      { k: 'seat', n: '座位朝向' },
      { k: 'meet', n: '会议室' }
    ]},
    { key: 'shop', name: '店铺', icon: '🏪', spots: [
      { k: 'gate',    n: '店门' },
      { k: 'cash',    n: '收银台' },
      { k: 'shelf',   n: '主货架' },
      { k: 'counter', n: '柜台' }
    ]},
    { key: 'desk', name: '工位／书桌', icon: '🪑', spots: [
      { k: 'desk',   n: '桌面朝向' },
      { k: 'seat',   n: '座位' },
      { k: 'screen', n: '屏幕方向' }
    ]},
    { key: 'general', name: '其他空间', icon: '📍', spots: [
      { k: 'gate', n: '主入口' },
      { k: 'core', n: '核心位置' }
    ]},
    { key: 'land', name: '地块／园区', icon: '🗺️', spots: [
      { k: 'gate',  n: '主入口（总门）', tip: '车流人流从哪进' },
      { k: 'main',  n: '主楼／主宅',     tip: '办公或居住的主体' },
      { k: 'water', n: '水口',           tip: '水源、排水、池塘' },
      { k: 'road',  n: '主路',           tip: '内部主干道' },
      { k: 'store', n: '仓储／生产',     tip: '仓库、厂房、养殖' }
    ]}
  ];

  /* 地块专属：位置的「动/静」属性。
     动位（人车水气流经）与静位（久待、存放）对吉方凶方的要求不一样。 */
  var LAND_NATURE = {
    'gate':  { dong: true,  role: '气口',   note: '门是地块的「气口」，决定整片地的进气' },
    'road':  { dong: true,  role: '动线',   note: '主路是内部的血脉，走哪里带旺哪里' },
    'water': { dong: true,  role: '财口',   note: '水主财，来去两个方向都要看' },
    'main':  { dong: false, role: '主位',   note: '主楼是地块的「主」，宜静不宜嘈杂' },
    'store': { dong: false, role: '库藏',   note: '仓储宜静宜稳，压在厚实的方位最好' }
  };

  /* 四神方位：按坐山推出青龙白虎朱雀玄武 */
  var SISHEN = {
    '坎': { back: '玄武（北，坐后）', left: '青龙（东）', right: '白虎（西）', front: '朱雀（南）' },
    '离': { back: '玄武（南，坐后）', left: '青龙（西）', right: '白虎（东）', front: '朱雀（北）' },
    '震': { back: '玄武（东，坐后）', left: '青龙（北）', right: '白虎（南）', front: '朱雀（西）' },
    '兑': { back: '玄武（西，坐后）', left: '青龙（南）', right: '白虎（北）', front: '朱雀（东）' },
    '艮': { back: '玄武（东北，坐后）', left: '青龙（西北）', right: '白虎（东南）', front: '朱雀（西南）' },
    '巽': { back: '玄武（东南，坐后）', left: '青龙（东北）', right: '白虎（西南）', front: '朱雀（西北）' },
    '坤': { back: '玄武（西南，坐后）', left: '青龙（东南）', right: '白虎（西北）', front: '朱雀（东北）' },
    '乾': { back: '玄武（西北，坐后）', left: '青龙（西南）', right: '白虎（东北）', front: '朱雀（东南）' }
  };

  /* ---------- 白话（说人话，不是换词） ---------- */
  var PLAIN = {
    '生气': { t: '全屋最活的一处', d: '家人最常待的地方给这儿' },
    '天医': { t: '养人的方位', d: '吃饭、休养、放药箱都合适' },
    '延年': { t: '最稳当的方位', d: '睡觉、长辈房放这儿踏实' },
    '伏位': { t: '本命的方位', d: '不功不过，适合安静用' },
    '祸害': { t: '容易拌嘴的方位', d: '别久待，堆杂物倒合适' },
    '六煞': { t: '容易惹是非的方位', d: '别做主卧主桌，做储物正好' },
    '五鬼': { t: '最容易出岔子的方位', d: '别放重要东西，让它闲着最好' },
    '绝命': { t: '要避开的方位', d: '千万别在这儿摆床和灶' }
  };

  /* ---------- 状态（带本地存档） ---------- */
  var st = { type: 'residence', sit: 0, declination: 0, spots: {} };
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('space', null);
    if (!s) return;
    if (s.type) st.type = s.type;
    if (typeof s.sit === 'number') st.sit = s.sit;
    if (typeof s.declination === 'number') st.declination = s.declination;
    if (s.spots && typeof s.spots === 'object') st.spots = s.spots;
  })();

  function curType() {
    for (var i = 0; i < SPACE_TYPES.length; i++) {
      if (SPACE_TYPES[i].key === st.type) return SPACE_TYPES[i];
    }
    return SPACE_TYPES[0];
  }

  function analyze() {
    var res = E.analyze({ sitDegree: st.sit, declination: st.declination, school: 'bashi' });
    if (!res.ok) return res;

    var houseVal = E.GUA_BY_KEY[res.houseGua].value;

    res.focus = curType().spots.map(function (sp) {
      var deg = st.spots[sp.k];
      if (typeof deg !== 'number' || !isFinite(deg)) {
        return { key: sp.k, name: sp.n, tip: sp.tip || '', set: false };
      }
      var d = E.normalize(deg + st.declination);
      var g = E.guaFromDeg(d);
      var star = E.starOf(houseVal, g.value);
      return {
        key: sp.k, name: sp.n, tip: sp.tip || '', set: true,
        raw: deg, degree: U.round(d, 1),
        gua: g.key, dir: g.dir,
        star: star.name, xing: star.xing, element: star.element,
        lucky: star.lucky, rank: star.rank,
        ruleId: 'BASHI-XOR-' + (houseVal ^ g.value)
      };
    });
    return res;
  }

  /* ---------- 盘面：三层，各自不同 Z 深度 ---------- */
  function drawPan(ticks, body, core, res) {
    var cx = 240, cy = 240, rRing = 210, rOut = 196, rIn = 110, rCore = 100;

    /* ---- 层 1：刻度环（最底） ---- */
    S.clear(ticks);
    ticks.appendChild(S.el('circle', { cx: cx, cy: cy, r: rRing, fill: 'none', stroke: '#2e2822', 'stroke-width': 1 }));
    for (var i = 0; i < 24; i++) {
      var a = i * 15;
      var p1 = S.polar(cx, cy, rOut + 2, a);
      var p2 = S.polar(cx, cy, rRing, a);
      var major = (i % 3 === 0);
      ticks.appendChild(S.el('line', {
        x1: p1[0].toFixed(1), y1: p1[1].toFixed(1),
        x2: p2[0].toFixed(1), y2: p2[1].toFixed(1),
        stroke: major ? '#4a4136' : '#332d26', 'stroke-width': major ? 1.6 : 0.8
      }));
      if (i === 0 || i === 6 || i === 12 || i === 18) {
        var lp = S.polar(cx, cy, rRing + 14, a);
        ticks.appendChild(S.el('text', {
          x: lp[0].toFixed(1), y: lp[1].toFixed(1),
          fill: '#7a7168', 'font-size': '10.5', 'text-anchor': 'middle',
          'dominant-baseline': 'middle', 'font-family': 'inherit', 'font-weight': '500'
        }, i === 0 ? '北 子' : i === 6 ? '东 卯' : i === 12 ? '南 午' : '西 酉'));
      }
    }

    /* ---- 层 2：八卦扇形 + 星名（中间） ---- */
    S.clear(body);
    res.palaces.forEach(function (p) {
      var fill = p.star === '伏位' ? 'rgba(212,168,81,0.10)'
        : p.lucky ? 'rgba(79,174,138,0.13)'
        : p.rank >= 7 ? 'rgba(168,75,63,0.20)' : 'rgba(168,75,63,0.12)';
      body.appendChild(S.el('path', {
        d: S.sector(cx, cy, rOut, rIn, p.center - 22.5, p.center + 22.5),
        fill: fill, stroke: '#241f1a', 'stroke-width': 1
      }));
      var g1 = S.polar(cx, cy, 168, p.center);
      body.appendChild(S.el('text', {
        x: g1[0].toFixed(1), y: g1[1].toFixed(1), fill: '#d4a851',
        'font-size': '20', 'text-anchor': 'middle', 'dominant-baseline': 'middle',
        'font-family': 'inherit', 'font-weight': '600'
      }, p.gua));
      var s1 = S.polar(cx, cy, 136, p.center);
      var col = p.star === '伏位' ? '#c9a45e' : (p.lucky ? '#7fd3b3' : '#d08a7e');
      body.appendChild(S.el('text', {
        x: s1[0].toFixed(1), y: s1[1].toFixed(1), fill: col,
        'font-size': '12.5', 'text-anchor': 'middle', 'dominant-baseline': 'middle',
        'font-family': 'inherit'
      }, p.star));
    });

    /* ---- 层 3：中心与指针（最上） ---- */
    S.clear(core);
    core.appendChild(S.el('circle', { cx: cx, cy: cy, r: rCore, fill: '#15120f', stroke: '#332d26', 'stroke-width': 1 }));

    var sp = S.polar(cx, cy, rCore - 4, res.sit.degree);
    core.appendChild(S.el('line', {
      x1: cx, y1: cy, x2: sp[0].toFixed(1), y2: sp[1].toFixed(1),
      stroke: '#d4a851', 'stroke-width': 2.5, 'stroke-linecap': 'round'
    }));
    var fp = S.polar(cx, cy, rCore - 4, res.facing.degree);
    core.appendChild(S.el('line', {
      x1: cx, y1: cy, x2: fp[0].toFixed(1), y2: fp[1].toFixed(1),
      stroke: '#5c5348', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', 'stroke-linecap': 'round'
    }));

    /* 已填位置不再在小罗盘上画匿名圆点；下方清单已经明确标出。 */
    core.appendChild(S.el('text', {
      x: cx, y: cy - 2, fill: '#e8c87a', 'font-size': '24',
      'text-anchor': 'middle', 'font-family': 'inherit', 'font-weight': '300'
    }, res.sit.shan || '—'));
    core.appendChild(S.el('text', {
      x: cx, y: cy + 20, fill: '#6b635a', 'font-size': '10',
      'text-anchor': 'middle', 'font-family': 'inherit'
    }, '坐 ' + res.sit.degree + '°'));
    core.appendChild(S.el('circle', { cx: cx, cy: cy, r: 2.5, fill: '#d4a851' }));
  }

  /* ---------- 解读文案：每个方位都讲透 ---------- */
  var DETAIL = {
    '生气': {
      what: '八宅四吉之首，排第一。对应贪狼星，五行属木，管的是生机、进取、人气。',
      meaning: '它是全屋最「活」的位置。人的活动重心放在这儿，精神头、家里的气氛都会往上走。',
      use: '· 沙发、主位、茶台放在这儿\n· 孩子的书桌、家里活动最频繁的区域\n· 可以放绿植，木旺木，助气\n· 进门第一眼能见到它，是件好事',
      caution: '生气是吉位，但也不是堆得越满越好。东西堆死了，气不流通，好处就打了折。留出空间让它「活」。',
      story: '《八宅明镜》把贪狼星称为「生气」，取的是「生发之气」。古人认为这个方位木气最盛，草木在此长得最旺，人待着也一样。',
      more: '常见误区：有人以为生气位要「摆满」才好。其实正相反——气要流通，堆满了反而堵。留出人活动的余地，才算真用上它。'
    },
    '天医': {
      what: '八宅四吉之一，排第二。对应巨门星，五行属土，管身体的养护、饮食、健康底子。',
      meaning: '它是一个「养人」的位置。待在这儿不容易亏身体，适合吃饭、休养、养病。',
      use: '· 餐桌放这儿最合适，一家人的饮食之气从这里走\n· 家里有老人小孩，床位朝这边更稳\n· 药箱、养生壶、血压计放这儿不算错\n· 灶台落在此位为佳，叫「食禄位」',
      caution: '天医再好，也只是方位的权重，不是健康的保证。作息颠倒、饮食无度，该出问题还是出问题。方位是辅助。',
      story: '巨门星对应天医，名字取得很直白——「老天给你治病的地方」。书里说此位主医药、饮食、生养，所以老宅子常把灶和餐桌安在这儿。',
      more: '常见误区：以为睡了天医位就不会生病。方位只是权重，作息、饮食、心情才是大头。它帮你，但不替你。'
    },
    '延年': {
      what: '八宅四吉之一，排第三。对应武曲星，五行属金，管长久、和顺、人际之间的稳定。',
      meaning: '它让「关系」不容易出岔子。夫妻相处、跟长辈同住、家人之间的磨合，放在这里更稳。',
      use: '· 主卧首选，夫妻房放这儿最合适\n· 长辈房也适合，老人住着心安\n· 会客、谈事情的位置，坐这儿不容易起争执\n· 家人常聚的客厅主位',
      caution: '延年偏静，适合稳定关系的场所。别把它当健身房、孩子的游戏区，那不是它的长项。',
      story: '武曲星对应延年，取「延长」之意。古人看重的是家庭关系的长久和顺，所以把夫妻房、长辈房放在这里——图的是「处得久」。',
      more: '常见误区：把延年当「万能吉位」，什么功能都往这儿塞。它擅长的是「稳」，不是「旺」。要旺，看生气。'
    },
    '伏位': {
      what: '八宅四吉之一，排第四。对应辅弼星，五行属木，就是房子本身坐向对应的那个方位。',
      meaning: '它不加分，也不减分——是整盘的中性基准线，也就是「本命位」。',
      use: '· 书房、储物、安静的角落都行\n· 放什么都可以，不用太讲究\n· 想不出往哪放的东西，放这儿不亏',
      caution: '别指望它带旺，也不必担心它出问题。真正要留意的是生气和绝命两头，伏位是中间地带。',
      story: '辅弼星对应伏位，就是房子坐山本身那个方位。八宅以坐定宅，所以它是整盘的「基准线」——所有吉凶都是相对它算出来的。',
      more: '常见误区：把伏位当吉位供着。它不加分，用处在于「不扣分」——把不重要的功能放这儿，最划算。'
    },
    '祸害': {
      what: '八宅四凶之一，是四凶里最轻的一个。对应禄存星，五行属土，管小磕碰、小口角。',
      meaning: '它带来的是「小麻烦」——拌两句嘴、磕一下碰一下、东西找不着。不至于伤筋动骨，但会烦人。',
      use: '· 储物间、杂物柜、过道这类不用人久待的地方\n· 阳台、楼梯间\n· 需要「占个位置」但又不想浪费好方位的地方',
      caution: '别把床和办公桌放这儿。已经放了的话，能挪就挪；挪不动就收拾干净、多通风，影响会小很多。',
      story: '禄存星对应祸害，取「小祸」之意。古人分得很细：祸害是小磕碰，绝命才是大凶，中间还隔着六煞和五鬼。',
      more: '常见误区：一听「凶位」就慌。祸害是四凶里最轻的，做储物间完全没问题，不必大动干戈。'
    },
    '六煞': {
      what: '八宅四凶之一。对应文曲星，五行属水，管是非、纠缠、人情上的麻烦。',
      meaning: '它容易让人「心烦」——不是出大事，是琐事缠身、人际关系扯不清、总有人找麻烦。',
      use: '· 卫生间、洗衣区、储藏室最合适\n· 它只要被「占着」就行，不需要人待\n· 走廊尽头、设备角落',
      caution: '主卧和办公桌别放这儿。已经放了的，至少别让床头朝它——头朝哪儿，睡的就是哪儿的氣。',
      story: '文曲星对应六煞，主是非和文书上的纠缠。古人说此位「易招口舌」，指的是人情往来上的麻烦，不是灾祸。',
      more: '常见误区：以为六煞会「破财」。它主的是人事纠缠，不是财。真要论财，得看财位与门。'
    },
    '五鬼': {
      what: '八宅四凶之一，凶性仅次于绝命。对应廉贞星，五行属火，管意外、口舌、躁动不安。',
      meaning: '它容易出「突然的事」——争执、意外、心浮气躁睡不好。是那种会让人后悔放错了的位置。',
      use: '· 设备间、储物、堆放杂物\n· 让它空着、闲着，就是最好的处理\n· 确实要用，只放不常动的死物',
      caution: '别拿它当卧室、书房、厨房——这三样最怕这个方位。尤其卧室，睡在五鬼位容易心神不宁。',
      story: '廉贞星对应五鬼，火性最烈。古人把它排在绝命之下、六煞之上，属于「真会出事」的那一档，不是吓唬人。',
      more: '常见误区：把五鬼位当普通方位随便用。它最怕「人久待」——卧室、书房、厨房，三样都别放。'
    },
    '绝命': {
      what: '八宅四凶之首，凶性最重。对应破军星，五行属金，主耗损、离散、久病。',
      meaning: '它是八个方位里最不利的一个。不是说住这儿就会出事，而是「最不该把重要东西放在这儿」。',
      use: '· 只能做通道、储藏、堆放\n· 别在这里安排任何「人要长时间用」的功能\n· 实在避不开，就让它保持整洁、少待',
      caution: '床、灶、书桌三样最忌讳。如果已经占了，优先换位置——是换，不是琢磨怎么化解。化解是下策，换个地方是上策。',
      story: '破军星对应绝命，是八宅里凶性最重的一位。「绝命」二字不是咒人，是形容这个方位的气最损人、最耗人。',
      more: '常见误区：到处找「化解物」来镇。其实最有效的处理是换位置——成本最低、效果最好。化解是实在没办法时的下策。'
    }
  };

  /* ---------- 关注点结果：主功能区只留结论 ---------- */
  function spotResultHtml(f) {
    if (!f.set) return '';
    var plain = PLAIN[f.star] || { t: f.star, d: '' };
    var cls = f.star === '伏位' ? 'flat' : (f.lucky ? 'good' : 'bad');
    var lab = f.star === '伏位' ? '平' : (f.lucky ? '吉' : '凶');
    return '<div class="spot-res">' +
      '<span class="tag ' + cls + '">' + lab + '</span> ' +
      '<b>' + f.star + '</b> <span class="muted">' + f.gua + '宫 · ' + f.dir + ' · ' + f.degree + '°</span>' +
      '<div class="plain">' + plain.t + '</div>' +
      '<span class="spot-more" data-open="' + f.key + '">查看解读 →</span>' +
    '</div>';
  }

  /* ---------- 关注点列表（换类型时重建） ---------- */
  function buildSpots(container) {
    var type = curType();
    container.innerHTML = type.spots.map(function (sp) {
      return '<div class="spot-row" data-k="' + sp.k + '">' +
        '<div class="spot-name">' + sp.n + (sp.tip ? '<small>' + sp.tip + '</small>' : '') + '</div>' +
        '<input type="number" class="spot-deg" data-k="' + sp.k + '" ' +
          'placeholder="度数" min="0" max="359" step="1" value="' +
          (typeof st.spots[sp.k] === 'number' ? st.spots[sp.k] : '') + '">' +
        '<div class="spot-body"></div>' +
      '</div>';
    }).join('');

    container.querySelectorAll('.spot-deg').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var v = parseFloat(this.value);
        var k = this.getAttribute('data-k');
        if (this.value.trim() === '' || !isFinite(v)) delete st.spots[k];
        else st.spots[k] = v;
        refresh(container.closest('.mod'));
      });
    });
  }

  /* ---------- 生成解读（推送右侧栏 / 抽屉） ---------- */
  /* 问题的紧迫度：数字越大越该先处理 */
  var URGENT = {
    '绝命': { level: 4, brief: '八宅里最凶的一个方位', act: '床、灶、书桌三样，一样都别放这儿。已经在的，优先换位置——是换，不是想办法化解。' },
    '五鬼': { level: 3, brief: '全屋最躁动的位置，主意外和口舌', act: '别当卧室、书房、厨房。能腾空就腾空，腾不了就只放东西、不待人。' },
    '六煞': { level: 2, brief: '容易招是非、惹人情上的麻烦', act: '别做主卧和办公桌。已经放了的，至少别让床头朝它。' },
    '祸害': { level: 1, brief: '小磕碰、小口角，程度轻', act: '不用太紧张。别让人长时间待着就行，做储物正合适。' }
  };

  /* 好位置的具体用法：按位置类型给，不能一律按星套 */
  function goodUse(f) {
    if (f.key === 'gate') return '门口保持通畅，别堆鞋堆杂物';
    if (f.key === 'bed') return '睡这儿踏实';
    if (f.key === 'stove') return '做饭顺，家里饮食之气好';
    if (f.key === 'desk') return '工作学习放这儿，思路清';
    if (f.key === 'bath') return '方位不差，正常使用即可';
    if (f.key === 'seat') return '坐着做事顺';
    if (f.key === 'cash') return '收银台放这儿气场顺';
    if (f.key === 'shelf') return '主货架放这儿聚气';
    return GOODUSE[f.star] || '保持现状即可';
  }

  /**
   * 生成解读
   * 视角是「诊断」，不是「字典」：
   * 先说这套房子怎么样，再按紧迫度说该动哪儿、怎么动，
   * 最后把已经不错的地方带过。不逐条复述功能区已有的星名方位。
   */
  /* ---------- 地块专属解读：四神、动静、水口 ---------- */
  function appendLandInsight(items, res, ex) {
    var sitGua = res.sit.gua;
    var ss = SISHEN[sitGua];
    var P = {};
    res.palaces.forEach(function (p) { P[p.gua] = p; });

    /* 1. 四神格局 */
    if (ss) {
      items.push(ex.item({
        title: '四神格局',
        subtitle: '左青龙 · 右白虎 · 前朱雀 · 后玄武',
        level: 'flat',
        brief: '以坐' + res.sit.shan + '山为准：' +
          '背后是' + ss.back + '，左手是' + ss.left + '，右手是' + ss.right + '，前面是' + ss.front + '。',
        why: '四神是形势派的骨架，看的是地块四周的高低与开合：\n' +
          '· 后玄武：宜有靠（山、高地、成排建筑），主根基稳\n' +
          '· 前朱雀：宜开阔（广场、水面、低地），主前程与纳气\n' +
          '· 左青龙：宜略高，主贵人、男丁、事业\n' +
          '· 右白虎：宜略低，主财库、女眷；太高则主压制\n' +
          '「不怕青龙高万丈，就怕白虎抬头望」——宁可左边强，不要右边强。',
        todo: '实地对一遍：\n' +
          '· ' + ss.back + '有没有靠？没有就得靠建筑或围墙补\n' +
          '· ' + ss.front + '开不开阔？被高楼压住要留意\n' +
          '· ' + ss.left + '与' + ss.right + '哪边高？右边高于左边要减缓',
        caution: '四神要现场看地形。我这里只能按坐向推出方向，具体高低开合我没有任何地形数据。',
        more: '以为四神是抽象概念。它就是"背后有靠、前面开阔、左边稍高、右边稍低"，跟你选房子看的是一样的东西。',
        source: '形势派四神砂法',
        ruleId: 'SP-SISHEN',
        confidence: 'common'
      }));
    }

    /* 2. 动静分区 */
    var filled = (res.focus || []).filter(function (s) { return s.set && s.gua; });
    if (filled.length) {
      var dongList = [], jingList = [];
      filled.forEach(function (s) {
        var nat = LAND_NATURE[s.key];
        if (!nat) return;
        var p = P[s.gua];
        if (!p) return;
        var row = { name: s.name, gua: p.gua, star: p.star, lucky: p.lucky, role: nat.role };
        if (nat.dong) dongList.push(row); else jingList.push(row);
      });

      if (dongList.length || jingList.length) {
        items.push(ex.item({
          title: '动静分区',
          subtitle: '门路水属动，楼仓属静',
          level: 'flat',
          brief: '地块和房子最大的不同：不是「这个方位好不好」，而是「这个方位该动还是该静」。',
          why: '动位（门、路、水）每天都有人车水流过，气是活的；\n' +
            '静位（主楼、仓储）人久待或长期存放，气要稳。\n' +
            '· 动位落在吉方：气来得顺，越走越旺\n' +
            '· 动位落在凶方：浊气直冲，反而把凶气带活\n' +
            '· 静位落在吉方：稳得住，久居得利\n' +
            '· 静位落在凶方：不动则无事，一动就出问题',
          todo:
            (dongList.length ? '【动位】\n' + dongList.map(function (r) {
              return '· ' + r.name + ' 在 ' + r.gua + '宫（' + r.star + '）——' +
                (r.lucky ? '气口顺，人流带旺' : '动位在凶方，人流会把浊气带起来，尽量改道或加隔断');
            }).join('\n') + '\n\n' : '') +
            (jingList.length ? '【静位】\n' + jingList.map(function (r) {
              return '· ' + r.name + ' 在 ' + r.gua + '宫（' + r.star + '）——' +
                (r.lucky ? '稳当，适合久用' : '压在凶方，宜少动、少改、保持干净');
            }).join('\n') : ''),
          caution: '动静判断是形势派与八宅的合用，各家侧重不同。这里只给方向，不作断语。',
          more: '把地块当大房子，用室内的「门床灶」标准去套。地块要先分动静，再谈吉凶。',
          source: '形势理气合用',
          ruleId: 'SP-DONGJING',
          confidence: 'guess'
        }));
      }
    }

    /* 3. 水口 */
    var waterSpot = (res.focus || []).filter(function (s) { return s.key === 'water'; })[0];
    var waterPalace = waterSpot && waterSpot.gua ? P[waterSpot.gua] : null;
    items.push(ex.item({
      title: '水口：财从哪来、往哪去',
      subtitle: waterPalace ? ('水在 ' + waterPalace.gua + '宫 · ' + waterPalace.star) : '还没标水的位置',
      level: 'flat',
      brief: '水主财，但水要分「来水」和「去水」两头看，不能只看一个点。',
      why: '传统上把水来的方向叫「天门」，水去的方向叫「地户」。\n' +
        '· 天门宜开：来水方开阔、气能进\n' +
        '· 地户宜闭：去水方收得住、不直泄\n' +
        '「山管人丁水管财」——所以地块的水比室内讲究得多。\n' +
        '另外「水宜在吉方来、凶方去」：好气从吉位进来，浊气从凶位排走。',
      todo: waterPalace
        ? '水目前在 ' + waterPalace.gua + '宫（' + waterPalace.star + '，' +
          (waterPalace.lucky ? '吉方' : '凶方') + '）。\n' +
          (waterPalace.lucky
            ? '吉方有水是好事——但要确认它是「来水」还是「去水」。来水在此为佳，去水在此则财易泄。'
            : '凶方有水要分情况：若是排水、去水，反而合适（浊气从凶位走）；若是主水源，就要留意。')
        : '先在地块上标出水的位置，再判断。',
      caution: '水口的吉凶要结合水流方向，光有方位不够。我这里拿不到水流方向。',
      more: '看到"水主财"就往院里挖水池。水放错位置（比如直冲大门、或从吉方流走）比没有更糟。',
      source: '三合水法通例',
      ruleId: 'SP-WATER',
      confidence: 'guess'
    }));

    /* 4. 这块地做不了什么 */
    items.push(ex.item({
      title: '这块地我算不了什么',
      subtitle: '边界要说清楚',
      level: 'flat',
      brief: '我能算方位与理气。地形、山水、周边，我看不到。',
      why: '大范围地块的真正关键，八成在形势：\n' +
        '· 来龙：背后地势从哪来、连不连\n' +
        '· 明堂：前面够不够开阔\n' +
        '· 朝案：对面的山或建筑是什么形状\n' +
        '· 水口：水从哪进、从哪出、缓不缓\n' +
        '· 周边：高压线、坟场、垃圾站、反弓路\n' +
        '这些要么实地走，要么看地形图和卫星图。我只有你输入的坐向。',
      todo: '用之前先做这一步：\n' +
        '1. 在地块中心站定，用手机读向或罗盘定主入口/主楼朝向\n' +
        '2. 绕地块走一圈，记下四周高低与遮挡\n' +
        '3. 把本模块的八宫分区当「骨架」，用实地观察去填「血肉」\n' +
        '两者对不上时，**以实地为准**。',
      caution: '别把这套当"地块风水评估"。它只做了理气分区，形势那部分是空的。',
      more: '以为软件能替代实地看地。地块越大，形势权重越高，理气只占一小半。',
      source: '形势派与理气派的分工',
      ruleId: 'SP-LAND-LIMIT',
      confidence: 'common'
    }));
  }

  function buildInsight(res) {
    if (!window.Diting.explain) return;
    var ex = window.Diting.explain;
    var items = [];
    var used = (res.focus || []).filter(function (f) { return f.set; });

    var problems = used.filter(function (f) { return !f.lucky && f.star !== '伏位'; })
      .sort(function (a, b) {
        return (URGENT[b.star] ? URGENT[b.star].level : 0) - (URGENT[a.star] ? URGENT[a.star].level : 0);
      });
    var goods = used.filter(function (f) { return f.lucky || f.star === '伏位'; });

    var best = res.palaces.filter(function (p) { return p.star === '生气'; })[0];
    var worst = res.palaces.filter(function (p) { return p.star === '绝命'; })[0];
    var goodCount = res.palaces.filter(function (p) { return p.lucky && p.star !== '伏位'; }).length;
    var badCount = res.palaces.filter(function (p) { return !p.lucky; }).length;

    /* ===== 1. 综合：先给整体判断 ===== */
    var headline, points = [], advice;

    if (!used.length) {
      headline = '这套地方坐' + (res.sit.shan || '—') + '向' + (res.facing.shan || '—') +
        '，八个方位里 ' + goodCount + ' 个是好的、' + badCount + ' 个要避开。';
      if (best) {
        var _sl = (window.Diting.spaceLore || {}).SCENE_USE || {};
        var _su = _sl['生气'] && _sl['生气'][st.type]
          ? _sl['生气'][st.type].split('\n')[0].replace(/^·\s*/, '')
          : '沙发、书桌';
        points.push({ text: '最好的在' + best.dir + '（生气位）——最该「活」起来的位置，' + _su + '往那儿放。' });
      }
      if (worst) points.push({ text: '最该避开的是' + worst.dir + '（绝命位）——床、灶、书桌三样都别往那儿摆。' });
      points.push({ text: '现在还看不出你家的具体情况。把门、床、灶的方位填进去，就能看出该动哪一处。' });
      advice = '先量准朝向，再逐个填位置。填完这里会给针对你家的判断，而不是泛泛的方位说明。';
    } else {
      var top = problems[0];
      if (!problems.length) {
        headline = '你标的 ' + used.length + ' 处位置都落在好方位上，这套房子的格局是顺的。';
        points.push({ text: '没有需要改的地方——这在八宅里算难得，很多人家的床或灶都会落在凶位上。' });
        if (best) points.push({ text: '还有余力的话，把活动重心往' + best.dir + '（生气位）挪，是最好的加分动作。' });
      } else {
        headline = '你标的 ' + used.length + ' 处里，' + problems.length + ' 处需要处理，最要紧的是' +
          top.name + '——它在' + top.dir + '，' + URGENT[top.star].brief + '。';
        if (worst) {
          points.push({ text: '全屋最该避开的是' + worst.dir + '（绝命位）。' +
            (top.dir === worst.dir ? '你的' + top.name + '正好在那儿，排第一优先。' : '你的' + top.name + '不在那儿，先松一口气。') });
        }
        points.push({
          text: '需要处理的按轻重排：' + problems.map(function (f, i) {
            return (i + 1) + '. ' + f.name + '在' + f.dir + '（' + f.star + '）';
          }).join('；') + '。'
        });
        if (goods.length) {
          points.push({ text: '另外 ' + goods.map(function (f) { return f.name; }).join('、') + ' 的位置是好的，不用动。' });
        }
      }
      advice = problems.length
        ? '先动排第一的那处。方位是权重，不是判决——挪不了就减损（少待、保持整洁、多通风），比硬扛着强。'
        : '保持现状即可。想再优化，把最常待的位置往生气位挪。';
    }

    items.push(ex.summary({
      headline: headline,
      points: points,
      advice: advice,
      confidence: 'verified'
    }));

    /* ===== 1.5 逐方位布局：八个方位各自该干什么 ===== */
    var LORE_JI = (window.Diting.spaceLore || {}).JIFANG || {};
    var LORE_HJ = (window.Diting.spaceLore || {}).HUAJIE || {};

    var goodPalaces = res.palaces.filter(function (p) {
      return p.lucky || p.star === '伏位';
    }).sort(function (a, b) {
      var rank = { '生气': 1, '延年': 2, '天医': 3, '伏位': 4 };
      return (rank[a.star] || 9) - (rank[b.star] || 9);
    });

    if (goodPalaces.length) {
      items.push(ex.item({
        title: '吉方的用法：别让好位置空着',
        subtitle: goodPalaces.length + ' 个吉位 · ' + st.type,
        level: 'good',
        brief: '这套地方有 ' + goodPalaces.length + ' 个吉位：' +
          goodPalaces.map(function (p) { return p.dir + '（' + p.star + '）'; }).join('、') + '。',
        why: '八宅的吉位不是「摆着就好」，是要真的用起来才有作用。\n' +
          '一个人每天待的位置就那么几处——床、桌、灶、沙发。' +
          '如果这些关键位置全落在凶方，吉方空着也没用。\n\n' +
          goodPalaces.map(function (p) {
            var j = LORE_JI[p.star];
            return '【' + p.star + ' · ' + p.dir + '】\n' +
              (j ? j.how + '\n' + j.do + '\n' + j.warn : '');
          }).join('\n\n'),
        todo: '按优先级排：\n' +
          (goodPalaces[0] ? '1. 先把' + goodPalaces[0].dir + '（' + goodPalaces[0].star + '）用起来——放床或放桌，这是最该优先的。\n' : '') +
          (goodPalaces[1] ? '2. 其次' + goodPalaces[1].dir + '（' + goodPalaces[1].star + '）。\n' : '') +
          (goodPalaces[2] ? '3. ' + goodPalaces[2].dir + '（' + goodPalaces[2].star + '）可以做次要用途。\n' : '') +
          '\n关键判断：你现在睡觉、办公、吃饭的位置，有几个落在这些方位上？' +
          '一个都没有，就先动其中最容易动的那一个。',
        caution: '八宅的吉凶是按「坐向」算的，坐向一变，八方的吉凶全变。' +
          '所以第一步量准朝向，比后面所有操作都重要。朝向错 15 度以上，这套判断就不成立了。',
        more: '以为吉方放个摆件就能旺。八宅讲的是「人待在哪里」，不是「摆什么」。' +
          '你在生气位躺一天，比在绝命位摆十件风水物有用。',
        source: '《八宅明镜》· 东西四宅吉凶方位',
        ruleId: 'SPACE-JIFANG',
        confidence: 'common'
      }));
    }

    /* ===== 1.6 凶方化解：挪不掉怎么减损 ===== */
    var badPalaces = res.palaces.filter(function (p) {
      return !p.lucky && p.star !== '伏位';
    }).sort(function (a, b) {
      var rank = { '绝命': 1, '五鬼': 2, '六煞': 3, '祸害': 4 };
      return (rank[a.star] || 9) - (rank[b.star] || 9);
    });

    if (badPalaces.length) {
      items.push(ex.item({
        title: '凶方的化解：挪不动就泄掉它',
        subtitle: badPalaces.length + ' 个凶位 · 泄化解',
        level: 'flat',
        brief: '这套地方有 ' + badPalaces.length + ' 个凶位：' +
          badPalaces.map(function (p) { return p.dir + '（' + p.star + '）'; }).join('、') + '。',
        why: '八宅化解的思路不是「摆个法器压住它」，而是五行上的「泄」：\n' +
          '凶星五行过盛，用能泄它的那一行去疏导——把力量引走，比硬克更稳。\n' +
          '硬碰（比如用镜子反、用刀剑镇）往往越弄越乱，因为它增加的是对抗。\n\n' +
          badPalaces.map(function (p) {
            var h = LORE_HJ[p.star];
            if (!h) return '';
            return '【' + p.star + '（属' + h.wx + '）· ' + p.dir + '】\n' +
              '原理：' + h.logic + '\n怎么化：\n' + h.do + '\n忌：\n' + h.dont + '\n' + h.note;
          }).join('\n\n'),
        todo: '按轻重处理：\n' +
          badPalaces.map(function (p, i) {
            return (i + 1) + '. ' + p.dir + '（' + p.star + '）——' +
              (i === 0 ? '最优先，先把这里的关键物挪走或按上面化解。' : '其次。');
          }).join('\n') +
          '\n\n如果实在挪不了（比如承重墙、管道固定）：\n' +
          '· 减少停留时间比摆什么都有效\n· 保持整洁、通风、光线充足——这三件事是所有化解的地基\n' +
          '· 把「重要的活动」移到吉方去，比试图改造凶方更实际',
        caution: '风水化解没有「立竿见影」这回事。任何承诺「三天见效」的说法都不可信。' +
          '这里的化解手法是让人在这个空间里待得更舒服，不是改变命运。',
        more: '花大钱请人摆风水阵，不如先把自己家的朝向量准、把凶位的东西挪开。' +
          '前者是买心安，后者是真改善。',
        source: '八宅派 · 五行泄化法',
        ruleId: 'SPACE-HUAJIE',
        confidence: 'common'
      }));
    }

    /* ===== 2. 逐条详解：每个已填位置都讲透 ===== */
    var LORE_SCENE = (window.Diting.spaceLore || {}).SCENE_USE || {};
    var LORE_LABEL = (window.Diting.spaceLore || {}).SCENE_LABEL || {};
    var scene = st.type;
    var sceneName = LORE_LABEL[scene] || '这个空间';

    used.forEach(function (f) {
      var d = DETAIL[f.star] || { what: '', meaning: '', use: '', caution: '' };
      var sceneUse = LORE_SCENE[f.star] ? LORE_SCENE[f.star][scene] : null;

      items.push(ex.item({
        title: f.star + ' · ' + f.name,
        subtitle: f.gua + '宫 · ' + f.dir + ' ' + f.degree + '°',
        level: f.star === '伏位' ? 'flat' : (f.lucky ? 'good' : 'bad'),
        brief: d.meaning,
        why: d.what,
        todo: sceneUse
          ? '【' + f.star + '在' + sceneName + '里该放什么】\n' + sceneUse
          : d.use,
        caution: d.caution,
        story: d.story,
        more: d.more,
        source: '八宅九星 · 《八宅明镜·大游年歌》',
        ruleId: f.ruleId,
        confidence: 'verified'
      }));
    });

    /* ===== 3. 其余方位速览：没填的也标出来 ===== */
    var rest = res.palaces.filter(function (p) {
      return !used.some(function (u) { return u.gua === p.gua; });
    });
    if (rest.length) {
      items.push(ex.item({
        title: '其余 ' + rest.length + ' 个方位',
        subtitle: '没填位置的，也一并标出来',
        level: 'flat',
        brief: rest.map(function (p) {
          var pl = PLAIN[p.star] || { t: p.star };
          return p.gua + '宫（' + p.dir + '）· ' + p.star + ' · ' + pl.t;
        }).join('\n'),
        why: '这 ' + rest.length + ' 个方位你没标位置，列出供参考——将来添置家具时可以用上。',
        todo: '',
        caution: '',
        source: '八宅九星 · 大游年歌',
        ruleId: '',
        confidence: 'verified'
      }));
    }

    /* 一个位置都没填时，给一张"该怎么用这张盘"的说明，别让解读空着 */
    if (!res.spots || !res.spots.length) {
      var best = res.palaces.filter(function (p) { return p.star === '生气' || p.star === '天医' || p.star === '延年'; });
      var worst = res.palaces.filter(function (p) { return p.rank >= 6; });
      items.push(ex.item({
        title: '还没标位置，先这样用',
        subtitle: '盘已经排好了，等你的家具',
        level: 'flat',
        brief: '八宫已经算出来了。你在下面填几个关键位置，解读会立刻具体起来。',
        why: '八宅的用法是「先定坐向，再看每个方位是什么星，最后把功能放进去」。\n' +
          '现在前两步已经完成，就差最后一步——告诉它门在哪、床在哪。',
        todo: '【先填这几个，最有用】\n' +
          '· 大门——决定进门的气，最重要\n' +
          '· 床——一躺八小时，影响最大\n' +
          '· 灶——管饮食与家运\n' +
          '（其他常待的位置可选）\n\n' +
          '【现在就能看的】\n' +
          (best.length ? '· 好方位：' + best.map(function (p) {
            return p.gua + '宫（' + p.dir + '·' + p.star + '）';
          }).join('、') + '——重要功能优先往这几处放\n' : '') +
          (worst.length ? '· 需避开：' + worst.map(function (p) {
            return p.gua + '宫（' + p.dir + '·' + p.star + '）';
          }).join('、') + '——别放床和灶' : ''),
        caution: '没填位置也能看方位吉凶，但拿不到"哪一处该先动"的排序。',
        more: '一上来就纠结方位好不好。八宅真正管用的是"把对的东西放在对的位置"，光看吉凶不动布局，等于没看。',
        source: '八宅实用次第',
        ruleId: 'SP-GUIDE',
        confidence: 'common'
      }));
    }

    /* 地块类型走专属解读 */
    if (st.type === 'land') appendLandInsight(items, res, ex);

    if (window.Diting.insight) window.Diting.insight.set(items);
  }

  /* ---------- 刷新动态区域 ---------- */
  function refresh(root) {
    var res = analyze();
    if (!res.ok) return;

    var degEl = root.querySelector('.deg-val');
    if (window.Diting.util && window.Diting.util.setNum) window.Diting.util.setNum(degEl, res.sit.degree);
    else degEl.textContent = res.sit.degree;
    root.querySelector('.loc').innerHTML =
      '坐 <b>' + (res.sit.shan || '—') + '山</b>' +
      '<span class="gua">' + res.sit.gua + '</span>（' + res.sit.dir + '） · ' +
      '向 <b>' + (res.facing.shan || '—') + '山</b>（' + res.facing.dir + '）' +
      ' <span style="color:#4a4339;font-size:12px">· ' + res.reference.frame + '</span>';

    drawPan(
      root.querySelector('#sp-pan-ticks'),
      root.querySelector('#sp-pan-body'),
      root.querySelector('#sp-pan-core'),
      res
    );

    // 关注点结果（结构不动，只刷 body）
    res.focus.forEach(function (f) {
      var row = root.querySelector('.spot-row[data-k="' + f.key + '"]');
      if (!row) return;
      row.querySelector('.spot-body').innerHTML = spotResultHtml(f);
    });

    root.querySelector('.palace-body').innerHTML = res.palaces.map(function (p) {
      var cls = p.star === '伏位' ? 'flat' : (p.lucky ? 'good' : 'bad');
      var lab = p.star === '伏位' ? '平' : (p.lucky ? '吉' : '凶');
      return '<tr><td><span class="g">' + p.gua + '</span> <span class="d">' + p.dir + '</span></td>' +
        '<td>' + p.star + ' <span class="d">' + p.xing + '</span></td>' +
        '<td><span class="tag ' + cls + '">' + lab + '</span></td>' +
        '<td class="d">' + p.element + '</td></tr>';
    }).join('');

    root.querySelector('.cite-body').innerHTML = res.citations.map(function (c) {
      return '<p style="margin:0 0 10px"><b style="color:#d4a851">' + c.id + '</b><br>' + c.text +
        '<br><span style="color:#6b635a">出处：' + c.source + '</span></p>';
    }).join('') +
      '<p style="margin:0;color:#6b635a">类型「' + curType().name + '」决定关注点清单；' +
      '八宫算法对所有类型相同。白话为通行说法，待专业校对。</p>';

    buildInsight(res);
    if (window.Diting.store) window.Diting.store.set('space', st);
  }

  /* ---------- 挂载 ---------- */
  function create(el) {
    var compassStop = null; /* 手动拖角度/点预置时先停掉持续读向 */
    var chips = SPACE_TYPES.map(function (t) {
      return '<button class="chip' + (t.key === st.type ? ' on' : '') + '" data-type="' + t.key + '">' +
        t.name + '</button>';
    }).join('');

    var PRESETS = [
      { k: '乾', d: '西北', c: 315 }, { k: '坎', d: '北', c: 0 },
      { k: '艮', d: '东北', c: 45 }, { k: '震', d: '东', c: 90 },
      { k: '巽', d: '东南', c: 135 }, { k: '离', d: '南', c: 180 },
      { k: '坤', d: '西南', c: 225 }, { k: '兑', d: '西', c: 270 }
    ];
    var presetHtml = PRESETS.map(function (p) {
      return '<button data-deg="' + p.c + '"><b>' + p.k + '</b><i>' + p.d + '</i></button>';
    }).join('');

    el.innerHTML =
      '<div class="mod">' +
        '<div class="chips">' + chips + '</div>' +

        '<div class="block">' +
          '<p class="block-title">第 1 步 · 定朝向</p>' +
          '<div class="reading">' +
            '<div class="deg"><span class="deg-val">' + st.sit + '</span><span>°</span></div>' +
            '<div class="loc"></div>' +
          '</div>' +
          '<input type="range" class="sit-range" min="0" max="359.5" step="0.5" value="' + st.sit + '">' +
          '<div class="presets">' + presetHtml + '</div>' +
          '<button class="btn compass-btn" style="margin-top:14px">📱 用手机读向</button>' +
          '<p class="hint">站在空间中心，面朝主要出入口方向（向），坐山自动倒推。</p>' +
        '</div>' +

        '<div class="card card--hero">' +
          '<div class="pan-stack">' +
            '<svg class="pan pan-ticks" id="sp-pan-ticks" viewBox="0 0 480 480"></svg>' +
            '<svg class="pan pan-body" id="sp-pan-body" viewBox="0 0 480 480"></svg>' +
            '<svg class="pan pan-core" id="sp-pan-core" viewBox="0 0 480 480"></svg>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<p class="card-title">第 2 步 · 逐个位置检查</p>' +
          '<p class="hint" style="margin:-6px 0 12px">填该位置所在方位度数，留空跳过。清单随空间类型变化。</p>' +
          '<div class="spots"></div>' +
        '</div>' +

        '<div class="card">' +
          '<p class="card-title">八宫总览</p>' +
          '<table class="grid-table"><thead><tr>' +
            '<th style="width:26%">宫位</th><th style="width:32%">九星</th>' +
            '<th style="width:22%">吉凶</th><th style="width:20%">五行</th>' +
          '</tr></thead><tbody class="palace-body"></tbody></table>' +
        '</div>' +

        '<div class="card">' +
          '<p class="card-title">设置</p>' +
          '<div class="row"><label>磁偏角<small>东偏为正，0 = 按磁北，填当地值 = 校正真北</small></label>' +
            '<input type="number" class="decl-input" value="' + st.declination + '" step="0.1" min="-30" max="30"></div>' +
        '</div>' +

        '<details class="card"><summary>规则依据</summary><div class="body cite-body"></div></details>' +
      '</div>';

    // --- 事件（只绑一次）---
    el.querySelector('.chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      st.type = b.getAttribute('data-type');
      st.spots = {};
      el.querySelectorAll('.chip').forEach(function (c) {
        c.classList.toggle('on', c.getAttribute('data-type') === st.type);
      });
      buildSpots(el.querySelector('.spots'));
      refresh(el);
    });

    el.querySelector('.sit-range').addEventListener('input', function () {
      st.sit = parseFloat(this.value);
      refresh(el);
    });

    el.querySelector('.decl-input').addEventListener('change', function () {
      var v = parseFloat(this.value);
      // 磁偏角全球范围约 -30°～+30°，超出必然是误输，夹住
      v = Math.max(-30, Math.min(30, isFinite(v) ? v : 0));
      this.value = v;
      st.declination = v;
      refresh(el);
    });

    el.querySelector('.presets').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      /* 点预置角度时先退出持续读向，避免卡死读数把手动值拖回去。 */
      if (compassStop) compassStop();
      st.sit = parseFloat(b.getAttribute('data-deg'));
      el.querySelector('.sit-range').value = st.sit;
    if (window.Diting.syncRangeFill) window.Diting.syncRangeFill(el.querySelector('.sit-range, [type=range]'));
      refresh(el);
    });

    /* 手动拖滑块也先停止持续读向；程序写入 range.value 不会触发 pointerdown。 */
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
      el.addEventListener(ev, function (e) {
        if (e.target && e.target.matches && e.target.matches('input[type=range]')) {
          if (compassStop) compassStop();
        }
      }, true);
    });

    // 点「查看解读」→ 打开解读栏（移动端抽屉 / PC 右栏）
    el.addEventListener('click', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('spot-more')) {
        if (window.Diting.insight) window.Diting.insight.open();
      }
    });

    // 手机读向
    var compassBtn = el.querySelector('.compass-btn');
    if (compassBtn && window.Diting.compass) {
      /* 传感器读数先进入 target，再由 rAF 缓动追上去：
         否则 30Hz 的原始读数会让度数条一跳一跳 */
      var targetHeading = null;
      var easingRaf = null;
      var lastRefresh = 0;
      var rangeEl = el.querySelector('.sit-range');

      function angleDelta(a, b) {
        var d = b - a;
        while (d > 180) d -= 360;
        while (d < -180) d += 360;
        return d;
      }

      function easeStep() {
        if (targetHeading == null) { easingRaf = null; return; }
        var cur = parseFloat(rangeEl.value) || 0;
        var d = angleDelta(cur, targetHeading);
        if (Math.abs(d) < 0.08) { easingRaf = null; return; }
        cur = (cur + d * 0.16 + 360) % 360;
        st.sit = Math.round(cur * 10) / 10;
        rangeEl.value = st.sit;
        if (window.Diting.syncRangeFill) window.Diting.syncRangeFill(rangeEl);
        var now = Date.now();
        if (now - lastRefresh > 70) { lastRefresh = now; refresh(el); }
        easingRaf = requestAnimationFrame(easeStep);
      }

      var compassCb = function (heading) {
        // 手机读数 = 房屋正面朝向（向），坐山 = 向 + 180
        targetHeading = ((heading + 180) % 360 + 360) % 360;
        if (!easingRaf) easingRaf = requestAnimationFrame(easeStep);
      };
      var compassOn = false;
      var failTimer = null;
      function idleCompassButton() {
        compassBtn.textContent = '📱 用手机读向';
        compassBtn.classList.remove('on');
        rangeEl.classList.remove('dragging');
      }
      function stopReading() {
        targetHeading = null;
        if (easingRaf) { cancelAnimationFrame(easingRaf); easingRaf = null; }
        if (compassOn) {
          try { window.Diting.compass.stop(compassCb); } catch (e) {}
          compassOn = false;
        }
        if (failTimer) { clearTimeout(failTimer); failTimer = null; }
        idleCompassButton();
      }
      compassStop = stopReading;

      compassBtn.addEventListener('click', function () {
        if (compassOn) { stopReading(); return; }
        var ok = window.Diting.compass.start(compassCb, function (reason) {
          compassOn = false;
          idleCompassButton();
          compassBtn.textContent = '📱 ' + reason;
          if (failTimer) clearTimeout(failTimer);
          failTimer = setTimeout(function () { failTimer = null; idleCompassButton(); }, 2600);
        });
        if (!ok) return;
        compassOn = true;
        compassBtn.textContent = '✓ 读取中（点击停止）';
        compassBtn.classList.add('on');
        rangeEl.classList.add('dragging');
      });

      window.addEventListener('orientationchange', function () {
        if (compassOn) stopReading();
      });
    }

    buildSpots(el.querySelector('.spots'));
    refresh(el);
  }

  T.register({
    id: 'space',
    name: '空间',
    icon: '🧭',
    subtitle: '八宅 · 住宅/办公/店铺/工位通用',
    order: 11,
    create: create
  });
})();
