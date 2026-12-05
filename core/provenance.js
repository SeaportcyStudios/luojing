/**
 * 罗经 · 规则溯源
 * ============================================================
 * 每个计算结果都能回答"凭什么"：
 *   规则编号 → 规则名 → 典籍出处 → 原文短句
 * 各模块把用到的规则 id 传给 Diting.prov.render()，结果卡底部
 * 会列出这次判断的完整来源链，分享/导出时一起带走。
 *
 * © 2026 Seaportcy Studios. All Rights Reserved.
 */
(function () {
  'use strict';

  var R = {
    /* 六爻 */
    'LJ-YONGSHEN-01': { name: '用神取法', src: '《增删卜易》', q: '用神者，所问之事也。' },
    'LJ-WANGSHUAI-01': { name: '用神旺衰', src: '《增删卜易》', q: '用神旺相，事必成；用神休囚，事难就。' },
    'LJ-SHIYING-01': { name: '世应定位', src: '《京氏易传》', q: '世应者，主宾之位也。' },
    'LJ-DONGBIAN-01': { name: '动爻变卦', src: '《卜筮正宗》', q: '动则变，变则化。' },
    'LJ-RICHEN-01': { name: '日辰为权', src: '《卜筮正宗》', q: '日辰为一日之主宰。' },
    'LJ-LIUQIN-01': { name: '六亲定位', src: '《卜筮正宗》', q: '六亲以本宫五行为主，用神由此而定。' },
    'LJ-KONG-01': { name: '旬空', src: '《增删卜易》', q: '空亡之爻，事多落空。' },
    'LJ-YUEPO-01': { name: '月破日破', src: '《增删卜易》', q: '月破之爻，百无一用。' },
    'LJ-SHENGKE-01': { name: '动爻生克', src: '《卜筮正宗》', q: '动则生克，静则守常。' },
    'LJ-NAJIA-01': { name: '纳甲起法', src: '《京氏易传》', q: '乾纳甲壬，坤纳乙癸。' },

    /* 黄历 / 择日 */
    'AL-JIANCHU-01': { name: '建除十二神', src: '《星历考原》', q: '建除十二神，各主一事。' },
    'AL-HUANGDAO-01': { name: '黄道黑道', src: '《协纪辨方书》', q: '神煞之名，各有所本，不可执一而废百。' },
    'AL-ZERI-01': { name: '择日避忌', src: '《协纪辨方书》', q: '择吉之要，莫先于避凶。' },
    'AL-SHIYING-01': { name: '事由匹配', src: '《象吉通书》', q: '日辰之吉凶，随事而变。' },
    'AL-CHONG-01': { name: '冲煞', src: '《协纪辨方书》', q: '日辰为一日之主宰。' },

    /* 八字 */
    'BZ-YUELING-01': { name: '月令提纲', src: '《渊海子平》', q: '月令为提纲，日干为主宰。' },
    'BZ-YONGSHEN-01': { name: '取用神', src: '《渊海子平》', q: '用神者，八字所用之神也。' },
    'BZ-WANGSHUAI-01': { name: '旺衰判断', src: '《滴天髓》', q: '能知衰旺之真机，其于三命之奥，思过半矣。' },
    'BZ-MINGYUN-01': { name: '命与运', src: '《三命通会》', q: '夫命者，先天之禀赋也；运者，后天之遭际也。' },
    'BZ-BINGYAO-01': { name: '病药之法', src: '《神峰通考》', q: '命理之要，在病药二字。' },

    /* 梅花 */
    'MH-TIYONG-01': { name: '体用生克', src: '《梅花易数》', q: '体用者，动静之机也。' },
    'MH-HUBIAN-01': { name: '互卦变卦', src: '《梅花易数》', q: '互卦者，事之中也；变卦者，事之终也。' },

    /* 堪舆 / 空间 / 玄空 */
    'KZ-SHENGQI-01': { name: '乘生气', src: '《葬书》', q: '葬者，乘生气也。' },
    'KZ-CANGFENG-01': { name: '藏风得水', src: '《葬书》', q: '气乘风则散，界水则止。' },
    'KZ-MENZHZAO-01': { name: '阳宅三要', src: '《阳宅三要》', q: '阳宅三要：门、主、灶。' },
    'KZ-BAZHAI-01': { name: '八宅东西', src: '《八宅明镜》', q: '东四命宜居东四宅，西四命宜居西四宅。' },
    'KZ-LONGXUE-01': { name: '龙穴砂水向', src: '《地理五诀》', q: '龙、穴、砂、水、向，五者备而后可言地。' }
  };

  function render(ids) {
    if (!ids || !ids.length) return '';
    var rows = '';
    ids.forEach(function (id) {
      var r = R[id];
      if (!r) return;
      rows += '<li class="prov-row">' +
        '<b>' + r.name + '</b>' +
        '<span class="prov-src">' + r.src + '</span>' +
        '<em class="prov-q">「' + r.q + '」</em>' +
        '<code class="prov-id">' + id + '</code>' +
        '</li>';
    });
    if (!rows) return '';
    return '<div class="prov-block">' +
      '<p class="prov-title">规则溯源<small>本次判断的依据链</small></p>' +
      '<ul class="prov-list">' + rows + '</ul>' +
      '</div>';
  }

  /* 把结果块里的旧溯源移除，避免重复渲染 */
  function clean(root) {
    if (!root) return;
    var old = root.querySelectorAll('.prov-block');
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
  }

  window.Diting = window.Diting || {};
  window.Diting.prov = { rules: R, render: render, clean: clean };
})();
