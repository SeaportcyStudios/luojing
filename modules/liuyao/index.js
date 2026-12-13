/*! © 2026 SeaportcyStudios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 SeaportcyStudios. All rights reserved.
 * 模块 · 六爻（纳甲筮法）
 * ============================================================
 * 内容：摇卦 → 定卦宫 → 世应 → 纳甲 → 六亲 → 六神 → 动爻变卦
 *
 * 数据可靠度：
 *   - 京房八宫卦序、纳甲、世应：传统固定表
 *   - 六亲以卦宫五行为主判定，算法确定
 *   - 六神按日干起，通行规则
 *   - 断卦：用神、旺衰、生克、应期；婚姻用神按性别（男妻财/女官鬼）
 *   - 伏神：基础伏神推演已实现；复杂飞伏/进退神仍简化
 * ============================================================
 */
(function () {
  'use strict';

  var T = window.Diting.registry;
  var C = window.Diting.calendar;
  if (!T || !C) return;

  var GAN_WX = C.GAN_WX, ZHI_WX = C.ZHI_WX;

  /* 京房八宫卦序：每宫 8 卦，按 [上卦, 下卦] 记 */
  var GONG = {
    '乾': { wx: '金', list: [['乾', '乾'], ['乾', '巽'], ['乾', '艮'], ['乾', '坤'], ['巽', '坤'], ['艮', '坤'], ['离', '坤'], ['离', '乾']] },
    '坎': { wx: '水', list: [['坎', '坎'], ['坎', '兑'], ['坎', '震'], ['坎', '离'], ['兑', '离'], ['震', '离'], ['坤', '离'], ['坤', '坎']] },
    '艮': { wx: '土', list: [['艮', '艮'], ['艮', '离'], ['艮', '乾'], ['艮', '兑'], ['离', '兑'], ['乾', '兑'], ['巽', '兑'], ['巽', '艮']] },
    '震': { wx: '木', list: [['震', '震'], ['震', '坤'], ['震', '坎'], ['震', '巽'], ['坤', '巽'], ['坎', '巽'], ['兑', '巽'], ['兑', '震']] },
    '巽': { wx: '木', list: [['巽', '巽'], ['巽', '乾'], ['巽', '离'], ['巽', '震'], ['乾', '震'], ['离', '震'], ['艮', '震'], ['艮', '巽']] },
    '离': { wx: '火', list: [['离', '离'], ['离', '艮'], ['离', '巽'], ['离', '坎'], ['艮', '坎'], ['巽', '坎'], ['乾', '坎'], ['乾', '离']] },
    '坤': { wx: '土', list: [['坤', '坤'], ['坤', '震'], ['坤', '兑'], ['坤', '乾'], ['震', '乾'], ['兑', '乾'], ['坎', '乾'], ['坎', '坤']] },
    '兑': { wx: '金', list: [['兑', '兑'], ['兑', '坎'], ['兑', '坤'], ['兑', '艮'], ['坎', '艮'], ['坤', '艮'], ['震', '艮'], ['震', '兑']] }
  };

  /* 卦象二进制（下=bit2、中=bit1、上=bit0） */
  var BITS = { '乾': 7, '兑': 6, '离': 5, '震': 4, '巽': 3, '坎': 2, '艮': 1, '坤': 0 };
  var NAME_FULL = {
    '乾': '乾为天', '兑': '兑为泽', '离': '离为火', '震': '震为雷',
    '巽': '巽为风', '坎': '坎为水', '艮': '艮为山', '坤': '坤为地'
  };

  /* 64 卦名（上下卦） */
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

  /* 纳甲：内卦三爻 / 外卦三爻 的干支 */
  var NAJIA = {
    '乾': { inner: ['甲子', '甲寅', '甲辰'], outer: ['壬午', '壬申', '壬戌'] },
    '坎': { inner: ['戊寅', '戊辰', '戊午'], outer: ['戊申', '戊戌', '戊子'] },
    '艮': { inner: ['丙辰', '丙午', '丙申'], outer: ['丙戌', '丙子', '丙寅'] },
    '震': { inner: ['庚子', '庚寅', '庚辰'], outer: ['庚午', '庚申', '庚戌'] },
    '巽': { inner: ['辛丑', '辛亥', '辛酉'], outer: ['辛未', '辛巳', '辛卯'] },
    '离': { inner: ['己卯', '己丑', '己亥'], outer: ['己酉', '己未', '己巳'] },
    '坤': { inner: ['乙未', '乙巳', '乙卯'], outer: ['癸丑', '癸亥', '癸酉'] },
    '兑': { inner: ['丁巳', '丁卯', '丁丑'], outer: ['丁亥', '丁酉', '丁未'] }
  };

  /* 世爻位置（八宫第 1-8 卦） */
  var SHI_POS = [6, 1, 2, 3, 4, 5, 4, 3];

  var LIUSHEN = ['青龙', '朱雀', '勾陈', '螣蛇', '白虎', '玄武'];

  /** 八卦下拉选项 */
  function guaOptions() {
    return ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'].map(function (k) {
      return '<option value="' + k + '">' + k + '（' + NAME_FULL[k] + '）</option>';
    }).join('');
  }
  /* 日干 → 六神起点 */
  function liushenStart(dayGanIdx) {
    var g = dayGanIdx;
    if (g === 0 || g === 1) return 0;   // 甲乙 青龙
    if (g === 2 || g === 3) return 1;   // 丙丁 朱雀
    if (g === 4) return 2;              // 戊 勾陈
    if (g === 5) return 3;              // 己 螣蛇
    if (g === 6 || g === 7) return 4;   // 庚辛 白虎
    return 5;                           // 壬癸 玄武
  }

  /* 六亲：以卦宫五行为我 */
  var WX_SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var WX_KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  function liuQin(gongWx, yaoWx) {
    if (gongWx === yaoWx) return '兄弟';
    if (WX_SHENG[gongWx] === yaoWx) return '子孙';
    if (WX_KE[gongWx] === yaoWx) return '妻财';
    if (WX_KE[yaoWx] === gongWx) return '官鬼';
    if (WX_SHENG[yaoWx] === gongWx) return '父母';
    return '—';
  }

  /** 查卦所属宫与宫内位置 */
  function findGong(up, down) {
    var gongNames = Object.keys(GONG);
    for (var i = 0; i < gongNames.length; i++) {
      var g = gongNames[i];
      var list = GONG[g].list;
      for (var j = 0; j < list.length; j++) {
        if (list[j][0] === up && list[j][1] === down) {
          return { gong: g, wx: GONG[g].wx, pos: j + 1 };
        }
      }
    }
    return null;
  }

  /* 爻象 → 上下卦 */
  function guaOf(yaoArr) {
    var downBits = (yaoArr[0] << 2) | (yaoArr[1] << 1) | yaoArr[2];
    var upBits = (yaoArr[3] << 2) | (yaoArr[4] << 1) | yaoArr[5];
    var down = null, up = null;
    Object.keys(BITS).forEach(function (k) {
      if (BITS[k] === downBits) down = k;
      if (BITS[k] === upBits) up = k;
    });
    return { up: up, down: down };
  }

  /**
   * 装卦
   * @param {Array} yao 六爻，从初爻到上爻，每项 {yang:bool, moving:bool}
   * @param {number} dayGanIdx 起卦日天干（定六神）
   */
  function zhuangGua(yao, dayGanIdx) {
    var gua = guaOf(yao.map(function (y) { return y.yang ? 1 : 0; }));
    var info = findGong(gua.up, gua.down);
    if (!info) return { ok: false, message: '卦象未在八宫表中找到' };

    var shi = SHI_POS[info.pos - 1];
    var ying = shi + 3 > 6 ? shi - 3 : shi + 3;

    var lsStart = liushenStart(dayGanIdx);

    var lines = yao.map(function (y, i) {
      var isInner = i < 3;
      var gz = isInner ? NAJIA[gua.down].inner[i] : NAJIA[gua.up].outer[i - 3];
      var gan = gz[0], zhi = gz[1];
      var yaoWx = ZHI_WX[C.ZHI.indexOf(zhi)];
      return {
        pos: i + 1,
        yang: y.yang,
        moving: y.moving,
        gan: gan, zhi: zhi, gz: gan + zhi,
        wx: yaoWx,
        liuqin: liuQin(info.wx, yaoWx),
        liushen: LIUSHEN[(lsStart + i) % 6],
        shi: (i + 1) === shi,
        ying: (i + 1) === ying
      };
    });

    /* 伏神：本宫八纯卦六亲中，当前卦里没有出现的六亲，伏在对应爻下 */
    var fushen = [];
    var present = {};
    lines.forEach(function (l) { present[l.liuqin] = 1; });
    if (NAJIA[info.gong]) {
      [NAJIA[info.gong].inner, NAJIA[info.gong].outer].forEach(function (arr, part) {
        arr.forEach(function (gz, idx2) {
          var zhi = gz[1];
          var wx = ZHI_WX[C.ZHI.indexOf(zhi)];
          var lq = liuQin(info.wx, wx);
          if (!present[lq]) {
            var pos = part === 0 ? idx2 + 1 : idx2 + 4;
            fushen.push({
              pos: pos, gan: gz[0], zhi: zhi, gz: gz, wx: wx, liuqin: lq,
              hiddenUnder: lines[pos - 1] ? lines[pos - 1].gz : ''
            });
          }
        });
      });
    }

    // 变卦
    var bianYao = yao.map(function (y) {
      return { yang: y.moving ? !y.yang : y.yang, moving: false };
    });
    var bg = guaOf(bianYao.map(function (y) { return y.yang ? 1 : 0; }));
    var hasMoving = yao.some(function (y) { return y.moving; });

    return {
      ok: true,
      ben: {
        up: gua.up, down: gua.down,
        name: GUA64[gua.up][gua.down],
        gong: info.gong, gongWx: info.wx, pos: info.pos,
        shi: shi, ying: ying,
        lines: lines, fushen: fushen
      },
      bian: hasMoving ? {
        up: bg.up, down: bg.down,
        name: GUA64[bg.up][bg.down]
      } : null
    };
  }

  /* 八卦取象 */
  var TRIGRAM = {
    '乾': { xiang: '天', de: '刚健、主导、决断', ren: '父、领导、上级', body: '头' },
    '兑': { xiang: '泽', de: '喜悦、口舌、说服', ren: '少女、朋友、说客', body: '口' },
    '离': { xiang: '火', de: '明亮、文明、显现', ren: '中女、文书、名声', body: '眼' },
    '震': { xiang: '雷', de: '震动、启动、突发', ren: '长男、行动、冲动', body: '足' },
    '巽': { xiang: '风', de: '渗入、顺从、缓慢', ren: '长女、消息、往来', body: '股' },
    '坎': { xiang: '水', de: '险陷、智慧、流动', ren: '中男、危险、算计', body: '耳' },
    '艮': { xiang: '山', de: '停止、阻隔、守成', ren: '少男、阻碍、边界', body: '手' },
    '坤': { xiang: '地', de: '承载、柔顺、厚积', ren: '母、大众、基础', body: '腹' }
  };

  /* 爻位含义 */
  var YAO_POS = {
    1: '初爻是事情的起点、根基。这一爻动，说明事情从最底层就开始变。',
    2: '二爻是「宅」位，管内部事务与辅助者。这一爻动，问题多半出在内部配合上。',
    3: '三爻是门户、过渡位，也是最容易出岔子的地方。这一爻动，说明正处在进退关口。',
    4: '四爻已经出了内卦，进入外部。这一爻动，变化来自外部环境或对方。',
    5: '五爻是君位、主导位。这一爻动，说明关键在核心决策或主要人物身上。',
    6: '上爻是事情的终点，也是「过了头」的位置。这一爻动，往往意味着该收尾或已经到极限。'
  };

  /* 六亲的白话 */
  var LIUQIN_MEAN = {
    '父母': '文书、房子、车子、长辈、学业',
    '兄弟': '同辈、朋友、竞争、分夺',
    '子孙': '子女、下属、福气、医药',
    '妻财': '钱财、收入，男命也主妻',
    '官鬼': '职位、压力、疾病，女命也主夫'
  };

  /* 用神与断卦 ---------- */
  /* 事由 → 用神。婚姻按性别分，男看妻财、女看官鬼 */
  var SHI_YOU = [
    { k: 'cai', n: '求财 · 生意 · 投资', shen: '妻财' },
    { k: 'guan', n: '事业 · 职位 · 名声', shen: '官鬼' },
    { k: 'wen', n: '文书 · 考试', shen: '父母' },
    { k: 'fang', n: '房产 · 置业', shen: '妻财' },
    { k: 'zi', n: '子女 · 下属 · 宠物', shen: '子孙' },
    { k: 'xiong', n: '兄弟 · 朋友 · 合伙', shen: '兄弟' },
    { k: 'hun', n: '婚姻 · 感情', shen: '妻财' }, // 实际性别在 duanGua 中决定
    { k: 'bing', n: '疾病 · 健康', shen: '官鬼' },
    { k: 'chu', n: '出行 · 日常出门', shen: '父母' },
    { k: 'yuan', n: '远行 · 差旅迁移', shen: '父母' },
    { k: 'guansuo', n: '官讼 · 纠纷', shen: '官鬼' },
    { k: 'jiedai', n: '借贷 · 欠款', shen: '妻财' },
    { k: 'huaiyun', n: '怀孕 · 求子', shen: '子孙' }
  ];

  var WX_SHENG2 = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var WX_KE2 = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  /** 某五行对另一五行的作用 */
  function relationOf(a, b) {
    if (a === b) return 'same';
    if (WX_SHENG2[a] === b) return 'a生b';
    if (WX_KE2[a] === b) return 'a克b';
    if (WX_KE2[b] === a) return 'b克a';
    if (WX_SHENG2[b] === a) return 'b生a';   // b生a 即 a被生
    return 'none';
  }

  /**
   * 断卦：以事由定用神，看月建、日辰、动爻对用神的作用
   * @param {Object} z 装卦结果
   * @param {string} shiYouKey 事由
   * @param {string} monthZhi 月建地支
   * @param {string} dayZhi 日辰地支
   */
  function chooseYongShen(list, monthZhi, dayZhi) {
    if (!list || list.length <= 1) return list || [];
    /* 取用神先看“持世/得时”，不能机械取第一个动爻。 */
    var shi = list.filter(function (l) { return l.shi; });
    if (shi.length) return [shi[0]];
    var strong = list.filter(function (l) { return l.zhi === monthZhi || l.zhi === dayZhi; });
    if (strong.length) return [strong[0]];
    var mv = list.filter(function (l) { return l.moving; });
    if (mv.length) return [mv[0]];
    var ying = list.filter(function (l) { return l.ying; });
    if (ying.length) return [ying[0]];
    return [list[0]];
  }

  function duanGua(z, shiYouKey, monthZhi, dayZhi, gender) {
    if (!z || !z.ok) return null;

    /* 地支六合 / 六冲：应期判断要用，提到函数开头避免提升陷阱 */
    var HE = { '子': '丑', '丑': '子', '寅': '亥', '亥': '寅', '卯': '戌', '戌': '卯', '辰': '酉', '酉': '辰', '巳': '申', '申': '巳', '午': '未', '未': '午' };
    var CHONG = { '子': '午', '午': '子', '丑': '未', '未': '丑', '寅': '申', '申': '寅', '卯': '酉', '酉': '卯', '辰': '戌', '戌': '辰', '巳': '亥', '亥': '巳' };

    var conf = null;
    SHI_YOU.forEach(function (s) { if (s.k === shiYouKey) conf = s; });
    if (!conf) conf = SHI_YOU[0];
    /* 婚姻用神按问卦人性别定：男看妻财，女看官鬼 */
    conf = { k: conf.k, n: conf.n, shen: conf.k === 'hun' ? (gender === 'f' ? '官鬼' : '妻财') : conf.shen };

    // 找用神所在的爻
    var yongShen = chooseYongShen(z.ben.lines.filter(function (l) { return l.liuqin === conf.shen; }), monthZhi, dayZhi);
    var yongWx = conf.shen === '妻财' ? '?' : '?';   // 由具体爻定

    var mWx = ZHI_WX[C.ZHI.indexOf(monthZhi)];
    var dWx = ZHI_WX[C.ZHI.indexOf(dayZhi)];

    // 月建对五行的作用
    function judge(wx) {
      var r = [];
      if (wx === mWx) r.push({ t: '临月建', v: 2, note: '当令最旺' });
      else if (WX_SHENG2[mWx] === wx) r.push({ t: '月建生', v: 1, note: '得月令生扶' });
      else if (WX_KE2[mWx] === wx) r.push({ t: '月建克', v: -1, note: '受月令克制' });
      else if (WX_SHENG2[wx] === mWx) r.push({ t: '泄于月令', v: -1, note: '气泄于月建' });
      
      if (wx === dWx) r.push({ t: '临日辰', v: 2, note: '得日辰之力' });
      else if (WX_SHENG2[dWx] === wx) r.push({ t: '日辰生', v: 1, note: '得日辰扶助' });
      else if (WX_KE2[dWx] === wx) r.push({ t: '日辰克', v: -1, note: '受日辰克制' });
      else if (WX_SHENG2[wx] === dWx) r.push({ t: '泄于日辰', v: -1, note: '' });
      return r;
    }

    if (!yongShen.length) {
      /* 用神不上卦：这一卦问不到核心，但仍能给两层有用的信息
         · 世应关系（你自己的状态 vs 对方/事情）
         · 应期（借世爻定，因为世爻必然在卦中） */
      var shiL = z.ben.lines.filter(function (l) { return l.shi; })[0];
      var yingL = z.ben.lines.filter(function (l) { return l.ying; })[0];
      var altQi = null;
      if (shiL) {
        altQi = {
          when: shiL.zhi,
          how: '用神不上卦，改用世爻定应期——世爻是你自己，' +
            '它也在卦中，是退而求其次的参照。\n世爻『' + shiL.gz + '』安静时逢值应（' + shiL.zhi + '日或' + shiL.zhi + '月），' +
            '发动时逢合应（' + (HE[shiL.zhi] || '—') + '日）。\n' +
            '但注意：借世爻定的应期，只能说明「你这边什么时候有动静」，不代表「事什么时候成」。'
        };
      }

      var altXiang = '';
      if (shiL && yingL) {
        altXiang = '用神不上卦时，看世应两爻的对比作为替代：\n' +
          '· 世爻『' + shiL.gz + '』（' + shiL.liuqin + '）代表你\n' +
          '· 应爻『' + yingL.gz + '』（' + yingL.liuqin + '）代表事情或对方\n' +
          '· 两爻关系：' + (shiL.wx === yingL.wx ? '同类——你和这件事是「同一路数」，不冲突也不互补'
            : (WX_SHENG2[shiL.wx] === yingL.wx ? '世生应——你主动去推动，出力的一方是你'
              : (WX_SHENG2[yingL.wx] === shiL.wx ? '应生世——事情或对方来就你，方向是顺的'
                : (WX_KE2[shiL.wx] === yingL.wx ? '世克应——你制得住这件事，但要用力'
                  : '应克世——事情压着你，此时强推不利')))) + '\n\n' +
          '另外，用神不上卦本身就是一个信号：这一卦问的事「没有在盘上显形」，' +
          '常见于三种情况——\n' +
          '① 你对这件事还没想清楚（问的不是真的那个问题）\n' +
          '② 这件事还没有实质进展（空谈阶段）\n' +
          '③ 这一卦的取用神方向错了（换一个事由再问）';
      }

      return {
        shiYou: conf,
        yongShen: null,
        text: '卦中不见' + conf.shen + '，此为「用神不上卦」，本宫伏神中也未出现，需换一个事由或重新起卦。',
        level: 'flat',
        confidence: 'guess',
        yingQi: altQi,
        shiXiang: altXiang
      };
    }

    if (!yongShen.length && (z.ben.fushen || []).length) {
      var fsHit = z.ben.fushen.filter(function (l) { return l.liuqin === conf.shen; })[0];
      if (fsHit) {
        yongShen = [{ pos: fsHit.pos, gz: fsHit.gz, zhi: fsHit.zhi, wx: fsHit.wx, liuqin: fsHit.liuqin, moving: false, fushen: true, hiddenUnder: fsHit.hiddenUnder }];
      }
    }

    var main = yongShen[0];
    var wx = main.wx;                  // 用神本身的五行
    var sig = judge(wx);
    var score = sig.reduce(function (s, x) { return s + x.v; }, 0);

    // 旬空：日柱所在旬的两个空亡支
    var kongZhi = [];
    if (typeof z.dayGanIdx === 'number') {
      var dzIdx = C.ZHI.indexOf(dayZhi);
      var k1 = ((dzIdx - z.dayGanIdx + 10) % 12 + 12) % 12;
      kongZhi = [C.ZHI[k1], C.ZHI[(k1 + 1) % 12]];
    }

    // 月破：爻支被月建冲
    function isChong(a, b) {
      var ia = C.ZHI.indexOf(a), ib = C.ZHI.indexOf(b);
      return ia >= 0 && ib >= 0 && (ia + 6) % 12 === ib;
    }

    // 动爻对用神的影响
    var moving = z.ben.lines.filter(function (l) { return l.moving; });
    moving.forEach(function (m) {
      if (m.pos === main.pos) {
        sig.push({ t: '用神发动', v: 0, note: '主事在动' });
      } else if (WX_SHENG2[m.wx] === wx) {
        sig.push({ t: '动爻生用', v: 1, note: m.pos + '爻动来生' }); score += 1;
      } else if (WX_KE2[m.wx] === wx) {
        sig.push({ t: '动爻克用', v: -1, note: m.pos + '爻动来克' }); score -= 1;
      }
      var bl = z.bian && z.bian.lines ? z.bian.lines[m.pos - 1] : null;
      if (bl && bl.wx) {
        if (WX_SHENG2[bl.wx] === wx) { sig.push({ t: '变爻生用', v: 1, note: m.pos + '爻化' + bl.gz + '生用' }); score += 1; }
        else if (WX_KE2[bl.wx] === wx) { sig.push({ t: '变爻克用', v: -1, note: m.pos + '爻化' + bl.gz + '克用' }); score -= 1; }
        else if (WX_SHENG2[wx] === bl.wx) { sig.push({ t: '化泄', v: -1, note: m.pos + '爻化' + bl.gz + '泄用' }); score -= 1; }
        else if (WX_KE2[wx] === bl.wx) { sig.push({ t: '化耗', v: -1, note: m.pos + '爻化' + bl.gz + '耗用' }); score -= 1; }
      }
    });

    // 世爻与用神的关系
    var shiLine = z.ben.lines.filter(function (l) { return l.shi; })[0];
    var shiNote = '';
    if (shiLine) {
      if (shiLine.liuqin === conf.shen) { shiNote = '用神持世，事情落在自己身上，求之可得。'; score += 1; }
      else if (WX_SHENG2[shiLine.wx] === wx) shiNote = '世生用神，是我去求事，需主动付出。';
      else if (WX_KE2[shiLine.wx] === wx) shiNote = '世克用神，我制得住事，但需用力。';
      else if (WX_KE2[wx] === shiLine.wx) shiNote = '用克世爻，事来压我，宜守。';
      else if (WX_SHENG2[wx] === shiLine.wx) shiNote = '用神生世，事来就我，较顺。';
    }

    // 旬空、月破、日破
    if (kongZhi.indexOf(main.zhi) >= 0) {
      sig.push({ t: '用神旬空', v: -1, note: '落空亡，事易落空' });
      score -= 1;
    }
    if (isChong(main.zhi, monthZhi)) {
      sig.push({ t: '月破', v: -2, note: '被月建冲，最忌' });
      score -= 2;
    } else if (isChong(main.zhi, dayZhi)) {
      sig.push({ t: '日破', v: -1, note: '被日辰冲' });
      score -= 1;
    }

    var level = score >= 1 ? 'good' : (score <= -2 ? 'bad' : 'flat');
    var verdict = score >= 1 ? '旺相可用' : (score <= -2 ? '衰弱难成' : '平平，需看时机');

    /* ---------- 应期：旺衰之后最该回答的问题 ---------- */

    var yingQi = { when: '', how: '', far: false };
    var yz = main.zhi;
    if (main.moving) {
      // 动而逢合：动爻被合住才能落地
      yingQi.when = HE[yz];
      yingQi.how = '用神『' + main.gz + '』发动，动而逢合才着落——' +
        yz + '与' + HE[yz] + '相合，逢' + HE[yz] + '日或' + HE[yz] + '月是应期。';
    } else if (isChong(yz, monthZhi) || isChong(yz, dayZhi)) {
      // 被冲破：待冲解
      yingQi.when = CHONG[yz];
      yingQi.how = '用神『' + main.gz + '』被冲，冲而逢合或逢值才应——' + yz + '冲' + CHONG[yz] +
        '，逢' + yz + '日（值）或' + HE[yz] + '日（合）是应期。';
    } else {
      // 静而逢值
      yingQi.when = yz;
      yingQi.how = '用神『' + main.gz + '』安静，静而逢值方应——' + yz + '日或' + yz + '月是应期。';
    }
    // 旺则近、衰则远
    if (score >= 1) {
      yingQi.far = false;
      yingQi.how += '\n旺相之爻应期近——快则当日当时，慢则十日内见到回音。';
    } else if (score <= -2) {
      yingQi.far = true;
      yingQi.how += '\n衰弱之爻应期远——不是不应，是要等到用神得生扶的那个时段，通常按月计。';
    } else {
      yingQi.how += '\n平平之爻，应期在中间——取决于那段时间有没有外在的推动。';
    }

    /* ---------- 事象：同一个用神，问不同事，落点不同 ---------- */
    var SHIXIANG = {
      cai: {
        good: '求财：用神旺，财可得到。若问数目，以财爻的强弱定多寡——旺则如数到手，平则打折扣，衰则虚而不实。\n问生意：客来就我，成交顺。',
        bad: '求财：用神衰，此财难求。不是完全无望，而是「花出去的力气换不回等值」。\n问生意：客不来，或者来了不成交。此时宜收缩，不宜借贷再投。',
        flat: '求财：用神平平，财在手上但不算厚。成与不成，多半看你有没有主动去推。'
      },
      guan: {
        good: '问事业：用神旺，职位可期。若在求职，offer 来得比预期快；若在任上，是上台阶的时机。\n官讼：世旺应衰则我胜。',
        bad: '问事业：用神衰，此位难就。要么条件不够，要么有更硬的人在争。\n官讼：世衰应旺则我败，宜和解不宜硬打。',
        flat: '问事业：用神平平，位置有但不出彩。此时求稳不求快。'
      },
      wen: {
        good: '问文书/考试：父母旺，文书顺利、考试有余。证件合同类的事能办成。\n问房产：宅爻旺，置产可成。',
        bad: '问文书/考试：父母衰，文书容易出岔子（漏签、错期、被退回）。\n问房产：宅爻弱，此时不宜签约。',
        flat: '问文书：能办，但要盯紧细节。父母平平时，出错多半是疏忽而非阻碍。'
      },
      fang: {
        good: '问房产：妻财旺，价格与资金面有利，可以谈；契约部分再看父母。',
        bad: '问房产：妻财衰，价格或资金面不利，别急着签。',
        flat: '问房产：价格与资金都平，可以谈，但别一次把条件定死。'
      },
      zi: {
        good: '问子女/下属：子孙旺，孩子听话或下属得力。\n问宠物：安好。\n问创作：灵感足，出得来。',
        bad: '问子女/下属：子孙衰，子女事上让你操心，或下属不得力。\n问创作：思路堵，硬写反而坏事。',
        flat: '问子女/下属：平平，没有大事，也没有惊喜。'
      },
      xiong: {
        good: '问合伙：兄弟旺，人多热闹，但也要防分利不均。合伙能成，前提是先写清规矩。\n问朋友：有助力。',
        bad: '问合伙：兄弟衰，合伙易散。此时不宜共同出资。\n问借贷：借出去的钱难回。',
        flat: '问合伙：可合，但别把话说死，留余地。'
      },
      guansuo: {
        good: '问官讼：官鬼为对方/官方，父母为文书证据。用神旺而世应得位，理在你这边。',
        bad: '问官讼：官鬼衰，对方底气不足；但父母弱则证据链不足，仍宜和解。',
        flat: '问官讼：胜负不一边倒，先补证据，再谈和解。'
      },
      jiedai: {
        good: '问借贷：妻财旺，款项有回；兄弟不现则少分夺。',
        bad: '问借贷：妻财衰，收回困难；兄弟旺则有分夺或额外成本。',
        flat: '问借贷：能借能还，但要把期限和利息写清。'
      },
      huaiyun: {
        good: '问怀孕/求子：子孙旺，生育力与胎气较稳。',
        bad: '问怀孕/求子：子孙衰，先做医学检查，别只靠卦象。',
        flat: '问怀孕/求子：子孙平，时机未定，顺其自然并配合医学。'
      },
      hun: {
        good: '问婚姻：用神旺，感情有实质推进。男问财爻旺则女方有意；女问官爻旺则男方主动。',
        bad: '问婚姻：用神衰，此时强求反而生怨。要么等，要么换一种相处方式。',
        flat: '问婚姻：有缘但未到定的时候。不急，再看一个阶段。'
      },
      bing: {
        good: '问疾病：官鬼旺反不是好事——病势重。若问的是「何时好」，看子孙（医药）是否有力。',
        bad: '问疾病：官鬼衰，病不重，或已在退。\n注意：这一条请务必配合就医，命理不能替代诊断。',
        flat: '问疾病：病势平，拖得住但也别拖。'
      },
      chu: {
        good: '问出行：用神旺，路上顺。短途可当天来回。',
        bad: '问出行：用神衰，行程易生变（误点、改期、遇阻）。能推则推。',
        flat: '问出行：可走，但别把行程排太满。'
      },
      yuan: {
        good: '问迁移：父母旺，迁得动、落得稳。\n问长途：宜行。',
        bad: '问远行：父母衰，迁移费周折，或去了不如不走。\n问搬迁：暂缓为上。',
        flat: '问迁移：能迁但要盘算成本，不是冲动的事。'
      }
    };

    var sxTable = SHIXIANG[conf.k] || SHIXIANG.cai;
    var shiXiang = score >= 1 ? sxTable.good : (score <= -2 ? sxTable.bad : sxTable.flat);

    return {
      shiYou: conf,
      yongShen: main,
      wx: wx,
      score: score,
      signals: sig,
      shiNote: shiNote,
      verdict: verdict,
      level: level,
      movingCount: moving.length,
      yingQi: yingQi,
      shiXiang: shiXiang,
      confidence: 'common',
      text: '用神为「' + conf.shen + '」，落在第 ' + main.pos + ' 爻（' + main.gz + '，' + wx + '）。' +
        sig.map(function (s) { return s.t; }).join('、') + '，综合为' + verdict + '。'
    };
  }


  function shake() {
    var out = [];
    for (var i = 0; i < 6; i++) {
      var sum = 0;
      for (var j = 0; j < 3; j++) sum += Math.random() < 0.5 ? 3 : 2;
      // 6 老阴(动) 7 少阳 8 少阴 9 老阳(动)
      out.push({
        yang: (sum === 7 || sum === 9),
        moving: (sum === 6 || sum === 9),
        raw: sum
      });
    }
    return out;
  }

  /* ---------- 界面 ---------- */
  var st = { result: null, dateStr: null, shiYou: 'cai', gender: 'm', duan: null, castId: null, castAt: 0 };
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('liuyao', null);
    if (s && s.dateStr) st.dateStr = s.dateStr;
    if (s && (s.gender === 'm' || s.gender === 'f')) st.gender = s.gender;
    if (s && s.shiYou) st.shiYou = s.shiYou;
  })();

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function stampCast() {
    st.castAt = Date.now();
    st.castId = 'ly' + st.castAt.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function doShake(el) {
    var p = (st.dateStr || todayStr()).split('-');
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    var jdn = C.jdn(y, m, d);
    var dayIdx = C.dayGanZhiIndex(jdn);
    var dayGanIdx = dayIdx % 10;

    var fp = C.fourPillars({ year: y, month: m, day: d, hour: 12, minute: 0 });

    st.result = zhuangGua(shake(), dayGanIdx);
    stampCast();
    st.result.date = y + '-' + m + '-' + d;
    st.result.dayGz = C.ganZhiOf(dayIdx);
    st.result.dayZhi = C.ZHI[dayIdx % 12];
    st.result.dayGanIdx = dayIdx % 10;
    st.result.monthZhi = fp.pillars.month.zhi;
    st.duan = duanGua(st.result, st.shiYou, st.result.monthZhi, st.result.dayZhi, st.gender);
    render(el);
  }

  function create(el) {
    st.dateStr = todayStr();
    el.innerHTML =
      '<div class="mod">' +
        '<div class="block">' +
          '<div class="ly-head"><p class="block-title">起一卦</p>' +
            '<button class="ly-archive-btn" type="button">我的卦象<em class="n">0</em></button></div>' +
          '<div class="row" style="padding-top:0">' +
            '<label>起卦日期<small>用于定六神与日辰</small></label>' +
            '<input type="date" class="ly-date" value="' + st.dateStr + '">' +
          '</div>' +
          '<div class="row">' +
            '<label>所问何事<small>决定取哪个用神</small></label>' +
            '<select class="ly-shiyou">' +
              SHI_YOU.map(function (s) {
                return '<option value="' + s.k + '"' + (s.k === st.shiYou ? ' selected' : '') + '>' + s.n + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="row">' +
            '<label>性别<small>婚姻取用神</small></label>' +
            '<select class="ly-gender">' +
              '<option value="m"' + (st.gender === 'm' ? ' selected' : '') + '>男</option>' +
              '<option value="f"' + (st.gender === 'f' ? ' selected' : '') + '>女</option>' +
            '</select>' +
          '</div>' +
          '<button class="btn ly-shake" data-haptic="cast" style="margin-top:16px">摇一卦</button>' +
          '<button class="btn btn-ghost ly-immersive" style="margin-top:10px">摇一摇起卦<small style="opacity:.6">（沉浸模式）</small></button>' +
          '<p class="hint">模拟三枚铜钱摇六次：老阳老阴为动爻。心诚则灵，同一事不宜反复摇。</p>' +
        '</div>' +
        '<div class="card card--hero ly-result"><div class="ly-body"></div></div>' +
        '<details class="block"><summary>手动装卦（已有卦象）</summary>' +
          '<div class="body">' +
            '<p class="hint" style="margin:0 0 14px">别人报了个卦、或书上看到的卦，可在此直接装卦，不用摇。</p>' +
            '<div class="row" style="padding-top:0"><label>上卦（外卦）</label>' +
              '<select class="ly-up">' + guaOptions() + '</select></div>' +
            '<div class="row"><label>下卦（内卦）</label>' +
              '<select class="ly-down">' + guaOptions() + '</select></div>' +
            '<div class="row"><label>动爻<small>不动就选「无」</small></label>' +
              '<select class="ly-move">' +
                '<option value="0">无（静卦）</option>' +
                [1,2,3,4,5,6].map(function (n) { return '<option value="' + n + '">第 ' + n + ' 爻</option>'; }).join('') +
              '</select></div>' +
            '<button class="btn ly-manual-go" style="margin-top:14px">装这一卦</button>' +
          '</div>' +
        '</details>' +
        '<details class="block"><summary>规则依据</summary><div class="body ly-cite"></div></details>' +
      '</div>';

    el.querySelector('.ly-date').addEventListener('change', function () {
      st.dateStr = this.value;
    });
    var arcBtn = el.querySelector('.ly-archive-btn');
    if (arcBtn) arcBtn.addEventListener('click', function () {
      if (Diting.haptic) Diting.haptic('tap');
      openArc();
    });
    mountInsightSaveBtn();
    startInsightWatch();
    updateArcEntry();
    var immersiveBtn = el.querySelector('.ly-immersive');
    if (immersiveBtn) immersiveBtn.addEventListener('click', function () {
      if (!window.Diting || !window.Diting.shakeCast) return;
      window.Diting.shakeCast.open({
      save: function () { return saveCurrentCard(); },
      isSaved: function () { return isSavedCurrent(); },
      result: function () {
        /* 摇一摇一摇出结果，模块内立刻同步显示这一卦 */
        render(el);
        syncInsightSave();
        updateArcEntry();
      },
      share: function () {
        try {
          if (window.Diting && window.Diting.share && st.result) window.Diting.share.setHex(st.result, 'liuyao', { question: currentQuestionName() });
        } catch (e) {}
      },
        cast: function () { doShake(el); },
        build: function () {
          var r = st.result;
          /* 沉浸模式：build 时直接登记分享卡 */
          if (r && window.Diting && window.Diting.share) {
            try { window.Diting.share.setHex(r, 'liuyao', { question: currentQuestionName() }); } catch (e) {}
          }
          if (!r) return null;
          /* 沉浸模式不走模块页刷新，这里现算一次解读，阅读卡才有内容 */
          try {
            if (window.Diting && window.Diting.explain && window.Diting.insight) buildInsight(r);
          } catch (e) {}
          var back = document.getElementById('insightBody');
          return { front: hexFrontHtml(r), foot: hexFootText(r), back: back ? back.innerHTML : '' };
        }
      });
    });

    el.querySelector('.ly-shake').addEventListener('click', function () {
      /* 摇卦是"掷钱"的动作：给它一段连击式触感，出结果再补一记轻震 */
      if (window.Diting && window.Diting.haptic) window.Diting.haptic('cast');
      doShake(el);
      setTimeout(function () {
        if (window.Diting && window.Diting.haptic) window.Diting.haptic('success');
      }, 520);
    });

    // 事由变更 → 重取用神（无需重摇）
    var sySel = el.querySelector('.ly-shiyou');
    if (sySel) {
      sySel.addEventListener('change', function () {
        st.shiYou = this.value;
        /* 换问题 = 换卦：旧卦作废，必须重新摇卦才能解读。
           不能拿旧卦硬套新问题——用神一变，整卦的取象就变了。 */
        st.result = null;
        st.duan = null;
        try { if (window.Diting && window.Diting.share) window.Diting.share.clearCard(); } catch (e) {}
        try { if (window.Diting && window.Diting.insight) window.Diting.insight.clear(); } catch (e) {}
        render(el);
      });
    }

    // 手动装卦
    var gSel = el.querySelector('.ly-gender');
    if (gSel) gSel.addEventListener('change', function () {
      st.gender = this.value;
      if (st.result && st.result.ok) {
        st.duan = duanGua(st.result, st.shiYou, st.result.monthZhi, st.result.dayZhi, st.gender);
        render(el);
      }
      if (window.Diting.store) window.Diting.store.set('liuyao', { dateStr: st.dateStr, gender: st.gender, shiYou: st.shiYou });
    });

    var manualBtn = el.querySelector('.ly-manual-go');
    if (manualBtn) {
      manualBtn.addEventListener('click', function () {
        var up = el.querySelector('.ly-up').value;
        var down = el.querySelector('.ly-down').value;
        var moveN = parseInt(el.querySelector('.ly-move').value, 10) || 0;

        var u = BITS[up], d = BITS[down];
        var yao = [
          (d >> 2) & 1, (d >> 1) & 1, d & 1,
          (u >> 2) & 1, (u >> 1) & 1, u & 1
        ].map(function (v) { return { yang: v === 1, moving: false }; });
        if (moveN >= 1 && moveN <= 6) yao[moveN - 1].moving = true;

        var p = (st.dateStr || todayStr()).split('-');
        var y = parseInt(p[0], 10), m = parseInt(p[1], 10), dd = parseInt(p[2], 10);
        var jdn = C.jdn(y, m, dd);
        var dayIdx = C.dayGanZhiIndex(jdn);
        var fp = C.fourPillars({ year: y, month: m, day: dd, hour: 12, minute: 0 });

        st.result = zhuangGua(yao, dayIdx % 10);
    stampCast();
        st.result.date = y + '-' + m + '-' + dd;
        st.result.dayGz = C.ganZhiOf(dayIdx);
        st.result.dayZhi = C.ZHI[dayIdx % 12];
        st.result.dayGanIdx = dayIdx % 10;
        st.result.monthZhi = fp.pillars.month.zhi;
        st.duan = duanGua(st.result, st.shiYou, st.result.monthZhi, st.result.dayZhi, st.gender);
        render(el);
      });
    }

    render(el);
  }

  function currentQuestionName() {
    var name = '';
    SHI_YOU.forEach(function (s) { if (s.k === st.shiYou) name = s.n; });
    return name || '';
  }

  /* 规则溯源：按这一卦实际用到的判断动态生成，不写死 */
  function basisFor(r, d) {
    var ids = ['LJ-YONGSHEN-01', 'LJ-LIUQIN-01'];
    var s = (d && d.signals) || [];
    ids.push('LJ-WANGSHUAI-01');
    if (s.some(function (x) { return /旬空/.test(x.t); })) ids.push('LJ-KONG-01');
    if (s.some(function (x) { return /月破|日破/.test(x.t); })) ids.push('LJ-YUEPO-01');
    if (s.some(function (x) { return /动爻生|动爻克/.test(x.t); })) ids.push('LJ-SHENGKE-01');
    if (r.ben.lines.some(function (l) { return l.shi || l.ying; })) ids.push('LJ-SHIYING-01');
    if (r.ben.lines.some(function (l) { return l.moving; })) ids.push('LJ-DONGBIAN-01');
    if (r.monthZhi && r.dayZhi) ids.push('LJ-RICHEN-01');
    if (r.ben.lines.some(function (l) { return l.gz; })) ids.push('LJ-NAJIA-01');
    return ids;
  }

  /* 结果卡上直接可见的"针对所问"摘要 */
  function focusHtml(r, d) {
    if (!d || !d.yongShen || !window.Diting.explain) return '';
    var it = questionFocus(r, d, window.Diting.explain);
    if (!it) return '';
    return '<div class="ly-focus">' +
      '<p class="ly-focus-h">针对你所问：' + d.shiYou.n + '</p>' +
      '<p class="ly-focus-b">' + it.brief + '</p>' +
      '<p class="ly-focus-a">' + it.todo + '</p>' +
      '</div>';
  }

  function render(el) {
    var box = el.querySelector('.ly-body');
    var r = st.result;
    if (!r) {
      box.innerHTML = '<p class="hint" style="margin:0">尚未摇卦。点上方按钮起一卦。</p>';
      syncInsightSave(); updateArcEntry();
      return;
    }
    if (!r.ok) {
      box.innerHTML = '<p style="color:var(--cinnabar-lt);margin:0">' + r.message + '</p>';
      return;
    }

    var shen = '';
    SHI_YOU.forEach(function (s) { if (s.k === st.shiYou) shen = s.shen; });

    // 从上爻往下排
    var rows = '';
    for (var i = 5; i >= 0; i--) {
      var L = r.ben.lines[i];
      rows += '<div class="ly-row' + (L.moving ? ' moving' : '') + '">' +
        '<span class="ly-shen">' + L.liushen + '</span>' +
        '<span class="ly-qin">' + L.liuqin + '</span>' +
        '<span class="ly-gz">' + L.gz + '<i>' + L.wx + '</i></span>' +
        '<span class="ly-yao">' + (L.yang ? '▅▅▅▅▅' : '▅▅　▅▅') + '</span>' +
        '<span class="ly-mark">' + (L.moving ? '○' : '') + '</span>' +
        '<span class="ly-sy">' + (L.shi ? '世' : (L.ying ? '应' : '')) + '</span>' +
      '</div>';
    }

    box.innerHTML =
      '<div class="ly-hero">'+
        '<div class="ly-hero-gua">' + r.ben.name + '</div>' +
        '<div class="ly-hero-flow">' +
          '<span>' + r.ben.name + '</span>' +
          (r.bian ? '<i>→</i><span class="bian">' + r.bian.name + '</span>' : '<i>·</i><span class="bian">静卦</span>') +
        '</div>' +
        '<div class="mh-sub">' + r.ben.gong + '宫（' + r.ben.gongWx + '）· 第' + r.ben.pos + '卦 · ' +
          (r.dayGz || '') + '日</div>' +
      '</div>' +
      rows +
      (r.bian
        ? '<div class="kv" style="margin-top:14px"><span>变卦</span><b>' + r.bian.name + '</b></div>'
        : '<p class="hint" style="margin-top:14px">无动爻（静卦）。</p>') +
      duanHtml(st.duan) +
      focusHtml(r, st.duan);

    // 结果进场：先移除再重排，保证每次摇卦都重播
    box.classList.remove('ly-enter');
    void box.offsetHeight;
    box.classList.add('ly-enter');

    el.querySelector('.ly-cite').innerHTML =
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">NAJIA</b><br>' +
        '纳甲：乾纳甲壬、坤纳乙癸、震庚、巽辛、坎戊、离己、艮丙、兑丁；' +
        '阳卦顺行、阴卦逆行<br><span style="color:var(--ink-3)">出处：京房纳甲法</span></p>' +
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">SHIYING</b><br>' +
        '世应：八宫第一位世在六爻，依次 1、2、3、4、5、四、三；应爻与世相隔三位<br>' +
        '<span style="color:var(--ink-3)">出处：京房八宫世应法</span></p>' +
      '<p style="margin:0 0 10px"><b style="color:var(--gold)">LIUQIN</b><br>' +
        '六亲以卦宫五行为「我」：同我兄弟、我生子孙、我克妻财、克我官鬼、生我父母<br>' +
        '<span style="color:var(--ink-3)">出处：纳甲筮法通例</span></p>' +
      '<p style="margin:0;color:var(--ink-3)">断卦与基础伏神已实现；复杂飞伏、进退神仍为简化处理。</p>';

    buildInsight(r);
    syncInsightSave(); updateArcEntry();
    if (window.Diting.store) window.Diting.store.set('liuyao', { dateStr: st.dateStr, gender: st.gender, shiYou: st.shiYou });
  }

  /* ---------- 断语 HTML ---------- */
  function duanHtml(d) {
    if (!d) return '';
    if (!d.yongShen) {
      return '<div class="ly-duan">' +
        '<div class="ly-duan-h">断卦 · ' + d.shiYou.n + '</div>' +
        '<p class="hint" style="margin:0">' + d.text + '</p>' +
      '</div>';
    }
    var lvl = d.level === 'good' ? 'good' : (d.level === 'bad' ? 'bad' : 'flat');
    var lab = d.level === 'good' ? '旺' : (d.level === 'bad' ? '衰' : '平');
    return '<div class="ly-duan">' +
      '<div class="ly-duan-h">断卦 · ' + d.shiYou.n + '</div>' +
      '<div class="kv"><span>用神</span><b>' + (d.yongShen.fushen ? '<span class="tag flat">伏神</span> ' : '') + d.shiYou.shen + '　第' + d.yongShen.pos + '爻 ' +
        d.yongShen.gz + '（' + d.wx + '）</b></div>' +
      '<div class="kv"><span>旺衰</span><b><span class="tag ' + lvl + '">' + lab + '</span> ' +
        d.verdict + '</b></div>' +
      '<div class="kv"><span>依据</span><b>' + d.signals.map(function (s) { return s.t; }).join('、') + '</b></div>' +
      (d.shiNote ? '<p class="hint" style="margin-top:10px">' + d.shiNote + '</p>' : '') +
    '</div>';
  }

  /* ---------- 解读 ---------- */
  /* ---------- 针对「所问何事」的定向解读 ----------
     同一卦、换事由，用神与六亲配合不同，结论要落到具体事情上。 */
  function qinLines(r, q) {
    return r.ben.lines.filter(function (l) { return l.liuqin === q; });
  }
  function qinMoving(r, q) {
    return qinLines(r, q).filter(function (l) { return l.moving; });
  }
  function wxRel(a, b) {
    if (!a || !b) return '';
    if (a === b) return '同';
    if (WX_SHENG2[a] === b) return a + '生' + b;
    if (WX_SHENG2[b] === a) return b + '生' + a;
    if (WX_KE2[a] === b) return a + '克' + b;
    if (WX_KE2[b] === a) return b + '克' + a;
    return '';
  }
  function qinState(r, q) {
    var ls = qinLines(r, q);
    if (!ls.length) return { n: 0, text: '卦中不见' + q };
    var mv = ls.filter(function (l) { return l.moving; });
    return {
      n: ls.length,
      moving: mv.length,
      text: q + '共 ' + ls.length + ' 爻' + (mv.length ? '，其中第 ' + mv.map(function (l) { return l.pos; }).join('、') + ' 爻发动' : '，安静不动')
    };
  }
  function questionFocus(r, d, ex) {
    if (!d || !d.yongShen) return null;
    var key = d.shiYou.k, shen = d.shiYou.shen;
    var pts = [];
    var shi = r.ben.lines.filter(function (l) { return l.shi; })[0];
    var ying = r.ben.lines.filter(function (l) { return l.ying; })[0];
    var ywx = d.wx;
    var strength = d.score >= 1 ? '旺相' : (d.score <= -2 ? '休囚' : '平和');

    pts.push('你问的是「' + d.shiYou.n + '」，用神取「' + shen + '」——落在第 ' + d.yongShen.pos +
      ' 爻（' + d.yongShen.gz + '，' + ywx + '），' + strength + '，判为「' + d.verdict + '」。');

    if (shi && shi.wx) {
      var relShi = wxRel(shi.wx, ywx);
      var relTxt = relShi === ywx + '生' + shi.wx ? '用神生世：这件事本身对你有好处。'
        : relShi === shi.wx + '生' + ywx ? '世生用神：要你主动投入，力气花出去才有结果。'
        : relShi === shi.wx + '克' + ywx ? '世克用神：你能压住这件事，但费力。'
        : relShi === ywx + '克' + shi.wx ? '用神克世：事情反过来压你，硬推容易吃亏。'
        : '世与用神比和：你和这件事的节奏相近，成不成看后续动作。';
      pts.push('世爻（你）在 ' + shi.pos + ' 爻，' + relTxt);
    }

    var advice = '';
    switch (key) {
      case 'cai': {
        var zi = qinState(r, '子孙'), xiong = qinState(r, '兄弟');
        pts.push('财源看子孙：' + zi.text + (zi.n && zi.moving ? '——财源在动，进项有变化。' : zi.n ? '——财源在，但不主动。' : '——财源不现，这钱多半不是新起的。'));
        pts.push('阻力看兄弟：' + xiong.text + (xiong.n && xiong.moving ? '——有分夺或额外开销，先算清成本。' : xiong.n ? '——有竞争但未发动，问题不大。' : '——无明显分夺。'));
        advice = '求财这卦：先看财爻旺不旺，再看财源（子孙）动不动，最后看有没有兄弟来分。' +
          (d.score >= 1 ? '财爻旺、阻力小，可以推进，把回款节点谈清楚。'
            : d.score <= -2 ? '财爻弱，别扩大投入；先收窄成本、等财源动起来。'
            : '财爻平，能成但不厚，别把预期拉太高。');
        break;
      }
      case 'guan': {
        var fu = qinState(r, '父母');
        pts.push('文书/任命看父母：' + fu.text + (fu.moving ? '——文书、流程可能有变动，注意批复。' : '——文书层面暂时稳定。'));
        advice = '事业这卦：看官鬼（职位/压力）与父母（文书/任命）的配合。' +
          (d.score >= 1 ? '官鬼有力，机会在，主动争取任命或表态。'
            : d.score <= -2 ? '官鬼无力或受制，先守住现有位置，别主动跳。'
            : '官鬼平，有机会但需要有人推，找能说上话的人。');
        break;
      }
      case 'wen': {
        var fu2 = qinState(r, '父母'), gui = qinState(r, '官鬼');
        pts.push('文书本体看父母：' + fu2.text);
        pts.push('名次/上级看官鬼：' + gui.text + (gui.moving ? '——上层态度在变，结果可能被外部因素影响。' : ''));
        advice = '文书考试这卦：父母主文书、考场，官鬼主名次与主管方。' +
          (d.score >= 1 ? '父母旺，文书有把握，按流程走。' : d.score <= -2 ? '父母弱，准备不足或材料有问题，先补齐再交。' : '父母平，结果取决于临场发挥，别押在运气上。');
        break;
      }
      case 'fang': {
        var fu5 = qinState(r, '父母'), cai5 = qinState(r, '妻财');
        pts.push('房产本体看父母（契约/房屋）：' + fu5.text);
        pts.push('价格与资金看妻财：' + cai5.text);
        advice = '房产/置业这卦：父母看房屋与契约，妻财看价格与资金。' +
          (d.score >= 1 ? '资金面有利，可以谈；签约前把产权、交期、付款节点写清。'
            : d.score <= -2 ? '资金面偏紧或价格不利，先别下定金，等条件转好。'
            : '可以谈，但要把预算和退出条件先算清。');
        break;
      }
      case 'guansuo': {
        var gs = qinState(r, '官鬼'), fw = qinState(r, '父母');
        pts.push('官讼/对方看官鬼：' + gs.text);
        pts.push('证据/文书看父母：' + fw.text);
        advice = '官讼这卦：官鬼看对方与官方，父母看证据与文书。' +
          (d.score >= 1 ? '理据较足，先整理证据，再谈和解或推进。'
            : d.score <= -2 ? '证据或对方压力不利，优先和解，别硬打。'
            : '胜负不一边倒，先补证据，能和解就和解。');
        break;
      }
      case 'jiedai': {
        var jc = qinState(r, '妻财'), jx = qinState(r, '兄弟');
        pts.push('款项看妻财：' + jc.text);
        pts.push('分夺/成本看兄弟：' + jx.text);
        advice = '借贷这卦：妻财看款项，兄弟看分夺与额外成本。' +
          (d.score >= 1 ? '款项有回，写清期限与利息再放。'
            : d.score <= -2 ? '回收偏难，别扩大借出。'
            : '能借能还，先把条款写清。');
        break;
      }
      case 'huaiyun': {
        var hz = qinState(r, '子孙'), hf = qinState(r, '父母');
        pts.push('胎气/子女看子孙：' + hz.text);
        pts.push('长辈/规则看父母：' + hf.text);
        advice = '怀孕/求子这卦：子孙看胎气与生育力，父母看长辈与规则压力。' +
          (d.score >= 1 ? '子孙旺，状态较稳；仍以医学检查为准。'
            : d.score <= -2 ? '子孙弱，先做医学检查，别只靠卦象。'
            : '子孙平，顺其自然，配合医学。');
        break;
      }
      case 'zi': {
        var zi2 = qinState(r, '子孙'), fu3 = qinState(r, '父母');
        pts.push('子女/下属看子孙：' + zi2.text);
        pts.push('压制看父母：' + fu3.text + (fu3.moving ? '——长辈或规则层面在压，需要沟通。' : ''));
        advice = '问子女/下属这卦：子孙代表对方，父母代表长辈或规则约束。' +
          (d.score >= 1 ? '子孙旺，对方状态好或事情顺，可以放手。' : d.score <= -2 ? '子孙弱，对方吃力或事情不顺，多给支持少施压。' : '子孙平，顺着来，别急着定调。');
        break;
      }
      case 'xiong': {
        var x2 = qinState(r, '兄弟'), g2 = qinState(r, '官鬼');
        pts.push('朋友/合伙看兄弟：' + x2.text);
        pts.push('压力/官非看官鬼：' + g2.text + (g2.moving ? '——有外部压力或规则风险，合伙要把条款写死。' : ''));
        advice = '问朋友/合伙这卦：兄弟主同辈与分夺，官鬼主压力与规则风险。' +
          (d.score >= 1 ? '兄弟旺而有情，能合作，但先把分工与分配讲清。' : d.score <= -2 ? '兄弟无力或受制，合伙容易一边倒，谨慎。' : '兄弟平，可合作但不宜深度绑定。');
        break;
      }
      case 'hun': {
        var ys = ying ? ying.liuqin : '';
        pts.push('对方（应爻）临 ' + (ys || '未知') + '，与用神关系看相处基调。');
        pts.push(qinState(r, '妻财').text + '；' + qinState(r, '官鬼').text);
        advice = '婚姻/感情这卦：男以妻财为对方，女以官鬼为对方，再看应爻态度。' +
          (d.score >= 1 ? '用神有力，关系有基础，适合推进或把话说开。' : d.score <= -2 ? '用神弱，对方投入有限或时机不对，先别逼。' : '用神平，关系不冷不热，看谁先主动。');
        break;
      }
      case 'bing': {
        var g3 = qinState(r, '官鬼'), z3 = qinState(r, '子孙');
        pts.push('病势看官鬼：' + g3.text + (g3.moving ? '——症状在变，注意反复。' : ''));
        pts.push('医药/恢复看子孙：' + z3.text + (z3.n ? '——有可用的手段，按医嘱走。' : '——子孙不现，别自己乱试。'));
        advice = '疾病这卦：官鬼代表病势，子孙代表医药与恢复力。' +
          (d.score <= -2 ? '官鬼旺而子孙弱，尽快就医、别拖，按正规方案。' : '病情有可控空间，但术数不能替代诊断，务必看医生。');
        break;
      }
      case 'chu': {
        var fu4 = qinState(r, '父母');
        pts.push('出行看父母（车船/行程）：' + fu4.text);
        pts.push(shi ? '世爻在 ' + shi.pos + ' 爻' + (shi.moving ? '且发动——你自己就是变数，行程随时改。' : '安静——按计划走即可。') : '');
        advice = '出行这卦：看父母（车船）与世爻。' +
          (d.score >= 1 ? '父母有力，行程顺，可按时出发。' : d.score <= -2 ? '父母弱，容易延误或改期，留足缓冲。' : '父母平，能走，但别把时间排太满。');
        break;
      }
      case 'yuan': {
        var fu5 = qinState(r, '父母'), mvCount = qinMoving(r, '父母').length;
        pts.push('远行看父母（舟车）+ 世应：' + fu5.text + (mvCount ? '——舟车有动象，行程会有调整。' : ''));
        advice = '远行/迁移这卦：父母主舟车与落地，世应看你和目的地/对方的配合。' +
          (d.score >= 1 ? '父母旺，迁得动、落得稳，可定行程。' : d.score <= -2 ? '父母弱，迁移费周折，能缓则缓。' : '父母平，能迁但成本不低，先算账。');
        break;
      }
      default:
        advice = '按用神旺衰与世应关系判断，别只看卦名。';
    }

    if (d.yingQi && d.yingQi.when) {
      pts.push('时间点看应期：' + d.yingQi.when + (d.yingQi.far ? '（偏远期）' : '（偏近期）') + '。');
    }

    return ex.item({
      title: '针对你所问：' + d.shiYou.n,
      subtitle: '用神 ' + shen + ' · ' + strength,
      level: d.level,
      brief: pts[0],
      why: pts.slice(1).join('\n\n'),
      todo: advice,
      caution: '这一段是按你选的事由做的定向取象。要改问题，先切「所问何事」再看——用神变了，结论也会变。',
      more: '六爻不是「一卦一个吉凶」，而是「同一卦，问不同事，看法不同」。',
      source: '六爻 · 用神取法 + 六亲配合（《增删卜易》）',
      ruleId: 'LJ-QUESTION-01',
      confidence: 'common'
    });
  }

  /* ---------- 摇一摇前卡（存档合集也用它，保证完全同款） ---------- */
  function hexFrontHtml(r, qName) {
    var name = (qName != null && qName !== '') ? qName : currentQuestionName();
    var rows = r.ben.lines.slice().sort(function (a, b) { return b.pos - a.pos; });
    var anyMoving = rows.some(function (l) { return l.moving; });
    var bars = rows.map(function (l) {
      return '<div class="sc-yao' + (l.moving ? ' moving gold' : '') + '">' +
        (l.shi ? '<b class="sc-pos">世</b>' : (l.ying ? '<b class="sc-pos">应</b>' : '')) +
        (l.yang
          ? '<i class="sc-line"></i>'
          : '<i class="sc-line half"></i><i class="sc-line half"></i>') +
        (l.moving ? '<em class="sc-mark">' + (l.yang ? '○' : '×') + '</em>' : '') +
        '</div>';
    }).join('');
    return '<div class="sc-gua">' +
      '<div class="sc-gua-name">' + r.ben.name + '</div>' +
      (name ? '<div class="sc-gua-q">' + name + '</div>' : '') +
      '<div class="sc-gua-meta">' + r.ben.up + '上 · ' + r.ben.down + '下 · ' + r.ben.gong + '宫' +
        (r.ben.gongWx ? '（' + r.ben.gongWx + '）' : '') +
        (anyMoving ? '' : ' <span class="sc-gua-tag">静卦</span>') + '</div>' +
      '<div class="sc-gua-lines">' + bars + '</div>' +
      (anyMoving ? '<div class="sc-gua-legend">○ 老阳动 · × 老阴动</div>' : '') +
      '</div>';
  }
  function hexFootText(r) {
    return (r.bian ? '本卦 ' + r.ben.name + ' → 变卦 ' + r.bian.name : '静卦 · ' + r.ben.name) +
      ' · ' + (r.dayGz || '') + '日 · 动爻 ' +
      r.ben.lines.filter(function (l) { return l.moving; }).length + ' 个';
  }

  /* 主结论：保持原句式「得「卦名」——旺相/平平/衰弱，短术语」。
     不把问事类别、行动建议塞进主结论，细解仍在下方。 */
  function primaryConclusion(r, d, moving) {
    if (!d || !d.yongShen) {
      return moving.length ? '用神不上卦，动中看变' : '用神不上卦，静待其时';
    }
    var level = d.level === 'good' ? '旺相' : (d.level === 'bad' ? '衰弱' : '平平');
    var y = d.yongShen;
    var shi = r.ben.lines.filter(function (l) { return l.shi; })[0];
    var ying = r.ben.lines.filter(function (l) { return l.ying; })[0];
    var sig = (d.signals || []).map(function (x) { return x.t; }).join('|');
    var tail;
    if (y.fushen) tail = '伏神待透';
    else if (shi && shi.liuqin === d.shiYou.shen) tail = '用神持世';
    else if (y.zhi === r.monthZhi) tail = '临月建';
    else if (y.zhi === r.dayZhi) tail = '临日辰';
    else if (y.moving) tail = /合/.test(sig) ? '动而逢合' : '动而待变';
    else if (/旬空/.test(sig)) tail = '旬空待填';
    else if (/月破|日破/.test(sig)) tail = '破而待合';
    else if (!moving.length) tail = '六爻安静';
    else if (shi && ying) {
      tail = shi.wx === ying.wx ? '世应比和'
        : (WX_SHENG2[shi.wx] === ying.wx ? '世应相生'
          : (WX_SHENG2[ying.wx] === shi.wx ? '应生世'
            : (WX_KE2[shi.wx] === ying.wx ? '世克应' : '应克世')));
    } else {
      tail = level === '旺相' ? '得令可用' : (level === '衰弱' ? '受制难成' : '需看时机');
    }
    return level + '，' + tail;
  }

  function buildInsight(r, dIn) {
    /* 结果出来就登记分享卡数据（模块页与摇一摇共用） */
    try {
      if (window.Diting && window.Diting.share) window.Diting.share.setHex(r, 'liuyao', { question: d && d.shiYou ? d.shiYou.n : currentQuestionName() });
    } catch (e) {}
    if (!window.Diting.explain || !window.Diting.insight) return;
    var ex = window.Diting.explain;
    var items = [];
    var d = dIn || st.duan;
    var moving = r.ben.lines.filter(function (l) { return l.moving; });
    var shiLine = r.ben.lines.filter(function (l) { return l.shi; })[0];
    var yingLine = r.ben.lines.filter(function (l) { return l.ying; })[0];

    /* ===== 1. 综合：把卦翻译成局面 ===== */
    var pts = [];
    if (d && d.yongShen) {
      pts.push({ text: '你问的是「' + d.shiYou.n + '」，所以这一卦先取用神「' + d.shiYou.shen +
        '」，再看它旺不旺、有没有爻来生它或克它——下面所有判断都围绕这件事展开。' });
    }
    var up = r.ben.up, down = r.ben.down;
    var upT = TRIGRAM[up] || {}, downT = TRIGRAM[down] || {};

    pts.push({ text: '上卦是' + up + '（' + upT.xiang + '，主' + upT.de + '），下卦是' + down +
      '（' + downT.xiang + '，主' + downT.de + '）。' +
      '合起来看：' + (up === '坎' ? '底下已经在动，上面却压着一层险——不是猛冲的时候。'
        : up === '艮' ? '底下想动，上面堵着，多半卡在某一关。'
        : up === '坤' ? '底下动而外面是顺的，不张扬就推得动。'
        : up === '震' ? '外面也是动的，事情变化快，别指望它自己停下。'
        : down === '坎' ? '根子上就带着风险，先别急着铺开。'
        : '内外两层，' + downT.de + '遇上' + upT.de + '，要看哪一头更重。') });

    if (shiLine) {
      pts.push({ text: '世爻（你）在 ' + shiLine.pos + ' 爻，临' + shiLine.liuqin + '——' +
        (LIUQIN_MEAN[shiLine.liuqin] || '') + '。' +
        (shiLine.pos <= 2 ? '你在这件事里偏内、偏被动，靠守不靠攻。'
          : shiLine.pos >= 4 ? '你在局中偏外、偏主动，能左右走向。'
          : '你在中间位置，进退都留有余地。') });
    }

    if (moving.length) {
      pts.push({ text: '动爻在 ' + moving.map(function (l) { return l.pos; }).join('、') + '——变化从这几处起。' +
        (moving.some(function (l) { return l.pos <= 2; }) ? '事情从根上就在变，不是表面问题。' : '') +
        (moving.some(function (l) { return l.pos >= 5; }) ? '关键在决策层或收尾阶段。' : '') });
    }
    if (r.bian) pts.push({ text: '变卦「' + r.bian.name + '」，这是走向。' + bianHint(r) });

    if (d && d.yongShen) {
      pts.push({ text: '所问之事看「' + d.shiYou.shen + '」——落在第 ' + d.yongShen.pos + ' 爻（' +
        d.yongShen.gz + '，' + d.wx + '），' + d.verdict + '。' });
      if (d.shiNote) pts.push({ text: d.shiNote });
    } else if (d && !d.yongShen) {
      pts.push({ text: d.text + ' 所以这一卦先不给吉凶，只给局面。' });
    }

    items.push(ex.summary({
      headline: '得「' + r.ben.name + '」——' + primaryConclusion(r, d, moving),
      points: pts,
      advice: d && d.yongShen
        ? (d.level === 'good' ? '可以推。卦给的是方向和阻力点，具体怎么做仍在你手上。'
          : d.level === 'bad' ? '宜守。这个阶段硬推容易反向，先稳住再看。'
          : '时机未明。先做准备别急着表态，等一等反而清楚。')
        : (moving.length
          ? '动爻已现，说明事情正在变。这时候最有用的不是求结论，而是看清哪里在变。'
          : '六爻安静，短期不会有大的起伏。适合守成、观察，不适合开新局。'),
      confidence: 'common'
    }));

    /* ===== 1.2 针对「所问何事」的定向解读 ===== */
    (function () {
      var focus = questionFocus(r, d, ex);
      if (focus) items.push(focus);
    })();

    /* ===== 1.5 应期：旺衰之后最该回答的问题 ===== */
    if (d && d.yongShen && d.yingQi) {
      items.push(ex.item({
        title: '应期：什么时候见分晓',
        subtitle: d.yingQi.when + (d.yingQi.far ? ' · 远期' : ' · 近期'),
        level: 'flat',
        brief: d.yingQi.how.split('\n')[0],
        why: d.yingQi.how + '\n\n为什么看这个字：' +
          '六爻断应期，看的是「用神什么时候被激活」。\n' +
          '· 用神安静 → 要到与它同支的日子（值）才动\n' +
          '· 用神发动 → 动爻需要被合住才着落（合）\n' +
          '· 用神被冲 → 冲散了要等合回来或值回来\n' +
          '地支十二个字轮一圈是一个月，所以应期最短是当天，最长按月推。',
        todo: '· 把「' + d.yingQi.when + '」记下来：找到日历上最近的那一天，或者那个月。\n' +
          '· 那天前后留意事情有没有动静——有，则卦验；没有，说明这一卦问的不是这件事。\n' +
          '· 不要提前干预：应期是「到来」的时间，不是「你该动手」的时间。动手的时机看用神旺衰。',
        caution: '应期是六爻里最容易「事后套」的一环——人总能找到一个日子说「就是那天」。' +
          '所以看应期要事先记下日期，事后再对，否则没有验证价值。',
        more: '很多人只问吉凶不问应期。其实应期才是可证伪的部分：' +
          '吉凶模糊，日期具体。愿意说日期的判断，才值得信。',
        source: '纳甲筮法 · 应期取法（值/合/冲）',
        ruleId: 'LIUYAO-YINGQI',
        confidence: 'common'
      }));
    }

    /* ===== 1.6 事象：同一用神，问不同事落点不同 ===== */
    if (d && d.yongShen && d.shiXiang) {
      items.push(ex.item({
        title: '事象：这一卦具体落到哪',
        subtitle: d.shiYou.n,
        level: d.level,
        brief: d.shiXiang.split('\n')[0],
        why: d.shiXiang + '\n\n为什么同一个用神，问不同事、说法不同：\n' +
          '用神是「这件事的核心爻」，但事不一样，这个爻代表的东西就不一样。\n' +
          '· 问财，妻财是钱\n· 问婚，妻财是女方（男命）\n· 问病，官鬼是病\n· 问事业，官鬼是职位\n' +
          '所以必须先定「所问何事」，再看那个爻——直接看卦名断吉凶，是外行做法。',
        todo: '· 对照你问的那件事看：上面说的是「能成/不成」还是「成的程度」。\n' +
          '· 如果事象与你实际情况不符，先查是不是问题选错了——' +
          '用神取错，整卦都偏。\n' +
          '· 同一件事不要反复摇。卦应一事，摇第二次就不准了。',
        caution: '事象里凡涉及病、讼、生死的，只能当思路参考。' +
          '六爻不能替代医生、律师和任何专业判断——这一点不比八字宽松。',
        more: '六爻最实在的用法不是「算准」，是「把问题逼具体」。' +
          '你选「求财」还是「事业」，逼你先说清自己要问的到底是什么。' +
          '很多人摇完才发现，自己其实没想清楚要问什么。',
        source: '纳甲筮法 · 用神事象',
        ruleId: 'LIUYAO-SHIXIANG',
        confidence: 'common'
      }));
    }

    /* ===== 2. 卦象拆解 ===== */
    items.push(ex.item({
      title: r.ben.name + '：' + upT.xiang + '上' + downT.xiang + '下',
      subtitle: r.ben.gong + '宫 · 第' + r.ben.pos + '卦',
      level: 'flat',
      brief: '外卦' + up + '是' + upT.xiang + '，管外部、管对方；内卦' + down + '是' +
        downT.xiang + '，管你自己、管事情的起点。',
      why: '六十四卦都是两卦相叠。下卦（内卦）代表开端和你的位置，上卦（外卦）代表外部环境与对方态势。\n' +
        '· ' + up + '：' + upT.xiang + '——' + upT.de + '（应人：' + upT.ren + '；应身：' + upT.body + '）\n' +
        '· ' + down + '：' + downT.xiang + '——' + downT.de + '（应人：' + downT.ren + '；应身：' + downT.body + '）',
      todo: '问事时把两层对上：近况看下卦（' + downT.xiang + '），外部看上卦（' + upT.xiang + '）。两边不搭，就是内外有矛盾。',
      caution: '取象很灵活。同样是坎，问病是「险」，问财是「流动」，问人是「算计」。别死扣一个字。',
      more: '只看卦名不看结构。卦名是概括，结构才告诉你问题出在哪一层。',
      source: '八卦取象',
      ruleId: 'LY-TRIGRAM',
      confidence: 'common'
    }));

    /* ===== 3. 世应 ===== */
    if (shiLine && yingLine) {
      var sw = shiLine.wx, yw = yingLine.wx, rel = '';
      if (sw === yw) rel = '世应同属' + sw + '，比和——你与对方力量相当，谈得拢，但谁都不肯先让。';
      else if (WX_SHENG2[sw] === yw) rel = '世生应——你在迁就对方，付出多、回报慢。';
      else if (WX_SHENG2[yw] === sw) rel = '应生世——对方在帮你，这事有人搭手。';
      else if (WX_KE2[sw] === yw) rel = '世克应——你压得住对方，主动权在你，但得一直使劲。';
      else if (WX_KE2[yw] === sw) rel = '应克世——对方压你，这件事你说了不算。';

      var LORE_LQ = (window.Diting.liuyaoLore || {}).LIUQIN || {};
      var shiInfo = LORE_LQ[shiLine.liuqin];

      items.push(ex.item({
        title: '世 ' + shiLine.pos + ' 爻 · 应 ' + yingLine.pos + ' 爻',
        subtitle: shiLine.gz + ' ／ ' + yingLine.gz,
        level: 'flat',
        brief: '世爻是你，应爻是对方或这件事本身。' + rel,
        why: '世应相隔三爻（1 对 4、2 对 5、3 对 6）。\n' +
          '· 世爻 ' + shiLine.gz + '，属' + sw + '，临' + shiLine.liuqin + '\n' +
          '· 应爻 ' + yingLine.gz + '，属' + yw + '，临' + yingLine.liuqin + '\n' +
          '看两者五行生克，就知道这段关系里谁主动、谁受制。',
        todo: (shiInfo ? '世爻临' + shiLine.liuqin + '——' + shiInfo.essence + '\n' +
            '它管的是：' + shiInfo.things.slice(0, 3).join('、') + '。\n\n' : '') +
          (rel.indexOf('应克世') >= 0
            ? '别硬顶。换个时间、换个对象，或者先退一步。'
            : rel.indexOf('世克应') >= 0
            ? '主动权在你，但「克」是要用力的。想清楚值不值得一直使劲。'
            : rel.indexOf('应生世') >= 0
            ? '有人在帮你，别自己扛。该开口的时候开口。'
            : '力量相当，结果取决于谁先松口。'),
        caution: '世应只是一层。真正断事还要看用神落在哪、旺不旺。',
        more: '把世应当成「我 vs 他」的输赢。它说的是关系性质，不是判决。',
        source: shiInfo ? shiInfo.source : '京房世应法',
        ruleId: 'LY-SHIYING',
        confidence: 'verified'
      }));
    }

    /* ===== 3. 断卦：用神怎么判 ===== */
    var LORE_LQ2 = (window.Diting.liuyaoLore || {}).LIUQIN || {};
    /* 事由标识（cai/guan/wen…）→ 知识库里用的关键词 */
    var ASK_KW = {
      cai: '财', guan: '事业', wen: '考试', zi: '子女',
      xiong: '合伙', hun: '婚', bing: '病', chu: '出门', yuan: '差旅'
    };
    function pickAsk(askMap, key) {
      if (!askMap || !key) return null;
      var kw = ASK_KW[key];
      if (!kw) return null;
      for (var k in askMap) {
        if (k.indexOf(kw) >= 0) return askMap[k];
      }
      return null;
    }

    if (d && d.yongShen) {
      var lvl = d.level === 'good' ? 'good' : (d.level === 'bad' ? 'bad' : 'flat');
      var yongInfo = LORE_LQ2[d.shiYou.shen];
      var askSpecific = pickAsk(yongInfo && yongInfo.askMap,
        d.shiYou.key || st.shiYou);

      items.push(ex.item({
        title: '用神 ' + d.shiYou.shen,
        subtitle: '第' + d.yongShen.pos + '爻 ' + d.yongShen.gz + ' · ' + d.wx,
        level: lvl,
        brief: '你问「' + d.shiYou.n + '」，用神就取「' + d.shiYou.shen + '」' +
          (yongInfo ? '——' + yongInfo.essence : '。'),
        why: (yongInfo
            ? '【这个用神管什么】\n' +
              yongInfo.things.map(function (t) { return '· ' + t; }).join('\n') +
              '\n\n【它旺时】' + yongInfo.strong +
              '\n【它衰时】' + yongInfo.weak +
              (askSpecific ? '\n\n【你这一问】' + askSpecific : '')
            : '') +
          '\n\n【怎么判旺衰】\n' +
          '· 月建或日辰生扶 → 旺\n' +
          '· 动爻来生 → 助；动爻来克 → 阻\n' +
          '· 旬空、月破、日破 → 减分',
        todo: '判下来：' + d.verdict + '（' + (d.score > 0 ? '+' : '') + d.score + ' 分）\n依据：' +
          d.signals.map(function (s) {
            return '· ' + s.t + (s.note ? '（' + s.note + '）' : '');
          }).join('\n') +
          (yongInfo ? '\n\n还要留意：' + yongInfo.caution : ''),
        caution: '本版只算月建、日辰、动爻、旬空、月破。三合六合、伏神、进退神都没算——所以是粗断，别当定论。',
        more: '把用神当「固定答案」。同一件事，不同的人问、不同的时间问，用神可能不同（比如问病，官鬼是病、子孙是药）。',
        source: yongInfo ? yongInfo.source : '纳甲筮法 · 用神旺衰',
        ruleId: 'LY-DUAN',
        confidence: 'common'
      }));
    }
    /* ===== 4. 动爻与变卦 ===== */
    var LORE_YAO = (window.Diting.liuyaoLore || {}).YAO || {};
    if (moving.length) {
      items.push(ex.item({
        title: '动爻 ' + moving.map(function (l) { return l.pos; }).join('、'),
        subtitle: '变为「' + (r.bian ? r.bian.name : '—') + '」',
        level: 'flat',
        brief: '动的这几爻，就是事情真正在变的地方。',
        why: moving.map(function (l) {
          return l.pos + '爻 ' + l.gz + '（' + l.liuqin + '，' + l.liushen + '）发动';
        }).join('\n'),
        todo: moving.map(function (l) {
          var y = LORE_YAO[l.pos];
          return y ? '· ' + y.name + '（' + y.role + '）：' + y.moving +
            '\n  这一位对应的人：' + y.person + '；对应身体：' + y.body
            : '· ' + l.pos + '爻发动';
        }).join('\n\n'),
        caution: '动爻多不等于事多。有时只是过程曲折，结局并不坏。',
        more: '见动就慌。动是常态——静卦反而往往意味着僵住了。',
        source: '爻位通例',
        ruleId: 'LY-MOVE',
        confidence: 'common'
      }));
    } else {
      items.push(ex.item({
        title: '静卦',
        subtitle: '六爻皆不动',
        level: 'flat',
        brief: '没有动爻，事情短期不会有大起伏。以本卦为主看，不用管变卦。',
        why: '摇得少阳少阴，无老阳老阴，故不动、无变卦。',
        todo: '静卦宜守。适合观察、准备、按部就班。\n' +
          (shiLine && LORE_YAO[shiLine.pos]
            ? '你的世爻在' + LORE_YAO[shiLine.pos].name + '（' + LORE_YAO[shiLine.pos].role + '）：' +
              LORE_YAO[shiLine.pos].static
            : ''),
        caution: '静不等于好。有些静卦是僵住了，要看用神旺不旺才知道是稳还是滞。',
        more: '以为静卦一定没事。静只说明没有变化，好坏还要看用神。',
        source: '纳甲筮法通例',
        ruleId: 'LY-STATIC',
        confidence: 'verified'
      }));
    }

    /* ===== 5. 变卦走向 ===== */
    if (r.bian) {
      items.push(ex.item({
        title: '变卦 ' + r.bian.name,
        subtitle: '事情的去向',
        level: 'flat',
        brief: '本卦是现在，变卦是之后。' + bianHint(r),
        why: '变卦由动爻变化而来：阳爻动则变阴，阴爻动则变阳。\n' +
          '· 本卦「' + r.ben.name + '」——当下的局面\n' +
          '· 变卦「' + r.bian.name + '」——演变后的样子',
        todo: '把两个卦名连起来读：从「' + r.ben.name + '」走向「' + r.bian.name + '」。',
        caution: '变卦不是最终答案。六爻看的是当下的气，隔几天再摇，卦就变了。',
        more: '只看本卦不看变卦。本卦说现在，变卦说往哪走。',
        source: '纳甲筮法通例',
        ruleId: 'LY-BIAN',
        confidence: 'verified'
      }));
    }

    window.Diting.insight.set(items);
  }

  /* 变卦的方向提示 */
  function bianHint(r) {
    if (!r.bian) return '';
    var bn = r.bian.name;
    if (bn.indexOf('无妄') >= 0) return '无妄是「不妄动」——变到这里，最怕自己多想、乱动。';
    if (bn.indexOf('既济') >= 0) return '既济是「已成」——事情会落定，但定了之后容易松懈。';
    if (bn.indexOf('未济') >= 0) return '未济是「未成」——还差最后一步，急不得。';
    if (bn.indexOf('泰') >= 0) return '泰是「通」——走向是顺的，上下通气。';
    if (bn.indexOf('否') >= 0) return '否是「塞」——走向是堵的，这时候要收不要放。';
    if (bn.indexOf('复') >= 0) return '复是「回头」——事情会绕回原点，或者有回头路。';
    if (bn.indexOf('损') >= 0) return '损是「减」——要舍掉一些，才拿得住剩下的。';
    if (bn.indexOf('益') >= 0) return '益是「增」——越往后越顺，有增量。';
    if (bn.indexOf('蹇') >= 0) return '蹇是「难行」——路不好走，绕道比硬闯强。';
    if (bn.indexOf('解') >= 0) return '解是「解开」——卡住的地方会松。';
    if (bn.indexOf('归妹') >= 0) return '归妹是「有所归」——事情会落到具体去处，但未必如意。';
    if (bn.indexOf('屯') >= 0) return '屯是「初生之难」——刚起步，别急着要结果。';
    if (bn.indexOf('需') >= 0) return '需是「等待」——该等的时候等，不是消极。';
    if (bn.indexOf('讼') >= 0) return '讼是「争」——后面可能有争执或对立。';
    if (bn.indexOf('师') >= 0) return '师是「众」——事情会牵扯到更多人。';
    return '变卦是走向，不是判决。它提示后面会变成什么样，不是一定成或不成。';
  }


  /* ============================================================
     我的卦象（本地存档）
     ============================================================ */
  var arc = {
    layer: null, scroll: null, focus: null, focusRec: null,
    backToken: null, confirmId: null, confirmTimer: 0
  };
  var insightSaveBtn = null;

  function arcTime(ts) {
    var d = ts ? new Date(ts) : new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function arcDayKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function arcDayLabel(key) {
    var today = todayStr();
    if (key === today) return '今天';
    var y = new Date(); y.setDate(y.getDate() - 1);
    var yk = y.getFullYear() + '-' + pad(y.getMonth() + 1) + '-' + pad(y.getDate());
    if (key === yk) return '昨天';
    var p = key.split('-');
    return p[0] + '.' + p[1] + '.' + p[2];
  }
  function arcStatusText(s) {
    return s === 'hit' ? '已应验' : (s === 'miss' ? '未应验' : '待观察');
  }

  /* 迷你前卡：同一套 .sc-card/.sc-front 结构，靠 CSS 缩放成合集卡 */
  function arcMiniHtml(rec) {
    return '<div class="hx-mini-wrap">' +
      '<span class="hx-dot s-' + (rec.status || 'pending') + '" title="' + arcStatusText(rec.status) + '"></span>' +
      '<div class="hx-mini">' +
        '<div class="sc-card hx-mini-card">' +
          '<div class="sc-face">' +
          '<div class="sc-front">' +
            '<div class="sc-front-main">' + hexFrontHtml(rec.r, rec.question) + '</div>' +
            '<div class="sc-front-foot">' + hexFootText(rec.r) + '</div>' +
          '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function arcRecordFor(r, d) {
    if (!r || !r.ben || !d || !d.shiYou) return null;
    var at = st.castAt ? new Date(st.castAt) : new Date();
    return {
      castId: st.castId || ('legacy' + (st.castAt || Date.now())),
      castAt: st.castAt || Date.now(),
      date: st.dateStr,
      timeStr: pad(at.getHours()) + ':' + pad(at.getMinutes()),
      dayGz: r.dayGz, monthZhi: r.monthZhi, dayZhi: r.dayZhi,
      shiYou: d.shiYou.k,
      question: d.shiYou.n,
      r: JSON.parse(JSON.stringify(r)),
      duan: JSON.parse(JSON.stringify(d)),
      status: 'pending'
    };
  }

  function isSavedCurrent() {
    if (!window.Diting || !Diting.archive || !st.result || !st.duan) return false;
    var rec = arcRecordFor(st.result, st.duan);
    return rec ? Diting.archive.has(rec) : false;
  }

  function saveCurrentCard() {
    if (!window.Diting || !Diting.archive) return { ok: false, reason: 'no-store' };
    var rec = arcRecordFor(st.result, st.duan);
    if (!rec) return { ok: false, reason: 'no-result' };
    /* 已保留 → 再点一次取消保留 */
    var existId = Diting.archive.find(rec);
    if (existId) {
      Diting.archive.remove(existId);
      if (Diting.haptic) Diting.haptic('tap');
      syncInsightSave();
      updateArcEntry();
      return { ok: true, saved: false };
    }
    var res = Diting.archive.add(rec);
    if (res.ok && Diting.haptic) Diting.haptic('success');
    if (res.reason === 'dupe' && Diting.haptic) Diting.haptic('tap');
    syncInsightSave();
    updateArcEntry();
    return { ok: res.ok, saved: !!(res.ok || res.reason === 'dupe'), reason: res.reason };
  }

  /* ---------- 解读栏里的「保留」按钮 ---------- */
  function mountInsightSaveBtn() {
    if (insightSaveBtn) return;
    var head = document.querySelector('#insight .insight-head');
    if (!head) return;
    var btn = document.createElement('button');
    btn.id = 'insightSaveIcon';
    btn.className = 'insight-save-icon';
    btn.type = 'button';
    btn.setAttribute('aria-label', '保留这一卦');
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>保留</span>';
    btn.addEventListener('click', function () {
      var res = saveCurrentCard();
      if (res.ok) {
        var saved = !!res.saved;
        btn.classList.toggle('saved', saved);
        btn.querySelector('span').textContent = saved ? '已保留' : '保留';
        btn.setAttribute('aria-label', saved ? '已保留（再点取消）' : '保留这一卦');
      } else if (res.reason === 'full') {
        btn.querySelector('span').textContent = '已满';
        setTimeout(function () { btn.querySelector('span').textContent = btn.classList.contains('saved') ? '已保留' : '保留'; }, 1600);
      }
    });
    var anchor = document.getElementById('insightShareIcon') || head.querySelector('.insight-close');
    if (anchor) head.insertBefore(btn, anchor); else head.appendChild(btn);
    insightSaveBtn = btn;
  }

  function syncInsightSave() {
    if (!insightSaveBtn) mountInsightSaveBtn();
    if (!insightSaveBtn) return;
    var show = window.__MODULE_ID === 'liuyao' && !!(st.result && st.duan);
    var saved = show && isSavedCurrent();
    insightSaveBtn.classList.toggle('show', show);
    insightSaveBtn.classList.toggle('saved', saved);
    insightSaveBtn.querySelector('span').textContent = saved ? '已保留' : '保留';
    insightSaveBtn.setAttribute('aria-label', saved ? '已保留' : '保留这一卦');
  }

  function startInsightWatch() {
    var el = document.getElementById('insight');
    if (!el) { setTimeout(startInsightWatch, 90); return; }
    mountInsightSaveBtn();
    syncInsightSave();
    document.addEventListener('diting:module', syncInsightSave);
    if (window.MutationObserver) {
      new MutationObserver(function () { syncInsightSave(); })
        .observe(el, { attributes: true, attributeFilter: ['class'] });
      window.setInterval(function () {
        if (!el.classList.contains('open') && document.documentElement.classList.contains('hx-reading')) {
          document.documentElement.classList.remove('hx-reading');
        }
      }, 220);
    }
  }

  /* ---------- 合集入口 ---------- */
  function updateArcEntry() {
    var btn = document.querySelector('.ly-archive-btn');
    if (!btn || !window.Diting || !Diting.archive) return;
    var n = btn.querySelector('.n');
    if (n) n.textContent = Diting.archive.count();
  }

  /* ---------- 合集层 ---------- */
  function buildArcLayer() {
    if (arc.layer) return;
    var el = document.createElement('div');
    el.className = 'hx-layer';
    el.innerHTML =
      '<div class="hx-head">' +
        '<button class="hx-exit" type="button">退出</button>' +
        '<div class="hx-title">我的卦象<em class="hx-n">0</em></div>' +
      '</div>' +
      '<div class="hx-scroll"><div class="hx-inner"></div></div>' +
      '<div class="hx-foot-hint">点击卡片查看 · 展开后上滑删除</div>' +
      '<div class="hx-focus" aria-hidden="true"></div>';
    document.body.appendChild(el);
    arc.layer = el;
    arc.scroll = el.querySelector('.hx-inner');
    arc.focus = el.querySelector('.hx-focus');

    el.querySelector('.hx-exit').addEventListener('click', closeArc);
    el.addEventListener('click', onArcClick);
    bindFocusGesture();
  }

  function arcItemHtml(rec, seq) {
    return '<button class="hx-item" type="button" data-id="' + rec.id + '" data-act="focus"' +
      ' aria-label="' + (rec.r.ben.name || '') + ' ' + (rec.question || '') + ' ' + arcStatusText(rec.status) + '">' +
      arcMiniHtml(rec) +
      '<span class="hx-meta"><b>' + arcTime(rec.ts) + '</b><i>第 ' + seq + ' 卦</i></span>' +
      '</button>';
  }

  function emptyArcHtml() {
    return '<div class="hx-empty">' +
      '<div class="hx-empty-card"><span>待收</span></div>' +
      '<p class="hx-empty-t">摇一卦后点「保留」，这一卦就收在这里</p>' +
      '<p class="hx-empty-s">可回看 · 可标记应验 · 可再分享</p>' +
      '<button class="hx-empty-go" type="button">去摇一卦</button>' +
      '<p class="hx-empty-note">保留的卦只存在本机，不上传</p>' +
      '</div>';
  }

  function renderArc() {
    if (!arc.scroll) return;
    var items = (window.Diting && Diting.archive) ? Diting.archive.list() : [];
    var total = items.length;
    var headN = arc.layer ? arc.layer.querySelector('.hx-n') : null;
    if (headN) headN.textContent = total;
    var foot = arc.layer ? arc.layer.querySelector('.hx-foot-hint') : null;
    if (foot) foot.style.opacity = (total && !(arc.focus && arc.focus.classList.contains('on'))) ? '1' : '0';
    updateArcEntry();
    if (!items.length) {
      arc.scroll.innerHTML = emptyArcHtml();
      return;
    }
    var html = '', lastKey = null, open = false;
    items.forEach(function (rec, i) {
      var key = arcDayKey(rec.ts);
      if (key !== lastKey) {
        if (open) html += '</div>';
        html += '<div class="hx-day">' + arcDayLabel(key) + '</div><div class="hx-grid">';
        open = true; lastKey = key;
      }
      try { html += arcItemHtml(rec, total - i); } catch (err) { /* 跳过结构不完整的旧记录，避免整页崩掉 */ }
    });
    if (open) html += '</div>';
    arc.scroll.innerHTML = html;
    /* 迷你卡按列宽缩放到 156px 设计宽 */
    requestAnimationFrame(function () {
      var itemsEls = arc.scroll.querySelectorAll('.hx-item');
      for (var i = 0; i < itemsEls.length; i++) itemsEls[i].classList.add('hx-in');
    });
  }

  function openArc() {
    buildArcLayer();
    renderArc();
    arc.layer.classList.add('on');
    document.documentElement.classList.add('hx-open');
    if (Diting.back) arc.backToken = Diting.back.push(function () {
      if (!arc.layer || !arc.layer.classList.contains('on')) return false;
      if (arc.focus.classList.contains('turning') && arc.flipReturning) return true;
      if (arc.focus.classList.contains('reading') || arc.focus.classList.contains('turning')) {
        flipFocus(false); return true;
      }
      if (arc.focus.classList.contains('on')) { unfocusArc(); return true; }
      closeArc(); return true;
    });
    if (Diting.haptic) Diting.haptic('select');
  }

  function closeArc() {
    if (!arc.layer) return;
    if (arc.focus.classList.contains('on')) unfocusArc(true);
    arc.layer.classList.remove('on');
    document.documentElement.classList.remove('hx-open');
    document.documentElement.classList.remove('hx-reading');
    if (Diting.back && arc.backToken) { Diting.back.remove(arc.backToken); arc.backToken = null; }
  }

  /* ---------- 聚焦：直接套用摇一摇的结果卡场景 ---------- */
  function arcTimeFull(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) +
      ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function focusMarkup(rec) {
    var status = rec.status || 'pending';
    return '<button class="hx-exit-focus" type="button">退出</button>' +
      '<div class="sc-stage sc-on hx-stage">' +
        '<div class="sc-tilt hx-tilt"><div class="sc-tilt-in">' +
          '<div class="sc-card hx-focus-card">' +
            '<div class="sc-face sc-front">' +
              '<div class="hx-card-time">' + arcTimeFull(rec.ts) + '</div>' +
              '<div class="sc-front-main">' + hexFrontHtml(rec.r, rec.question) + '</div>' +
              '<div class="hx-chips">' +
                '<button type="button" data-status="pending" class="' + (status === 'pending' ? 'on' : '') + '">待观察</button>' +
                '<button type="button" data-status="hit" class="' + (status === 'hit' ? 'on' : '') + '">已应验</button>' +
                '<button type="button" data-status="miss" class="' + (status === 'miss' ? 'on' : '') + '">未应验</button>' +
              '</div>' +
              '<div class="sc-front-foot">' + hexFootText(rec.r) + '</div>' +
            '</div>' +
            '<div class="sc-face sc-back">' +
              '<div class="sc-back-head"><span class="sc-back-title">解读</span>' +
                '<button class="sc-back-share hx-back-share" type="button" aria-label="分享这张卡">' +
                  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/></svg>' +
                '</button>' +
                '<button class="sc-back-exit hx-back-exit" type="button">退出</button>' +
              '</div>' +
              '<div class="sc-back-body"></div>' +
            '</div>' +
          '</div>' +
        '</div></div>' +
        '<div class="sc-actions hx-actions">' +
          '<button class="sc-read hx-read-btn" type="button">看解读</button>' +
          '<p class="sc-hint hx-swipe-hint">' + (window.innerWidth >= 768 ? '不想要这卦？向上拖动卡片，散掉删除' : '不想要这卦？向上滑动卡片，散掉删除') + '</p>' +
        '</div>' +
      '</div>';
  }

  function prepareFocusBack(rec) {
    if (!rec || arc.focusBackHtml != null) return;
    try {
      buildInsight(rec.r, rec.duan);
      var ins = document.getElementById('insightBody');
      arc.focusBackHtml = ins ? ins.innerHTML : '';
    } catch (e) { arc.focusBackHtml = ''; }
  }

  function focusArc(id) {
    if (!arc.layer) return;
    var rec = Diting.archive.get(id);
    if (!rec) return;
    arc.focusRec = rec;
    arc.focusBackHtml = null;
    setTimeout(function () {
      if (arc.focus && arc.focus.classList.contains('on') && !arc.focus.classList.contains('reading')) {
        prepareFocusBack(rec);
      }
    }, 650);
    var srcEl = arc.scroll.querySelector('.hx-item[data-id="' + id + '"] .hx-mini-wrap');
    arc.focus.innerHTML = focusMarkup(rec);
    syncStatusChips();
    arc.layer.classList.add('focus-open');
    var foot0 = arc.layer.querySelector('.hx-foot-hint');
    if (foot0) foot0.style.opacity = '0';
    arc.focus.classList.add('on');
    arc.focus.setAttribute('aria-hidden', 'false');
    if (srcEl) srcEl.style.visibility = 'hidden';

    var card = arc.focus.querySelector('.hx-focus-card');
    var tRect = card.getBoundingClientRect();
    var sRect = srcEl ? srcEl.getBoundingClientRect() : tRect;
    var dx = (sRect.left + sRect.width / 2) - (tRect.left + tRect.width / 2);
    var dy = (sRect.top + sRect.height / 2) - (tRect.top + tRect.height / 2);
    var sx = sRect.width / tRect.width;
    var sy = sRect.height / tRect.height;
    card.style.transition = 'none';
    card.style.transformOrigin = '50% 50%';
    card.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    card.style.opacity = '0.55';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        card.style.transition = 'transform .38s var(--ease), opacity .24s linear';
        card.style.transform = 'translate(0,0) scale(1)';
        card.style.opacity = '1';
      });
    });
    if (Diting.haptic) Diting.haptic('select');
  }

  function syncStatusChips() {
    if (!arc.focus || !arc.focusRec) return;
    var cur = arc.focusRec.status || 'pending';
    var box = arc.focus.querySelector('.hx-chips');
    if (!box) return;
    box.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-status') === cur);
    });
  }

  /* 聚焦里：卡片翻转进入卡内解读（照搬摇一摇的 FLIP 编舞） */
  function flipFocus(on) {
    if (!arc.focus || !arc.focusRec) return;
    var card = arc.focus.querySelector('.hx-focus-card');
    var stage = arc.focus.querySelector('.hx-stage');
    var front = arc.focus.querySelector('.sc-front');
    var back = arc.focus.querySelector('.sc-back');
    var actions = arc.focus.querySelector('.hx-actions');
    var exitBtn = arc.focus.querySelector('.hx-exit-focus');
    if (!card || !stage || !front || !back) return;
    var seq = (arc.flipSeq = (arc.flipSeq || 0) + 1);
    function alive() { return arc.flipSeq === seq; }

    function when(delay, fn) { setTimeout(fn, delay); }

    if (on) {
      if (arc.focus.classList.contains('reading')) return;
      arc.focus.classList.add('turning');
      if (Diting.haptic) Diting.haptic('read');
      stage.classList.add('sc-flipped');
      stage.classList.add('sc-flip');

      /* 背面内容：聚焦空闲时已预生成，翻面直接填充 */
      var body = arc.focus.querySelector('.sc-back-body');
      if (arc.focusBackHtml == null) {
        try { buildInsight(arc.focusRec.r, arc.focusRec.duan); } catch (e) {}
        var ins = document.getElementById('insightBody');
        arc.focusBackHtml = ins ? ins.innerHTML : '';
      }
      body.innerHTML = arc.focusBackHtml || '';
      body.scrollTop = 0;

      /* 90ms 后开始翻面（先翻面、再放大，避免边翻边胀） */
      when(90, function () {
        if (!alive()) return;
        front.classList.add('out');
        back.classList.add('show');
      });

      /* 420ms 后 FLIP 放大：只动 transform，空间位置用 translate 补偿，顶部固定向下长 */
      when(420, function () {
        if (!alive()) return;
        var before = card.getBoundingClientRect();
        var topNow = Math.max(56, Math.round(before.top));
        stage.style.paddingTop = topNow + 'px';
        stage.style.paddingBottom = '20px';
        stage.classList.add('sc-expand');
        var after = card.getBoundingClientRect();
        if (!after.width || !after.height) return;
        var sx = before.width / after.width;
        var sy = before.height / after.height;
        var dx = (before.left + before.width / 2) - (after.left + after.width / 2);
        var dy = (before.top + before.height / 2) - (after.top + after.height / 2);
        card.style.transition = 'none';
        card.style.transformOrigin = '50% 50%';
        card.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
        void card.offsetWidth;
        card.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)';
        card.style.transform = 'none';
        when(520, function () { card.style.transition = ''; });
      });

      /* 900ms 进入阅读态：隐藏操作区/退出，允许背面滚动 */
      when(900, function () {
        if (!alive()) return;
        arc.focus.classList.remove('turning');
        arc.focus.classList.add('reading');

      });
      return;
    }

    /* 翻回正面：先 FLIP 缩回，再翻面，避免糊成一团 */
    if (!arc.focus.classList.contains('reading') && !arc.focus.classList.contains('turning')) return;
    arc.focus.classList.add('turning');
    arc.flipReturning = true;
    arc.focus.classList.remove('reading');
    if (Diting.haptic) Diting.haptic('tap');


    var big = card.getBoundingClientRect();
    card.style.transition = 'none';
    stage.classList.remove('sc-expand');
    stage.style.paddingTop = '';
    stage.style.paddingBottom = '';
    var small = card.getBoundingClientRect();
    if (small.width && small.height) {
      var sx = big.width / small.width;
      var sy = big.height / small.height;
      var dx = (big.left + big.width / 2) - (small.left + small.width / 2);
      var dy = (big.top + big.height / 2) - (small.top + small.height / 2);
      card.style.transformOrigin = '50% 50%';
      card.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
      void card.offsetWidth;
      card.style.transition = 'transform .44s cubic-bezier(.55,.06,.32,1)';
      card.style.transform = 'none';
      when(460, function () { card.style.transition = ''; });
    }

    when(460, function () {
      if (!alive()) return;
      back.classList.remove('show');
      front.classList.remove('out');
      when(300, function () {
        if (!alive()) return;
        stage.classList.remove('sc-flip');
        stage.classList.remove('sc-flipped');
        when(260, function () {
          if (!alive()) return;
          arc.focus.classList.remove('turning');
          arc.flipReturning = false;
        });
      });
    });
  }

  /* 聚焦卡片上滑删除（只绑定一次；动态取当前卡，避免多开叠加旧监听） */
  function bindFocusGesture() {
    if (arc.focusBound || !arc.focus) return;
    arc.focusBound = true;
    var conv = { startY: 0, dy: 0, drag: false, pid: null, card: null };
    function currentCard() { return arc.focus.querySelector('.hx-focus-card'); }
    function canDrag(e) {
      if (!arc.focus.classList.contains('on')) return false;
      if (arc.focus.classList.contains('reading') || arc.focus.classList.contains('turning')) return false;
      if (!e.target || !e.target.closest) return false;
      if (e.target.closest('.hx-chips') || e.target.closest('.hx-exit-focus')) return false;
      return true;
    }
    function posY(e) {
      if (e.touches && e.touches[0]) return e.touches[0].clientY;
      return e.clientY;
    }
    function startDrag(e) {
      if (!canDrag(e)) return;
      var c = currentCard();
      if (!c) return;
      conv.card = c; conv.startY = posY(e); conv.dy = 0; conv.drag = true;
      c.style.transition = 'none';
      c.style.willChange = 'transform, opacity';
    }
    function moveDrag(e) {
      if (!conv.drag || !conv.card) return;
      var dy = posY(e) - conv.startY;
      if (dy > 0) dy = dy * 0.25;
      if (dy < -90) dy = -90 + (dy + 90) * 0.25;
      conv.dy = dy;
      var ch = conv.card.getBoundingClientRect().height || 1;
      var k = Math.max(-1, Math.min(1, dy / ch));
      conv.card.style.transform = 'translate3d(0,' + dy.toFixed(1) + 'px,0) scale(' + (1 + k * 0.02).toFixed(3) + ')';
      conv.card.style.opacity = String(Math.max(0.55, 1 + Math.min(0, k) * 0.5));
      if (e.cancelable && Math.abs(dy) > 6) e.preventDefault();
    }
    function endDrag() {
      if (!conv.drag) return;
      conv.drag = false;
      var card = conv.card, dy = conv.dy;
      conv.card = null; conv.dy = 0;
      if (!card) return;
      if (dy < -70) {
        var lift = Math.max(0, -dy) + 26;
        requestAnimationFrame(function () { arcDeleteFocused(lift); });
      } else {
        card.style.transition = 'transform .46s cubic-bezier(.2,1.18,.32,1), opacity .3s cubic-bezier(.4,0,.2,1)';
        card.style.transform = '';
        card.style.opacity = '';
        setTimeout(function () { card.style.willChange = ''; }, 500);
      }
    }
    arc.focus.addEventListener('pointerdown', startDrag);
    arc.focus.addEventListener('pointermove', moveDrag);
    arc.focus.addEventListener('pointerup', endDrag);
    arc.focus.addEventListener('pointercancel', endDrag);
    arc.focus.addEventListener('touchstart', startDrag, { passive: true });
    arc.focus.addEventListener('touchmove', moveDrag, { passive: false });
    arc.focus.addEventListener('touchend', endDrag);
    arc.focus.addEventListener('touchcancel', endDrag);
  }

  function arcDeleteFocused(extraLift) {
    if (!arc.focusRec) return;
    var id = arc.focusRec.id;
    var card = arc.focus.querySelector('.hx-focus-card');
    var oldRects = captureGridRects();
    card.style.willChange = 'transform, opacity';
    arc.focus.classList.add('deleting');
    requestAnimationFrame(function () {
      document.documentElement.classList.add('hx-deleting');

    function settle() {
      arc.focus.classList.remove('deleting');
      Diting.archive.remove(id);
      var node = arc.scroll.querySelector('.hx-item[data-id="' + id + '"]');
      if (node && node.parentNode) node.parentNode.removeChild(node);
      arc.focusRec = null;

      var left = arc.scroll.querySelectorAll('.hx-item').length;
      var headN = arc.layer.querySelector('.hx-n');
      if (headN) headN.textContent = Diting.archive.count();
      updateArcEntry();
      syncInsightSave();

      if (!left) {
        unfocusArc(true);
        renderArc();
        document.documentElement.classList.remove('hx-deleting');
        return;
      }

      /* 先把剩余卡片摆回旧位置（此时合集还不可见），再露出合集，下一帧滑回新位置 */
      var shifted = [];
      arc.scroll.querySelectorAll('.hx-item').forEach(function (n) {
        var old = oldRects[n.getAttribute('data-id')];
        if (!old) return;
        var r = n.getBoundingClientRect();
        var dx = old.left - r.left, dy = old.top - r.top;
        if (!dx && !dy) return;
        n.style.transition = 'none';
        n.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
        n.style.willChange = 'transform';
        shifted.push(n);
      });
      unfocusArc(true);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          shifted.forEach(function (n) {
            n.style.transition = 'transform .62s cubic-bezier(.22,1,.36,1)';
            n.style.transform = '';
          });
          setTimeout(function () {
            shifted.forEach(function (n) { n.style.willChange = ''; });
            document.documentElement.classList.remove('hx-deleting');
          }, 620);
        });
      });
    }

    if (Diting.dissolve) {
      Diting.dissolve.play(card, {
        light: true,
        blur: false,
        flash: false,
        rich: true,
        glow: true,
        particleScale: 1.3,
        duration: 0.7,
        lift: extraLift || 64,
        onDone: settle
      });
    } else {
      settle();
    }
    });
  }

  function unfocusArc(silent) {
    if (!arc.focus) return;
    var rec = arc.focusRec;
    var card = arc.focus.querySelector('.hx-focus-card');
    var srcEl = rec ? arc.scroll.querySelector('.hx-item[data-id="' + rec.id + '"] .hx-mini-wrap') : null;
    var finish = function () {
      arc.layer.classList.remove('focus-open');
    var footU = arc.layer.querySelector('.hx-foot-hint');
    if (footU) footU.style.opacity = Diting.archive.count() ? '1' : '0';
      arc.focus.classList.remove('on');
      arc.focus.classList.remove('reading');
      arc.focus.classList.remove('turning');
      arc.focus.classList.remove('deleting');
      arc.flipReturning = false;
      arc.focus.setAttribute('aria-hidden', 'true');
      arc.focus.innerHTML = '';
      if (rec) {
        var back = arc.scroll.querySelector('.hx-item[data-id="' + rec.id + '"] .hx-mini-wrap');
        if (back) back.style.visibility = '';
      }
      arc.focusRec = null;
      arc.focusBackHtml = null;
    };
    if (silent || !card || !srcEl) { finish(); return; }
    var tRect = card.getBoundingClientRect();
    var sRect = srcEl.getBoundingClientRect();
    var dx = (sRect.left + sRect.width / 2) - (tRect.left + tRect.width / 2);
    var dy = (sRect.top + sRect.height / 2) - (tRect.top + tRect.height / 2);
    var sx = sRect.width / tRect.width;
    var sy = sRect.height / tRect.height;
    card.style.transition = 'transform .32s cubic-bezier(.32,.72,0,1), opacity .24s linear';
    card.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    card.style.opacity = '0.35';
    setTimeout(finish, 320);
    if (Diting.haptic) Diting.haptic('tap');
  }

  /* ---------- 事件 ---------- */
  function syncFocusShare() {
    if (!arc.focusRec || !window.Diting || !Diting.share) return;
    try { Diting.share.setHex(arc.focusRec.r, 'liuyao', { question: arc.focusRec.question }); } catch (e) {}
  }

  function captureGridRects() {
    var map = {};
    arc.scroll.querySelectorAll('.hx-item').forEach(function (n) {
      map[n.getAttribute('data-id')] = n.getBoundingClientRect();
    });
    return map;
  }
  function animateGridReflow(oldRects) {
    requestAnimationFrame(function () {
      arc.scroll.querySelectorAll('.hx-item').forEach(function (n) {
        var old = oldRects[n.getAttribute('data-id')];
        if (!old) return;
        var r = n.getBoundingClientRect();
        var dx = old.left - r.left, dy = old.top - r.top;
        if (!dx && !dy) return;
        n.style.transition = 'none';
        n.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
        requestAnimationFrame(function () {
          n.style.transition = 'transform .34s var(--ease)';
          n.style.transform = '';
        });
      });
    });
  }

  function onArcClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var statusEl = t.closest('.hx-chips button');
    var exitFocus = t.closest('.hx-exit-focus');
    var readBtn = t.closest('.hx-read-btn');
    var backExit = t.closest('.hx-back-exit');
    var backShare = t.closest('.hx-back-share');
    var item = t.closest('.hx-item[data-act="focus"]');

    if (exitFocus) { unfocusArc(); return; }
    if (backExit) { flipFocus(false); return; }
    if (backShare) {
      if (arc.focusRec) {
        syncFocusShare();
        if (window.Diting && Diting.share) Diting.share.open();
      }
      return;
    }
    if (readBtn) { flipFocus(true); return; }

    if (statusEl && arc.focusRec) {
      var s = statusEl.getAttribute('data-status');
      if (Diting.archive.setStatus(arc.focusRec.id, s)) {
        arc.focusRec.status = s;
        syncStatusChips();
        var gridItem = arc.scroll.querySelector('.hx-item[data-id="' + arc.focusRec.id + '"]');
        if (gridItem) {
          var dot = gridItem.querySelector('.hx-dot');
          if (dot) { dot.className = 'hx-dot s-' + s; dot.title = arcStatusText(s); }
        }
        if (Diting.haptic) Diting.haptic('select');
      }
      return;
    }

    if (item) { focusArc(item.getAttribute('data-id')); return; }

    var emptyGo = t.closest('.hx-empty-go');
    if (emptyGo) {
      closeArc();
      var shakeBtn = document.querySelector('.ly-shake');
      if (shakeBtn) {
        shakeBtn.scrollIntoView({ block: 'center', behavior: 'smooth' });
        shakeBtn.classList.remove('hx-pulse');
        void shakeBtn.offsetWidth;
        shakeBtn.classList.add('hx-pulse');
      }
      return;
    }
  }

  function deleteArcItem(id, item) {
    var oldRects = captureGridRects();
    var mini = item.querySelector('.hx-mini-wrap');
    var done = function () {
      Diting.archive.remove(id);
      renderArc();
      animateGridReflow(oldRects);
      updateArcEntry();
      syncInsightSave();
    };
    if (mini) mini.classList.add('hx-flipup');
    setTimeout(function () {
      if (window.Diting && Diting.dissolve) {
        Diting.dissolve.play(mini || item, { onDone: done });
      } else { done(); }
    }, 120);
  }

  startInsightWatch();


  T.register({
    id: 'liuyao',
    name: '六爻',
    icon: '☰',
    subtitle: '纳甲 · 世应 · 六亲六神',
    order: 1,
    create: create
  });

  window.Diting.liuyao = { zhuangGua: zhuangGua, shake: shake, findGong: findGong, GONG: GONG, NAJIA: NAJIA };
})();
