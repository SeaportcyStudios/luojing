/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 模块 · 黄历择日
 * ============================================================
 * 内容：农历、干支、建除十二神、黄道黑道、宜忌、冲煞、择日筛选
 *
 * 可靠度分级：
 *   - 农历/干支/月建：天文算法解算，已验证
 *   - 建除十二神：以月建起建、日支顺排，算法确定
 *   - 黄道黑道：依「青龙起」口诀，通行版本，待校对
 *   - 宜忌：建除通行对照，各书有出入，待校对
 * ============================================================
 */
(function () {
  'use strict';

  var C = window.Diting.calendar;
  var L = window.Diting.lunar;
  var T = window.Diting.registry;
  if (!C || !L) return;

  /* ---------- 建除十二神（含白话含义） ---------- */
  var JIANCHU = [
    { name: '建', lucky: '吉', mean: '万物始生、从头开始，适合开张与出发', yi: '出行、赴任、祈福', ji: '动土、开仓、掘井' },
    { name: '除', lucky: '吉', mean: '除旧布新、清除扫尾，适合了结与治疗', yi: '除旧、扫舍、疗病、解除', ji: '赴任、远行、求财' },
    { name: '满', lucky: '吉', mean: '丰盈圆满，适合祭祀、庆贺、收成', yi: '祭祀、祈福、结亲、开市', ji: '栽种、服药、安葬' },
    { name: '平', lucky: '平', mean: '平常无事，不吉不凶，适合修补整理', yi: '修路、平治、涂泥', ji: '开渠、栽种、乘船' },
    { name: '定', lucky: '吉', mean: '安定确定，适合订约、落定、安顿', yi: '祭祀、订盟、纳财、安床', ji: '诉讼、出行、搬迁' },
    { name: '执', lucky: '平', mean: '执持坚守，适合守成，不适合开新', yi: '捕捉、修造、纳畜', ji: '开市、出行、搬迁' },
    { name: '破', lucky: '凶', mean: '冲破损散，传统上诸事不宜，能做的是拆旧', yi: '破屋、坏垣（余事不宜）', ji: '嫁娶、开市、动土、入宅' },
    { name: '危', lucky: '凶', mean: '高危不稳，适合处理旧物，不适合登高远行', yi: '安床、祭祀、拆卸', ji: '登高、出行、行船' },
    { name: '成', lucky: '吉', mean: '成就完成，是十二神里最利成事的一天', yi: '开市、交易、嫁娶、入宅、动土', ji: '诉讼、词讼' },
    { name: '收', lucky: '吉', mean: '收成入库，适合进财收货，不适合往外开', yi: '纳财、捕捉、进人口、纳畜', ji: '开市、出行、安葬' },
    { name: '开', lucky: '吉', mean: '开启通达，适合开张、出行、求财', yi: '开市、交易、出行、求财、入学', ji: '安葬、破土' },
    { name: '闭', lucky: '凶', mean: '闭藏收束，适合守成与安葬，不适合开张', yi: '筑堤、埋葬、塞穴', ji: '开市、出行、手术、开渠' }
  ];

  /* 黄道黑道十二神的白话 */
  var HUANGDAO_MEAN = {
    '青龙': '主喜庆、贵人，办事有人帮',
    '明堂': '主贵人扶持，适合见人、谈事',
    '天刑': '主官非、刑罚，不宜签约与争执',
    '朱雀': '主口舌、文书纠纷，说话要谨慎',
    '金匮': '主财帛、存储，进财的好日子',
    '天德': '主化解、赦免，能解旧结',
    '白虎': '主伤灾、血光，出行开车留神',
    '玉堂': '主文书、学业、升迁',
    '天牢': '主困阻、束缚，事情容易卡住',
    '玄武': '主暗昧、偷盗、欺瞒，防小人',
    '司命': '主寿元、根基，宜静养与长远事',
    '勾陈': '主纠缠、田土纠纷，容易扯不清'
  };

  /* 宜忌白话：把黄历术语翻成今天的话 */
  var YI_JI_DICT = {
    '祭祀': '上香、拜神、扫墓',
    '祈福': '许愿、求平安',
    '开市': '开业、签合同、进第一批货',
    '交易': '买卖成交、下单',
    '立券': '签合约、立字据',
    '纳财': '收账、进货款、存钱',
    '嫁娶': '领证、办酒',
    '纳采': '提亲、订婚',
    '入宅': '搬家入住',
    '移徙': '搬家（不一定住进去）',
    '安床': '新床到位、换床、调床位',
    '动土': '装修动工、挖地基',
    '破土': '挖土开工（多指阴宅）',
    '安葬': '下葬',
    '修造': '翻修、搭盖',
    '拆卸': '拆旧、拆墙',
    '出行': '出差、远行、长途',
    '赴任': '就职、到岗',
    '求嗣': '备孕、求子',
    '开光': '新物件启用、挂牌',
    '立碑': '立墓碑',
    '入学': '报名、拜师、开学',
    '裁衣': '做衣服、定做',
    '纳畜': '买牲畜、养宠物',
    '经络': '铺管线、通水电',
    '开渠': '挖沟、通排水',
    '掘井': '打井、挖深坑',
    '造仓': '建库房、做储物',
    '平治': '平整地面',
    '扫舍': '大扫除、清理',
    '疗病': '就医、开始治疗',
    '解除': '了断旧事、解约',
    '词讼': '打官司、投诉',
    '教牛马': '训牲畜',
    '行丧': '办丧事',
    '除服': '脱孝',
    '栽种': '种树、种菜',
    '开仓': '开库、盘库',
    '出货财': '往外掏钱、放款',
    '作灶': '改灶、装厨房',
    '造车器': '买大件、置办工具', '纳采': '提亲、订婚', '订盟': '订婚、结盟', '移徙': '搬家迁移', '入宅': '搬入新居',
    '竖柱': '立柱上梁', '起基': '打地基', '定磉': '安放柱础', '造庙': '建庙、建祠堂',
    '安香': '安神位、上香', '出火': '移出火位、迁神', '开池': '挖水池', '开厕': '建厕所',
    '修饰垣墙': '修补墙面', '平治道涂': '修整道路', '会亲友': '会客、聚会', '安机械': '安装机器',
    '塞穴': '填堵洞穴', '结网': '编织网具', '裁衣': '做衣服', '经络': '铺管线',
    '塑绘': '雕塑绘画', '纳财': '收账、进财', '立券': '签合同、立字据', '开市': '开业、开张',
    '交易': '买卖成交', '动土': '装修动工', '修造': '翻修、搭建', '祭祀': '上香、拜神',
    '祈福': '许愿、求平安', '出行': '出差、远行', '安床': '安床、换床'
  };

  /* ---------- 黄道黑道十二神 ---------- */
  var HUANGDAO = ['青龙', '明堂', '天刑', '朱雀', '金匮', '天德', '白虎', '玉堂', '天牢', '玄武', '司命', '勾陈'];
  var HUANGDAO_LUCKY = [1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0];

  /* 青龙起日：月支 → 青龙所在日支（口诀：寅申起子、卯酉起寅、辰戌起辰、巳亥起午、子午起申、丑未起戌） */
  function qingLongBranch(monthZhiIdx) {
    var m = monthZhiIdx;
    if (m === 2 || m === 8) return 0;   // 寅申 → 子
    if (m === 3 || m === 9) return 2;   // 卯酉 → 寅
    if (m === 4 || m === 10) return 4;  // 辰戌 → 辰
    if (m === 5 || m === 11) return 6;  // 巳亥 → 午
    if (m === 0 || m === 6) return 8;   // 子午 → 申
    return 10;                          // 丑未 → 戌
  }

  /* ---------- 冲煞 ---------- */
  var ZHI_ANIMAL = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  var ZHI_DIR = ['北', '东北', '东北', '东', '东南', '东南', '南', '西南', '西南', '西', '西北', '西北'];

  /* ---------- 单日黄历 ---------- */
  var _almCache = {};
  function almanac(y, m, d) {
    var lunar = L.solarToLunar(y, m, d);

    var jdnNum = C.jdn(y, m, d);
    var dayIdx = C.dayGanZhiIndex(jdnNum);
    var dayGan = dayIdx % 10;
    var dayZhi = dayIdx % 12;

    // 月建：用当天中午排盘取月支
    var fp = C.fourPillars({ year: y, month: m, day: d, hour: 12, minute: 0 });
    var monthZhi = fp.pillars.month.zhiIdx;

    // 建除：日支相对月支
    var jcIdx = ((dayZhi - monthZhi) % 12 + 12) % 12;
    var jc = JIANCHU[jcIdx];

    // 黄道黑道
    var ql = qingLongBranch(monthZhi);
    var hdIdx = ((dayZhi - ql) % 12 + 12) % 12;
    var hdName = HUANGDAO[hdIdx];
    var hdLucky = HUANGDAO_LUCKY[hdIdx] === 1;

    // 冲煞
    var chongZhi = (dayZhi + 6) % 12;
    var chongZhiName = C.ZHI[chongZhi];
    var chongAnimal = ZHI_ANIMAL[chongZhi];
    var chongDir = ZHI_DIR[chongZhi];

    var dayGz = C.GAN[dayGan] + C.ZHI[dayZhi];
    var yearGz = lunar.ganzhiYear;
    var monthGz = fp.pillars.month.gz;
    var yiList = (jc.yi || '').split('、').filter(Boolean);
    var jiList = (jc.ji || '').split('、').filter(Boolean);
    var jiShen = [];
    var xiongSha = [];
    var xiu = '';
    var zheng = '';
    var xiuAnimal = '';
    var pengZu = '';
    var festivals = [];
    var xiShen = '', caiShen = '', fuShen = '', yangGui = '', yinGui = '', taiShen = '', jieQi = '';
    var hdType = hdLucky ? '黄道' : '黑道';
    var libOK = false;

    /* 以 lunar-javascript（MIT）作为通书宜忌/神煞/星宿的计算源。
       它覆盖建除、黄道、冲煞、每日宜忌、吉神宜趋、凶煞宜忌、二十八宿、
       彭祖百忌；本引擎只保留自身历法与排盘作为兜底。 */
    try {
      if (window.Solar && window.Solar.fromYmd) {
        var lo = window.Solar.fromYmd(y, m, d).getLunar();
        var zx = lo.getZhiXing();
        for (var i = 0; i < JIANCHU.length; i++) {
          if (JIANCHU[i].name === zx) { jc = JIANCHU[i]; jcIdx = i; break; }
        }
        yiList = (lo.getDayYi() || yiList).map(function (x) { return String(x).replace(/馀/g, '余'); });
        jiList = (lo.getDayJi() || jiList).map(function (x) { return String(x).replace(/馀/g, '余'); });
        jiShen = lo.getDayJiShen() || [];
        xiongSha = lo.getDayXiongSha() || [];
        xiu = lo.getXiu();
        zheng = lo.getZheng();
        xiuAnimal = lo.getAnimal();
        pengZu = lo.getPengZuGan() + '；' + lo.getPengZuZhi();
        xiShen = lo.getDayPositionXiDesc ? lo.getDayPositionXiDesc() : (lo.getPositionXiDesc ? lo.getPositionXiDesc() : '');
        caiShen = lo.getDayPositionCaiDesc ? lo.getDayPositionCaiDesc() : (lo.getPositionCaiDesc ? lo.getPositionCaiDesc() : '');
        fuShen = lo.getDayPositionFuDesc ? lo.getDayPositionFuDesc() : (lo.getPositionFuDesc ? lo.getPositionFuDesc() : '');
        yangGui = lo.getDayPositionYangGuiDesc ? lo.getDayPositionYangGuiDesc() : (lo.getPositionYangGuiDesc ? lo.getPositionYangGuiDesc() : '');
        yinGui = lo.getDayPositionYinGuiDesc ? lo.getDayPositionYinGuiDesc() : (lo.getPositionYinGuiDesc ? lo.getPositionYinGuiDesc() : '');
        taiShen = lo.getDayPositionTai ? lo.getDayPositionTai() : '';
        jieQi = lo.getJieQi ? lo.getJieQi() : '';
        festivals = (lo.getFestivals ? lo.getFestivals() : []).concat(lo.getOtherFestivals ? lo.getOtherFestivals() : []);
        dayGz = lo.getDayInGanZhi();
        yearGz = lo.getYearInGanZhi();
        monthGz = lo.getMonthInGanZhi();
        var tianShen = lo.getDayTianShen();
        if (tianShen) {
          hdName = tianShen;
          hdType = lo.getDayTianShenType() || (lo.getDayTianShenLuck() === '吉' ? '黄道' : '黑道');
          hdLucky = lo.getDayTianShenLuck() === '吉';
        }
        chongZhiName = lo.getDayChong() || chongZhiName;
        chongAnimal = lo.getDayChongShengXiao() || chongAnimal;
        chongDir = lo.getDaySha() || chongDir;
        libOK = true;
      }
    } catch (e) { libOK = false; }

    var hdLucky2 = hdLucky;
    var _key = y + '-' + m + '-' + d;
    if (_almCache[_key]) return _almCache[_key];
    var res = {
      ok: true,
      solar: { year: y, month: m, day: d },
      week: ['日', '一', '二', '三', '四', '五', '六'][new Date(y, m - 1, d).getDay()],
      lunar: lunar,
      ganzhi: {
        year: yearGz,
        month: monthGz,
        day: dayGz
      },
      monthZhi: C.ZHI[monthZhi],
      dayGanZhi: dayGz,
      dayZhi: C.ZHI[dayZhi],
      yi: yiList,
      ji: jiList,
      jiShen: jiShen,
      xiongSha: xiongSha,
      xiu: xiu,
      zheng: zheng,
      xiuAnimal: xiuAnimal,
      pengZu: pengZu, festivals: festivals,
      xiShen: xiShen, caiShen: caiShen, fuShen: fuShen, yangGui: yangGui, yinGui: yinGui, taiShen: taiShen, jieQi: jieQi,
      libOK: libOK,
      jianchu: {
        name: jc.name,
        lucky: jc.lucky,
        mean: jc.mean,
        yi: yiList.join('、'),
        ji: jiList.join('、'),
        ruleId: 'JC-' + jcIdx
      },
      huangdao: {
        name: hdName,
        type: hdType,
        lucky: hdLucky2,
        mean: HUANGDAO_MEAN[hdName] || '',
        ruleId: 'HD-' + hdIdx,
        note: libOK ? '通书吉神（lunar-javascript）' : '通行口诀，待专业校对'
      },
      chong: {
        zhi: chongZhiName,
        animal: chongAnimal,
        dir: chongDir,
        text: '冲' + chongAnimal + '（' + chongZhiName + '）煞' + chongDir
      },
      citations: [
        { id: 'LUNAR', text: '农历用天文算法定朔定气排定，已验证春节与闰月', source: '本引擎 core/lunar.js' },
        { id: 'GANZHI', text: '日柱以 1900-01-01 甲戌日为基准六十甲子顺推', source: '万年历通行基准' },
        { id: 'JIANCHU', text: '建除十二神：以月建之日为「建」，按日支顺排', source: '通书建除（lunar-javascript）' },
        { id: 'HUANGDAO', text: '黄道黑道：值日十二神，黄/黑道只作参考，不单独决定吉凶', source: '通书十二神（lunar-javascript）' },
        { id: 'TONG_SHU', text: '每日宜忌、吉神宜趋、凶煞宜忌、二十八宿、彭祖百忌、冲煞', source: 'lunar-javascript v1.7.8（MIT，6tail）' }
      ]
    };
    _almCache[_key] = res;
    return res;
  }

  /* ---------- 事由 → 宜忌匹配 ---------- */
  var EVENTS = [
    { k: 'cai',   n: '求财 · 生意 · 投资', keys: ['开市', '交易', '纳财', '立券', '求财', '出货财', '进人口'] },
    { k: 'guan',  n: '事业 · 职位 · 名声', keys: ['赴任', '入学', '开市', '求财', '立券', '会亲友'] },
    { k: 'wen',   n: '文书 · 考试 · 房产', keys: ['入学', '立券', '修造', '入宅', '动土', '开光'] },
    { k: 'zi',    n: '子女 · 下属 · 宠物', keys: ['进人口', '纳畜', '祈福', '求嗣', '安床'] },
    { k: 'xiong', n: '兄弟 · 朋友 · 合伙', keys: ['会亲友', '结网', '纳采', '订盟'] },
    { k: 'hun',   n: '婚姻 · 感情',        keys: ['嫁娶', '纳采', '订盟', '会亲友'] },
    { k: 'bing',  n: '疾病 · 健康',        keys: ['疗病', '求医', '解除', '服药'] },
    { k: 'chu',   n: '出行 · 日常出门',    keys: ['出行', '会亲友'] },
    { k: 'yuan',  n: '远行 · 差旅 · 迁居', keys: ['出行', '远行', '赴任', '移徙', '入宅', '安床'] },
    { k: 'move',  n: '乔迁 · 入宅 · 移徙', keys: ['入宅', '移徙', '安床', '修造', '动土', '起基', '竖柱', '安香', '出火', '平治道涂'] },
    { k: 'zang',  n: '安葬 · 破土 · 立碑', keys: ['安葬', '破土', '立碑', '入殓', '除服', '成服'] },
    { k: 'qi',    n: '祭祀 · 祈福 · 开光', keys: ['祭祀', '祈福', '开光', '斋醮', '酬神'] },
    { k: 'song',  n: '诉讼 · 词讼',        keys: ['词讼', '诉讼'] }
  ];
  /** 某日是否适合某事：以通书宜忌为准，黄道/黑道只作参考，不再作为硬门槛 */
  function fits(day, eventKey) {
    var ev = null;
    EVENTS.forEach(function (e) { if (e.k === eventKey) ev = e; });
    if (!ev) return false;

    var yi = day.yi || (day.jianchu.yi || '').split('、');
    var ji = day.ji || (day.jianchu.ji || '').split('、');
    var yiHit = ev.keys.filter(function (k) { return yi.indexOf(k) >= 0; });
    var jiHit = ev.keys.filter(function (k) { return ji.indexOf(k) >= 0; });

    if (jiHit.length) return false;
    if (ji.some(function (x) { return /诸事不宜/.test(x); })) return false;
    if (day.jianchu.name === '破' && !yiHit.length) return false;
    return yiHit.length > 0;
  }

  /** 择日：从 start 起扫 days 天 */
  function pickDays(startY, startM, startD, eventKey, days) {
    var out = [];
    var ev = null;
    EVENTS.forEach(function (e) { if (e.k === eventKey) ev = e; });
    var base = new Date(startY, startM - 1, startD);
    for (var i = 0; i < days; i++) {
      var dt = new Date(base.getTime() + i * 86400000);
      var a = almanac(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
      if (!fits(a, eventKey)) continue;
      if (st.zodiac && a.chong.animal === st.zodiac) continue;
      var hits = ev ? ev.keys.filter(function (k) { return (a.yi || []).indexOf(k) >= 0; }) : [];
      out.push({
        y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate(),
        week: a.week,
        lunar: a.lunar.monthName + a.lunar.dayName,
        jianchu: a.jianchu.name,
        huangdao: a.huangdao.name,
        gz: a.ganzhi.day,
        yiHit: hits
      });
    }
    out.sort(function (a, b) {
      var da = new Date(a.y, a.m - 1, a.d).getTime();
      var db = new Date(b.y, b.m - 1, b.d).getTime();
      if (st.sort === 'rank' && b.yiHit.length !== a.yiHit.length) return b.yiHit.length - a.yiHit.length;
      return da - db;
    });
    return out;
  }

  /* ---------- 界面 ---------- */
  var st = {
    date: null,
    event: 'cai',
    range: 60
  };
  (function restore() {
    var S = window.Diting.store;
    if (!S) return;
    var s = S.get('almanac', null);
    if (!s) return;
    if (s.date) st.date = s.date;
    if (s.event) st.event = s.event;
    if (!EVENTS.some(function (e) { return e.k === st.event; })) st.event = 'cai';
    if (typeof s.range === 'number') st.range = s.range;
    if (typeof s.zodiac === 'string') st.zodiac = s.zodiac;
    if (s.sort === 'rank' || s.sort === 'date') st.sort = s.sort;
  })();

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function create(el) {
    if (!st.date) st.date = todayStr();

    el.innerHTML =
      '<div class="mod">' +
        '<div class="block">' +
          '<p class="block-title">选择日期</p>' +
          '<div class="bazi-inputs">' +
            '<label><span>公历</span><input type="date" class="al-date" value="' + st.date + '"></label>' +
            '<label><span>快捷</span><button class="al-today" type="button" data-haptic="tap">回到今天</button></label>' +
          '</div>' +
        '</div>' +

        '<div class="card card--hero al-today-card">' +
          '<div class="al-main"></div>' +
        '</div>' +

        

        '<div class="card">' +
          '<p class="card-title">择日筛选</p>' +
          '<div class="al-pick-ctrl"></div>' +
          '<div class="al-pick-res"></div>' +
        '</div>' +

        '<details class="card"><summary>规则依据</summary><div class="body al-cite"></div></details>' +
      '</div>';

    // 快捷键样式
    var todayBtn = el.querySelector('.al-today');

    el.querySelector('.al-date').addEventListener('change', function () {
      st.date = this.value;
      refresh(el);
    });
    todayBtn.addEventListener('click', function () {
      st.date = todayStr();
      el.querySelector('.al-date').value = st.date;
      refresh(el);
      /* 点击反馈：按钮回弹 + 日期卡高亮一下 */
      todayBtn.classList.remove('is-pulse');
      void todayBtn.offsetWidth;
      todayBtn.classList.add('is-pulse');
      setTimeout(function () { todayBtn.classList.remove('is-pulse'); }, 420);
      var hero = el.querySelector('.al-today-card');
      if (hero) {
        hero.classList.remove('is-flash');
        void hero.offsetWidth;
        hero.classList.add('is-flash');
        setTimeout(function () { hero.classList.remove('is-flash'); }, 620);
      }
    });

    refresh(el);
  }

  function refresh(el) {
    var p = st.date.split('-');
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    var a = almanac(y, m, d);

    /* 主卡 */
    var jcCls = a.jianchu.lucky === '吉' ? 'good' : (a.jianchu.lucky === '凶' ? 'bad' : 'flat');
    el.querySelector('.al-main').innerHTML =
      '<div class="al-hero">' +
        '<div class="al-big">' + a.jianchu.name + '日</div>' +
        '<div class="al-sub">' + a.solar.year + '年' + a.solar.month + '月' + a.solar.day + '日 · 星期' + a.week + '</div>' +
        '<div class="al-lunar">' + a.lunar.text + '</div>' +
      '</div>' +
      '<div class="al-yiji-block">' +
        '<p class="card-title">宜 · 忌</p>' +
        '<div class="al-yiji"></div>' +
      '</div>' +
      '<div class="kv"><span>干支</span><b>' + a.ganzhi.year + '年 ' + a.ganzhi.month + '月 ' + a.ganzhi.day + '日</b></div>' +
      '<div class="kv"><span>建除</span><b><span class="tag ' + jcCls + '">' + a.jianchu.lucky + '</span> ' + (a.jianchu.lucky === a.jianchu.name ? '日' : a.jianchu.name) + '</b></div>' +
      '<div class="kv"><span>黄道黑道</span><b><span class="tag ' + (a.huangdao.lucky ? 'good' : 'bad') + '">' +
        (a.huangdao.lucky ? '黄道' : '黑道') + '</span> ' + a.huangdao.name + '</b></div>' +
      '<div class="kv"><span>冲煞</span><b>' + a.chong.text + '</b></div>' +
      (a.jiShen && a.jiShen.length ? '<div class="kv"><span>吉神宜趋</span><b>' + a.jiShen.join('、') + '</b></div>' : '') +
      (a.xiongSha && a.xiongSha.length ? '<div class="kv"><span>凶煞宜忌</span><b>' + a.xiongSha.join('、') + '</b></div>' : '') +
      (a.xiu ? '<div class="kv"><span>星宿</span><b>' + a.xiu + '宿 · ' + a.zheng + ' · ' + a.xiuAnimal + '</b></div>' : '') +
      (a.pengZu ? '<div class="kv"><span>彭祖百忌</span><b>' + a.pengZu + '</b></div>' : '') +
      (a.xiShen || a.caiShen || a.fuShen ? '<div class="kv"><span>吉神方位</span><b>喜神 ' + a.xiShen + ' · 财神 ' + a.caiShen + ' · 福神 ' + a.fuShen + '</b></div>' : '') +
      (a.yangGui || a.yinGui ? '<div class="kv"><span>贵神方位</span><b>阳贵 ' + a.yangGui + ' · 阴贵 ' + a.yinGui + '</b></div>' : '') +
      (a.taiShen ? '<div class="kv"><span>胎神</span><b>' + a.taiShen + '</b></div>' : '') +
      (a.jieQi ? '<div class="kv"><span>节气</span><b>' + a.jieQi + '</b></div>' : '') +
      (a.festivals && a.festivals.length ? '<div class="kv"><span>节日</span><b>' + a.festivals.join('、') + '</b></div>' : '');

    /* 宜忌 */
    el.querySelector('.al-yiji').innerHTML =
      '<div class="yiji-row yi"><span class="yiji-k">宜</span><div>' + a.jianchu.yi + '</div></div>' +
      '<div class="yiji-row ji"><span class="yiji-k">忌</span><div>' + a.jianchu.ji + '</div></div>';
    (function () {
      var terms = (a.yi || []).concat(a.ji || []);
      var seen = {}, gloss = [];
      terms.forEach(function (t) {
        if (!YI_JI_DICT[t] || seen[t]) return;
        seen[t] = 1;
        gloss.push('· ' + t + '：' + YI_JI_DICT[t]);
      });
      var block = el.querySelector('.al-yiji-block');
      if (block && gloss.length) {
        block.insertAdjacentHTML('beforeend',
          '<details class="yiji-gloss"><summary>宜忌术语说明</summary><div>' + gloss.join('<br>') + '</div></details>');
      }
    })();

    /* 择日控件 */
    var evOpts = EVENTS.map(function (e) {
      return '<option value="' + e.k + '"' + (e.k === st.event ? ' selected' : '') + '>' + e.n + '</option>';
    }).join('');
    el.querySelector('.al-pick-ctrl').innerHTML =
      '<div class="row" style="padding-top:0">' +
        '<label>事由</label>' +
        '<select class="al-event">' + evOpts + '</select>' +
      '</div>' +
            '<div class="row">' +
        '<label>我的生肖<small>排除冲自己的日子</small></label>' +
        '<select class="al-zodiac">' +
          '<option value="">不限</option>' +
          ZHI_ANIMAL.map(function (z) { return '<option value="' + z + '"' + (st.zodiac === z ? ' selected' : '') + '>' + z + '</option>'; }).join('') +
        '</select>' +
      '</div>' +
'<div class="row">' +
        '<label>排序</label>' +
        '<select class="al-sort">' +
          '<option value="date"' + (st.sort === 'date' ? ' selected' : '') + '>按日期</option>' +
          '<option value="rank"' + (st.sort === 'rank' ? ' selected' : '') + '>按宜项匹配度</option>' +
        '</select>' +
      '</div>' +
      '<div class="row">' +
        '<label>看未来几天<small>范围越大越慢</small></label>' +
        '<select class="al-range">' +
          '<option value="30">30 天</option>' +
          '<option value="60"' + (st.range === 60 ? ' selected' : '') + '>60 天</option>' +
          '<option value="120">120 天</option>' +
          '<option value="180">180 天</option>' +
        '</select>' +
      '</div>';

    function rebuildInsight() {
      var pp = st.date.split('-');
      var picks = pickDays(parseInt(pp[0], 10), parseInt(pp[1], 10), parseInt(pp[2], 10), st.event, st.range);
      buildInsight(a, picks);
    }

    el.querySelector('.al-event').addEventListener('change', function () {
      st.event = this.value;
      renderPick(el, a);
      rebuildInsight();
      if (window.Diting.store) window.Diting.store.set('almanac', st);
    });
    var zSel = el.querySelector('.al-zodiac');
    if (zSel) zSel.addEventListener('change', function () {
      st.zodiac = this.value;
      renderPick(el, a);
      rebuildInsight();
      if (window.Diting.store) window.Diting.store.set('almanac', st);
    });
    el.querySelector('.al-range').addEventListener('change', function () {
      st.range = parseInt(this.value, 10);
      renderPick(el, a);
      rebuildInsight();
      if (window.Diting.store) window.Diting.store.set('almanac', st);
    });
    var sSel = el.querySelector('.al-sort');
    if (sSel) sSel.addEventListener('change', function () {
      st.sort = this.value;
      renderPick(el, a);
      if (window.Diting.store) window.Diting.store.set('almanac', st);
    });

    renderPick(el, a);

    /* 依据 */
    el.querySelector('.al-cite').innerHTML = a.citations.map(function (c) {
      return '<p style="margin:0 0 10px"><b style="color:var(--gold)">' + c.id + '</b><br>' + c.text +
        '<br><span style="color:var(--ink-3)">出处：' + c.source + '</span></p>';
    }).join('');

    var pp = st.date.split('-');
    var picksNow = pickDays(parseInt(pp[0], 10), parseInt(pp[1], 10), parseInt(pp[2], 10), st.event, st.range);
    buildInsight(a, picksNow);
    if (window.Diting.store) window.Diting.store.set('almanac', st);
  }

  /* 把「开市、纳财」这类词翻成人话 */
  function plainList(str) {
    if (!str) return '';
    return str.split(/[、,，]/).map(function (w) {
      var k = w.trim();
      var p = YI_JI_DICT[k];
      return p ? (k + '（' + p + '）') : k;
    }).join('、');
  }

  /* ---------- 解读 ---------- */
  function buildInsight(a, picks) {
    if (!window.Diting.explain || !window.Diting.insight) return;
    var ex = window.Diting.explain;
    var items = [];

    var jc = a.jianchu;
    var hd = a.huangdao;
    var allBad = (a.ji || []).some(function (x) { return /诸事不宜/.test(x); });
    var isGoodDay = !allBad && jc.lucky !== '凶' && (hd.lucky || ((a.yi || []).length >= 8 && (a.ji || []).length <= 5));

    /* ===== 1. 综合：今天到底怎么样 ===== */
    var pts = [];
    pts.push({ text: '建除值「' + jc.name + '」——' + jc.mean + '。' });
    pts.push({ text: '黄道值「' + hd.name + '」——' + (hd.mean || '') + '，属' + (hd.lucky ? '黄道吉神' : '黑道凶神') + '。' });
    pts.push({ text: '冲' + a.chong.animal + '（' + a.chong.zhi + '）煞' + a.chong.dir + '：属' + a.chong.animal + '的人今天宜低调，重要的事换个日子更稳。' });
    if (a.jiShen && a.jiShen.length) pts.push({ text: '吉神宜趋：' + a.jiShen.join('、') + '，这些是今天可借的助力。' });
    if (a.xiongSha && a.xiongSha.length) pts.push({ text: '凶煞宜忌：' + a.xiongSha.join('、') + '，这些是今天要避开的阻力。' });
    if (a.xiu) pts.push({ text: '二十八宿值「' + a.xiu + '宿」，为' + a.zheng + '、' + a.xiuAnimal + '。' });
    if (a.jieQi) pts.push({ text: '节气：' + a.jieQi + '。' });
    if (a.festivals && a.festivals.length) pts.push({ text: '节日：' + a.festivals.join('、') + '。' });
    if (a.xiShen || a.caiShen || a.fuShen) pts.push({ text: '吉神方位：喜神 ' + a.xiShen + '、财神 ' + a.caiShen + '、福神 ' + a.fuShen + '。' });
    if (picks && picks.length) {
      pts.push({ text: '你要办的事，未来 ' + st.range + ' 天里有 ' + picks.length + ' 个合适的日子，可以往后挑。' });
    }

    items.push(ex.summary({
      headline: (allBad ? '今日诸事不宜，宜静守' : (isGoodDay ? '今天是个能办事的日子' : '今天不太适合办大事')) + '——' +
        a.solar.month + '月' + a.solar.day + '日，' + jc.name + '日 · ' + hd.name +
        (allBad ? '。' : (isGoodDay ? '，可以安排。' : '，能推就推。')),
      points: pts,
      advice: allBad
        ? '今日通书为「诸事不宜」，宜静守、整理、复盘；非必要不签大单、不动土、不办喜事。'
        : (isGoodDay
          ? '通书宜：' + jc.yi + '。通书忌：' + jc.ji + '。'
          : '今天以避忌为主。通书忌：' + jc.ji + '；真躲不开，就把事情做小一点。'),
      confidence: 'common'
    }));

    /* ===== 1.1 针对「你所选事由」：今天到底能不能办 ===== */
    (function () {
      var ev = null;
      EVENTS.forEach(function (e) { if (e.k === st.event) ev = e; });
      if (!ev) return;
      var fit = fits(a, st.event);
      var yiHit = ev.keys.filter(function (k) { return (a.yi || []).indexOf(k) >= 0; });
      var jiHit = ev.keys.filter(function (k) { return (a.ji || []).indexOf(k) >= 0; });
      var lvl = allBad ? 'bad' : ((fit && a.huangdao.lucky) ? 'good' : (jiHit.length ? 'bad' : 'flat'));
      var next = (picks || []).slice(0, 3);
      var nextTxt = next.length
        ? next.map(function (x) { return x.m + '/' + x.d + '（周' + x.week + '）'; }).join('、')
        : '';
      var why = '你选的事由是「' + ev.n + '」，匹配的宜忌关键词：' + ev.keys.join('、') + '。\n'
        + '· 今日通书宜：' + a.jianchu.yi + '；忌：' + a.jianchu.ji + '\n'
        + '· 命中宜：' + (yiHit.length ? yiHit.join('、') : '无')
        + '；命中忌：' + (jiHit.length ? jiHit.join('、') : '无') + '\n'
        + '· 黄道/黑道：' + (a.huangdao.lucky ? '黄道吉神「' + a.huangdao.name + '」' : '黑道「' + a.huangdao.name + '」') + '\n'
        + '· 吉神宜趋：' + ((a.jiShen || []).join('、') || '无') + '；凶煞宜忌：' + ((a.xiongSha || []).join('、') || '无') + '\n'
        + '· 冲煞：' + a.chong.text + '\n\n'
        + '为什么不能只看「今天吉不吉」：\n'
        + '黄历的宜忌是按事由分的。同一天，开业可能合适、嫁娶可能不合适，反过来也一样。\n'
        + '所以先定「你要办什么」，再看这一天的气跟这件事合不合——这也是「择日」和「看黄历」的区别。';
      var todo = allBad
        ? '· 今日通书为「诸事不宜」，求财、签约、开业这类动作都建议往后排。\n'
          + '· 先把资料、预算、沟通准备好，等通书宜忌转好再落笔。\n'
          + (nextTxt ? '· 最近相对可用的日子：' + nextTxt + '，往后排更稳。\n' : '')
          + '· 真躲不开：只做沟通与准备，不签大单、不付定金、不开工。'
        : (fit
          ? '· 今天可以办「' + ev.n + '」，按宜忌避开的项去做（' + (jiHit.length ? '避开：' + jiHit.join('、') : '无明显冲克') + '）。\n'
            + '· 属' + a.chong.animal + '的人今天冲日，重要动作避开或换个日子。\n'
            + (nextTxt ? '· 如果想更稳，可选：' + nextTxt + '。' : '')
          : '· 今天不建议办「' + ev.n + '」：' + (jiHit.length ? '命中忌项（' + jiHit.join('、') + '）' : '通书宜忌与黄道条件不全') + '。\n'
            + (nextTxt ? '· 最近可用：' + nextTxt + '，往后排更稳。\n' : '· 未来 ' + st.range + ' 天内没有明显合适的日子，建议放宽范围或把事做小。\n')
            + '· 真躲不开：缩小规模、把关键动作（签字、付款、开工）挪到吉时。');
      items.push(ex.item({
        title: '针对你的「' + ev.n + '」：今天能不能办',
        subtitle: allBad ? '今日诸事不宜' : (fit ? '通书宜忌与黄道都过' : (jiHit.length ? '命中忌项' : '条件不全')),
        level: lvl,
        brief: allBad
          ? '今日通书为「诸事不宜」，不建议办「' + ev.n + '」；非必要就往后排。'
          : (fit
            ? '按你选的事由看，今天可以办「' + ev.n + '」，但仍有细节要避。'
            : '按你选的事由看，今天不是办「' + ev.n + '」的好日子。'),
        why: why,
        todo: todo,
        caution: '这里是按「通书宜忌 + 黄道 + 事由关键词」做的通用匹配，没有算你的八字。\n'
          + '同一天对属' + a.chong.animal + '的人更不利；重要的事最好再核对自己的日柱。',
        more: '黄历的价值不是「哪天能做」，而是「哪天不该做」。先把明显不合适的日子排掉，剩下的自己安排。',
        source: '黄历 · 通书宜忌/黄道/事由匹配',
        ruleId: 'ALMANAC-EVENT-01',
        confidence: 'common'
      }));
    })();

    /* ===== 1.6 时辰吉凶：这一天哪个时辰好 ===== */
    /* 黄道黑道十二神按时辰轮转，起法按日支定青龙所在 */
    var QL_START = {
      '子': 8, '丑': 10, '寅': 0, '卯': 2, '辰': 4, '巳': 6,
      '午': 8, '未': 10, '申': 0, '酉': 2, '戌': 4, '亥': 6
    };
    var HOUR_GODS = [
      { n: '青龙', good: true }, { n: '明堂', good: true },
      { n: '天刑', good: false }, { n: '朱雀', good: false },
      { n: '金匮', good: true }, { n: '天德', good: true },
      { n: '白虎', good: false }, { n: '玉堂', good: true },
      { n: '天牢', good: false }, { n: '玄武', good: false },
      { n: '司命', good: true }, { n: '勾陈', good: false }
    ];
    var ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    var dayZhiNow = a.dayGz ? a.dayGz.charAt(1) : '子';
    var qlStart = QL_START[dayZhiNow] !== undefined ? QL_START[dayZhiNow] : 0;

    var hourList = [];
    for (var hi = 0; hi < 12; hi++) {
      var zhiIdx = (qlStart + hi) % 12;
      var hourNum = (zhiIdx * 2 + 23) % 24;
      var fallbackGod = HOUR_GODS[hi];
      var hGod = fallbackGod.n, hGood = fallbackGod.good, hYi = [], hJi = [], hType = hGood ? '黄道' : '黑道';
      try {
        if (window.LunarTime) {
          var lt = window.LunarTime.fromYmdHms(a.solar.year, a.solar.month, a.solar.day, hourNum, 0, 0);
          hGod = lt.getTianShen();
          hType = lt.getTianShenType();
          hGood = lt.getTianShenLuck() === '吉';
          hYi = lt.getYi() || [];
          hJi = lt.getJi() || [];
        }
      } catch (e) {}
      hourList.push({
        zhi: ZHI12[zhiIdx],
        god: hGod,
        type: hType,
        good: hGood,
        yi: hYi,
        ji: hJi,
        time: String(hourNum).padStart(2, '0') + ':00-' + String((hourNum + 2) % 24).padStart(2, '0') + ':00'
      });
    }
    var goodHours = hourList.filter(function (h) { return h.good; });

    items.push(ex.item({
      title: '时辰吉凶：这一天哪个时段好办',
      subtitle: goodHours.length + ' 个吉时',
      level: 'flat',
      brief: '今天（' + dayZhiNow + '日）的吉时是：' +
        goodHours.map(function (h) { return h.zhi + '时（' + h.god + '）'; }).join('、') + '。',
      why: '黄历的吉凶分两层：\n' +
        '· 日层——通书宜忌、建除、黄道、吉神凶煞、二十八宿，管「这一天的整体性子」\n' +
        '· 时辰层——通书十二神按时辰轮转，管「这一天里哪个时段更顺」\n\n' +
        '时辰吉凶以通书十二神为准：青龙、明堂、天刑、朱雀、金匮、天德、白虎、玉堂、天牢、玄武、司命、勾陈。\n' +
        '今天是「' + dayZhiNow + '」日，通书排布如下：\n\n' +
        hourList.map(function (h) {
          return '· ' + h.zhi + '时（' + h.time + '）——' + h.god + '（' + (h.type || (h.good ? '黄道' : '黑道')) + '，' + (h.good ? '吉' : '凶') + '）' +
            (h.yi && h.yi.length ? '；宜：' + h.yi.join('、') : '') +
            (h.ji && h.ji.length ? '；忌：' + h.ji.join('、') : '');
        }).join('\n'),
      todo: '实际用法：\n' +
        '· 重要的事（签约、开业、手术、出发）挑吉时：' +
        goodHours.slice(0, 4).map(function (h) { return h.zhi + '时（' + h.time + '）'; }).join('、') + '\n' +
        '· 凶时尽量不安排关键动作。躲不开就在凶时做「准备」、吉时做「决定」。\n' +
        '· 日吉时凶：事情能成，但过程容易堵——选对时段比换日子更省事。\n' +
        '· 日凶时吉：日子本身不帮忙，但那个时辰有转机——适合办「一次性」的事，不适合起头。',
      caution: '时辰吉凶精确到「几点几分」是后人细化的；古法只说到时辰（两小时一段）。' +
        '而且同一时辰对不同的人吉凶不同——这里的吉时是通用判断，不针对你的八字。',
      more: '很多人只看「今天宜不宜出门」，不问「几点出门」。' +
        '其实时辰这一层更实用——它让你在同一天里，把好的事放在好的时段。',
      source: '黄历 · 通书十二神（时辰，lunar-javascript）',
      ruleId: 'ALMANAC-HOUR',
      confidence: 'common'
    }));

    /* ===== 1.7 择日实操：怎么给一件事挑日子 ===== */
    items.push(ex.item({
      title: '择日的实际做法',
      subtitle: '从「找好日子」到「挑对日子」',
      level: 'flat',
      brief: '黄历给的是「通用吉凶」，真正择日要三层叠加：日子本身的吉凶 + 这件事的宜忌 + 当事人的八字。',
      why: '为什么不能只看黄历：\n' +
        '· 第一层：这一天整体好不好（通书宜忌 + 建除 + 黄道 + 神煞）\n' +
        '· 第二层：这一天适不适合「你要办的那件事」（宜忌分事由）\n' +
        '· 第三层：这一天对你本人的八字冲不冲（这个黄历不管）\n\n' +
        '三层都过才叫「好日子」。只看第一层，是大多数人犯的错——' +
        '挑了个大吉日，但这天冲你的日柱，对你反而不好。',
      todo: '实操顺序：\n' +
        '1. 先定时间范围（比如未来 15 天）\n' +
        '2. 用「择日筛选」功能筛出日子本身吉、且适合你要办的事的\n' +
        '3. 再排除：冲你生肖的日子（黄历上有「冲X」）\n' +
        '4. 有条件的，再看这一天冲不冲你的日柱（需要排八字）\n' +
        '5. 最后挑时辰——日吉时凶可以挪时段，日凶时就别硬办\n\n' +
        '如果筛完一个都不剩：说明这段时间本身不利，要么等，要么把事做小。' +
        '不要为了「赶日子」硬挑一个。',
      caution: '择日不是万能的。同一件事，日子好但准备不足也会砸；' +
        '日子一般但准备充分，照样能成。黄历是「顺风」，不是「引擎」。',
      more: '黄历最大的价值不是「哪天能做」，是「哪天不适合做」——' +
        '帮你把明显不该动的日子排除掉，剩下的时间自己去安排。',
      source: '黄历 · 择日通例',
      ruleId: 'ALMANAC-ZERI',
      confidence: 'common'
    }));

    /* ===== 1.5 分事由：同一天，问什么事答案不同 ===== */
    var LJC = ((window.Diting.almanacLore || {}).JIANCHU || {})[jc.name];
    if (LJC) {
      items.push(ex.item({
        title: '今天适合办什么事',
        subtitle: jc.name + '日 · 分事由看',
        level: jc.lucky === '吉' ? 'good' : (jc.lucky === '凶' ? 'bad' : 'flat'),
        brief: LJC.essence,
        why: '同一个「' + jc.name + '日」，问开业、问结婚、问搬家，答案不一样。\n' +
          '通书宜忌与建除十二神一起决定这一天的性子，不是「所有事都吉或都凶」。\n' +
          '所以黄历上的「宜/忌」只是通用建议，具体到你要办的事，还得看这一天的气跟那件事合不合。',
        todo: '【问开业】' + LJC.open +
          '\n\n【问婚嫁】' + LJC.marry +
          '\n\n【问搬家】' + LJC.move +
          '\n\n【问求医】' + LJC.treat +
          '\n\n【另】' + LJC.avoid,
        caution: '分事由看的是「这一天最适合哪类事」，不是「其他事一定不能做」。',
        more: '把今日通书宜忌和建除十二神一起看。它说的是这一天的气往哪个方向走，顺着的容易成，逆着的事倍功半。',
        source: '建除十二神',
        ruleId: 'AL-JC-SCENE',
        confidence: 'common'
      }));
    }

    /* ===== 2. 建除详解 ===== */
    items.push(ex.item({
      title: '建除：' + jc.name + '日',
      subtitle: jc.lucky + ' · ' + a.ganzhi.day + '日',
      level: jc.lucky === '吉' ? 'good' : (jc.lucky === '凶' ? 'bad' : 'flat'),
      brief: jc.mean + '。',
      why: '建除十二神以月建那天为「建」开始，按日逐日轮转——建、除、满、平、定、执、破、危、成、收、开、闭，十二天一轮。\n' +
        '今天轮到「' + jc.name + '」，这一天就有了它的性子。\n' +
        '· 建除定的是「这一天适合做什么类型的事」\n' +
        '· 它不管具体是谁、在哪儿——那是八字和风水的事',
      todo: '宜：' + plainList(jc.yi) + '\n忌：' + plainList(jc.ji),
      caution: jc.name === '破'
        ? '破日在传统里是「诸事不宜」，能改期的尽量改期。真要办，就办「拆、清、了断」这类事。'
        : '宜忌是通用的。具体到你要办的事，还要看当事人的八字和场地。',
      more: '把建除当「今天行不行」的开关。它只是十二分之一的周期，不是判决——一件大事，找对人也比找对日子重要。',
      source: '通书建除 · lunar-javascript',
      ruleId: jc.ruleId,
      confidence: 'verified'
    }));

    /* ===== 3. 黄道黑道详解 ===== */
    items.push(ex.item({
      title: hd.name + '　' + (hd.lucky ? '黄道' : '黑道'),
      subtitle: '值日神 · ' + a.ganzhi.day + '日',
      level: hd.lucky ? 'good' : 'bad',
      brief: (hd.mean || '') + '。',
      why: '黄道黑道十二神按「青龙起日」口诀，跟月支与日支配对：\n' +
        '· 黄道六神：青龙、明堂、金匮、天德、玉堂、司命\n' +
        '· 黑道六神：天刑、朱雀、白虎、天牢、玄武、勾陈\n' +
        '今天值「' + hd.name + '」，吉凶就落在这边。',
      todo: hd.lucky
        ? '黄道日适合见人、谈事、办手续。把最难推的环节挪到今天。'
        : '黑道日不用全停。避开签约、手术、嫁娶这类重事就好，日常照常。',
      caution: '黑道 ≠ 诸事不宜。很多大事就是在黑道日办成的，人也比日子更关键。',
      more: '把黑道日当「今天别出门」。它只是提示阻力大些，不是禁止做事。',
      source: '通书黄道 · lunar-javascript',
      ruleId: hd.ruleId,
      confidence: 'common'
    }));

    /* ===== 3.5 吉神 / 凶煞 / 星宿 ===== */
    if ((a.jiShen && a.jiShen.length) || (a.xiongSha && a.xiongSha.length) || a.xiu) {
      items.push(ex.item({
        title: '吉神与凶煞：今天谁在帮忙，谁在添乱',
        subtitle: '通书神煞 · 二十八宿',
        level: (a.xiongSha && a.xiongSha.length) ? 'flat' : 'good',
        brief: '吉神：' + ((a.jiShen || []).join('、') || '无') + '；凶煞：' + ((a.xiongSha || []).join('、') || '无') + '。',
        why: '通书不是只看「宜/忌」两个词，而是把当天的神煞一起排出来：\n' +
          '· 吉神宜趋：今天可以借力的神煞，做事顺着它们更容易成\n' +
          '· 凶煞宜忌：今天要避开的阻力，尤其是动土、签约、远行\n' +
          '· 二十八宿：' + (a.xiu || '') + '宿，' + (a.zheng || '') + '，' + (a.xiuAnimal || '') + '\n' +
          (a.pengZu ? '· 彭祖百忌：' + a.pengZu + '\n' : '') +
          '这些条目来自通书体系，和「建除十二神」不是同一层，不能只拿建除一行当全部黄历。',
        todo: '实际用法：\n' +
          '· 吉神在场的方位/事项可以优先安排\n' +
          '· 凶煞对应的动作尽量避开，尤其是动土、开市、远行\n' +
          '· 彭祖百忌是古人的日常禁忌，可作提醒，不必过度紧张',
        caution: '神煞各书有出入，通书之间也可能不同；这里取通行通书数据，不作绝对断言。',
        more: '黄历的参考价值，来自「宜忌 + 神煞 + 星宿 + 时辰」一起看，而不是只看一个「平日」。',
        source: '通书神煞 / 二十八宿 / 彭祖百忌（lunar-javascript）',
        ruleId: 'AL-SHENSHA',
        confidence: 'common'
      }));
    }

    /* ===== 4. 宜忌翻译 ===== */
    items.push(ex.item({
      title: '今天适合办什么',
      subtitle: '黄历术语对照',
      level: isGoodDay ? 'good' : 'flat',
      brief: '黄历上的「开市」「纳财」这些词，翻成今天的话是——',
      why: '「宜」列的是这一天做的事比较顺，「忌」列的是容易出岔子。\n' +
        '但这些词是古人的行业用语，不翻译看不懂：\n' +
        '· 开市 = 开业、签合同、进第一批货\n' +
        '· 纳财 = 收账、进货款\n' +
        '· 立券 = 签合约、立字据\n' +
        '· 入宅 = 搬家入住',
      todo: '宜：\n' + jc.yi.split(/[、,，]/).map(function (w) {
        var k = w.trim();
        return '· ' + k + (YI_JI_DICT[k] ? '——' + YI_JI_DICT[k] : '');
      }).join('\n') +
        '\n\n忌：\n' + jc.ji.split(/[、,，]/).map(function (w) {
          var k = w.trim();
          return '· ' + k + (YI_JI_DICT[k] ? '——' + YI_JI_DICT[k] : '');
        }).join('\n'),
      caution: '宜忌表是通用的，同一件事在不同人身上结果不同。比如「宜开市」，但你八字今天冲，那也不宜。',
      more: '把宜忌当成「必须做／绝对不能做」。它更像是这一天的"顺风方向"。',
      source: '黄历术语通行释义',
      ruleId: 'AL-DICT',
      confidence: 'common'
    }));

    /* ===== 4. 冲煞详解 ===== */
    items.push(ex.item({
      title: '冲' + a.chong.animal,
      subtitle: a.chong.zhi + '日 · 煞' + a.chong.dir,
      level: 'bad',
      brief: '今天日支是「' + a.dayZhi + '」，与「' + a.chong.zhi + '」相冲，属' + a.chong.animal + '的人今天气最不顺。',
      why: '十二地支两两相冲，相隔六位。日支冲哪个，那个生肖的人当天就受影响最大。\n另外「煞' + a.chong.dir + '」指的是这个方向今天不宜动土、远行。',
      todo: '属' + a.chong.animal + '的：重要决策缓一天。\n其他人：不用紧张，跟你没关系。',
      caution: '冲煞只论生肖，很粗。真正精准要看八字里有没有这个字，不是属啥就一定冲。',
      more: '一听「冲」就慌。冲不等于灾，很多时候只是「事情容易反复」，多留个心眼就行。',
      source: '地支六冲 · 通用黄历',
      ruleId: 'AL-CHONG',
      confidence: 'common'
    }));

    window.Diting.insight.set(items);
  }

  function renderPick(el, today) {
    var p = st.date.split('-');
    var list = pickDays(parseInt(p[0], 10), parseInt(p[1], 10), parseInt(p[2], 10), st.event, st.range);
    var box = el.querySelector('.al-pick-res');

    if (!list.length) {
      box.innerHTML = '<p class="hint" style="margin-top:14px">这 ' + st.range + ' 天内没有同时满足条件的日子，建议放宽范围、换事由，或取消生肖过滤。</p>';
      return;
    }

    var filterNote = st.zodiac ? '（已排除冲' + st.zodiac + '的日子）' : '';
    var html = '<p class="hint" style="margin:14px 0 10px">未来 ' + st.range + ' 天内共 <b style="color:var(--ink)">' +
      list.length + '</b> 个可用日' + filterNote + '，' + (st.sort === 'rank' ? '按宜项匹配度排序' : '按日期排序') + '：</p>';
    html += list.slice(0, 20).map(function (x) {
      return '<div class="pick-item">' +
        '<span class="pick-date">' + x.m + '/' + x.d + '</span>' +
        '<span class="pick-week">周' + x.week + '</span>' +
        '<span class="pick-lunar">' + x.lunar + '</span>' +
        '<span class="pick-tag">' + x.jianchu + '·' + x.huangdao + '</span>' +
        (x.yiHit && x.yiHit.length ? '<span class="pick-reason">宜 ' + x.yiHit.slice(0, 3).join('、') + '</span>' : '') +
      '</div>';
    }).join('');
    if (list.length > 20) {
      html += '<p class="hint" style="margin-top:10px">仅显示前 20 个。</p>';
    }
    box.innerHTML = html;
  }

  T.register({
    id: 'almanac',
    name: '黄历',
    icon: '📅',
    subtitle: '建除 · 黄道 · 宜忌 · 择日',
    order: 2,
    create: create
  });

  /* 对外暴露，便于测试与跨模块调用 */
  window.Diting.almanac = {
    almanac: almanac,
    pickDays: pickDays,
    fits: fits,
    EVENTS: EVENTS,
    JIANCHU: JIANCHU
  };
})();
