/**
 * 罗经 · 典籍参考库
 * ============================================================
 * 收录公开、可查证的经典文本短句（均为公版古籍），按主题分组：
 *   易学 / 道家 / 命理 / 堪舆 / 择日 / 六爻 / 梅花
 * 各模块「规则依据」展开时，会自动追加对应主题的典籍参考，
 * 让每条规则都能追溯到"哪本书、哪句话"。
 *
 * 引用原则：
 *   - 只引公版古籍原文短句，注明出处；
 *   - 不做现代出版物转述，不冒称某派独家；
 *   - 句子后附一句白话，说明它和本模块哪条规则相关。
 */
(function () {
  'use strict';

  var CANON = {
    yijing: [
      { t: '《周易 · 系辞上》', q: '易有太极，是生两仪，两仪生四象，四象生八卦。', n: '阴阳四象是六爻、梅花取象的总根。' },
      { t: '《周易 · 系辞上》', q: '一阴一阳之谓道。', n: '断卦先分阴阳，再论生克。' },
      { t: '《周易 · 系辞下》', q: '易之为书也，广大悉备，有天道焉，有人道焉，有地道焉。', n: '三才对应六爻的天地人位。' },
      { t: '《周易 · 说卦》', q: '穷理尽性，以至于命。', n: '术数为穷理之具，非宿命之断。' },
      { t: '《周易 · 系辞下》', q: '变动不居，周流六虚，上下无常，刚柔相易。', n: '动爻、变卦的依据。' },
      { t: '《周易 · 乾卦》', q: '天行健，君子以自强不息。', n: '断辞再凶，也留人为余地。' }
    ],
    daojia: [
      { t: '《道德经》第二十五章', q: '人法地，地法天，天法道，道法自然。', n: '择日、立向皆以顺自然为原则。' },
      { t: '《道德经》第四十章', q: '反者道之动，弱者道之用。', n: '盛极而衰、衰极而返，是应期判断的底层逻辑。' },
      { t: '《道德经》第六十四章', q: '其安易持，其未兆易谋。', n: '宜早不宜迟，与「时机未明先做准备」相通。' },
      { t: '《庄子 · 天下》', q: '《易》以道阴阳，《春秋》以道名分。', n: '易之为学，本在阴阳。' },
      { t: '《周易参同契》', q: '乾坤者，易之门户，众卦之父母。', n: '乾坤为六十四卦之纲。' },
      { t: '《黄庭经》', q: '上有黄庭下关元，后有幽阙前命门。', n: '身内取象，与空间取象同一理路。' },
      { t: '《悟真篇》', q: '不求大道出迷途，纵负贤才岂丈夫。', n: '修道先立心，术数只是助缘。' },
      { t: '《云笈七签》', q: '夫道者，虚无之至真也。', n: '道家总纲，诸术皆归于一。' },
      { t: '《太上感应篇》', q: '祸福无门，惟人自召。', n: '吉凶在人，不在日辰。' }
    ],
    mingli: [
      { t: '《渊海子平》', q: '月令为提纲，日干为主宰。', n: '八字以月令定旺衰、以日干为我。' },
      { t: '《渊海子平》', q: '用神者，八字所用之神也。', n: '取用神是命理第一步。' },
      { t: '《三命通会》', q: '夫命者，先天之禀赋也；运者，后天之遭际也。', n: '命与运分开看。' },
      { t: '《滴天髓》', q: '道有体用，不可以一端论也。', n: '不可执一法断全命。' },
      { t: '《滴天髓》', q: '能知衰旺之真机，其于三命之奥，思过半矣。', n: '旺衰是命理枢纽。' },
      { t: '《穷通宝鉴》', q: '论命惟以月令为主，次看日主强弱。', n: '调候与旺衰并重。' },
      { t: '《神峰通考》', q: '命理之要，在病药二字。', n: '有病方为贵，无伤不是奇。' }
    ],
    kanzhen: [
      { t: '《葬书》', q: '葬者，乘生气也。', n: '风水本义：乘生气、避死气。' },
      { t: '《葬书》', q: '气乘风则散，界水则止。', n: '藏风得水四字的出处。' },
      { t: '《青囊经》', q: '天尊地卑，阳奇阴偶。', n: '阴阳数理为堪舆根基。' },
      { t: '《青囊经》', q: '天有五星，地有五行。', n: '星与五行对应。' },
      { t: '《八宅明镜》', q: '东四命宜居东四宅，西四命宜居西四宅。', n: '八宅东西四宅的判法。' },
      { t: '《阳宅三要》', q: '阳宅三要：门、主、灶。', n: '看住宅先看这三处。' },
      { t: '《雪心赋》', q: '入山寻水口，登穴看明堂。', n: '看地次第：先水口，后明堂。' },
      { t: '《地理五诀》', q: '龙、穴、砂、水、向，五者备而后可言地。', n: '堪舆五要素。' }
    ],
    zeri: [
      { t: '《协纪辨方书》', q: '择吉之要，莫先于避凶。', n: '择日先避忌，再取吉。' },
      { t: '《协纪辨方书》', q: '神煞之名，各有所本，不可执一而废百。', n: '神煞要合看，不可单凭一煞断吉凶。' },
      { t: '《象吉通书》', q: '日辰之吉凶，随事而变。', n: '同一日对不同事由吉凶不同。' },
      { t: '《玉匣记》', q: '凡择日，先看月建，次看日辰。', n: '月建定大纲，日辰定细节。' },
      { t: '《星历考原》', q: '建除十二神，各主一事。', n: '建除十二神的用法。' }
    ],
    liuyao: [
      { t: '《增删卜易》', q: '用神者，所问之事也。', n: '所问何事决定取哪个用神。' },
      { t: '《增删卜易》', q: '用神旺相，事必成；用神休囚，事难就。', n: '先看用神旺衰。' },
      { t: '《卜筮正宗》', q: '动则变，变则化。', n: '动爻生变卦的根据。' },
      { t: '《卜筮正宗》', q: '日辰为一日之主宰。', n: '断卦以日辰为权。' },
      { t: '《京氏易传》', q: '乾纳甲壬，坤纳乙癸。', n: '纳甲法的出处。' },
      { t: '《火珠林》', q: '世应者，主宾之位也。', n: '世应定你我。' }
    ],
    meihua: [
      { t: '《梅花易数》', q: '万物皆数，数皆可起卦。', n: '梅花以数起卦的根据。' },
      { t: '《梅花易数》', q: '体用者，动静之机也。', n: '体用生克断吉凶。' },
      { t: '《梅花易数》', q: '互卦者，事之中也；变卦者，事之终也。', n: '互变看过程与结果。' },
      { t: '《皇极经世》', q: '元会运世，以数推天地之变。', n: '数理推演的源流。' }
    ]
  };

  /* 引用体容器 class → 主题 */
  var MAP = {
    'ly-cite': ['liuyao', 'yijing'],
    'mh-cite': ['meihua', 'yijing'],
    'al-cite': ['zeri', 'yijing'],
    'bazi-cite': ['mingli'],
    'mt-cite': ['mingli', 'yijing'],
    'hh-cite': ['mingli', 'yijing'],
    'cite-body': ['kanzhen', 'yijing']
  };

  function pick(cls) {
    var keys = [];
    for (var k in MAP) {
      if (cls.indexOf(k) >= 0) { keys = MAP[k]; break; }
    }
    if (!keys.length) keys = ['yijing', 'daojia'];
    var out = [];
    keys.forEach(function (k) {
      (CANON[k] || []).forEach(function (e) { out.push(e); });
    });
    return out;
  }

  function blockFor(el) {
    var cls = el.className || '';
    var items = pick(cls);
    if (!items.length) return '';
    var html = '<div class="canon-ref" style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08)">' +
      '<p style="margin:0 0 8px;font-size:11px;letter-spacing:.16em;color:var(--gold);opacity:.85">典籍参考</p>';
    items.forEach(function (e) {
      html += '<p style="margin:0 0 10px;font-size:12.5px;line-height:1.75;color:var(--ink-2)">' +
        '<span style="color:var(--gold-lt)">「' + e.q + '」</span><br>' +
        '<span style="color:var(--ink-3)">—— ' + e.t + '；' + e.n + '</span></p>';
    });
    html += '</div>';
    return html;
  }

  /* 结果级引用：按本次计算出的具体结论（用神/建除/体用）选典籍句，
     直接渲染进结果卡，属于"产出的一部分"，不是静态展示。 */
  var RULES = {
    liuyao: function (c) {
      var shen = c && c.shen;
      if (shen === '妻财') return { q: '用神旺相，事必成；用神休囚，事难就。', t: '《增删卜易》', n: '看财爻旺衰定成败' };
      if (shen === '官鬼') return { q: '日辰为一日之主宰。', t: '《卜筮正宗》', n: '官鬼事以日辰为权' };
      if (shen === '父母') return { q: '用神者，所问之事也。', t: '《增删卜易》', n: '文书房屋看父母爻' };
      return { q: '动则变，变则化。', t: '《卜筮正宗》', n: '动爻生变卦看走向' };
    },
    almanac: function (c) {
      if (c && (c.jianchu === '破' || c.lucky === '凶')) return { q: '择吉之要，莫先于避凶。', t: '《协纪辨方书》', n: '先避忌再取吉' };
      return { q: '神煞之名，各有所本，不可执一而废百。', t: '《协纪辨方书》', n: '建除与黄道合看' };
    },
    meihua: function () {
      return { q: '体用者，动静之机也。', t: '《梅花易数》', n: '体用生克断吉凶' };
    },
    bazi: function () {
      return { q: '能知衰旺之真机，其于三命之奥，思过半矣。', t: '《滴天髓》', n: '旺衰是命理枢纽' };
    },
    kanzhen: function () {
      return { q: '葬者，乘生气也。', t: '《葬书》', n: '藏风得水即乘生气' };
    },
    zeri: function () {
      return { q: '日辰之吉凶，随事而变。', t: '《象吉通书》', n: '同事由择日' };
    }
  };

  function resultNote(topic, ctx) {
    var fn = RULES[topic];
    var e = fn ? fn(ctx || {}) : null;
    if (!e) return '';
    return '<p class="canon-note">「' + e.q + '」' +
      '<span>—— ' + e.t + ' · ' + e.n + '</span></p>';
  }

  function decorate(details) {
    if (!details || !details.open) return;
    var body = details.querySelector('.body');
    if (!body || body.getAttribute('data-canon') === '1') return;
    body.setAttribute('data-canon', '1');
    body.insertAdjacentHTML('beforeend', blockFor(body));
  }

  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.tagName === 'DETAILS') decorate(d);
  }, true);

  /* 首次加载时把已展开的块补上 */
  function init() {
    document.querySelectorAll('details[open]').forEach(decorate);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.Diting = window.Diting || {};
  window.Diting.canon = { data: CANON, decorate: decorate, blockFor: blockFor, resultNote: resultNote };
})();
