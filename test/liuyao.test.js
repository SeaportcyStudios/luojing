/**
 * 六爻验证
 * 运行：node test/liuyao.test.js
 */
'use strict';

global.window = global;
require('../core/registry.js');
require('../core/calendar.js');
require('../modules/liuyao/index.js');

const L = global.Diting.liuyao;
const C = global.Diting.calendar;

let fail = 0;
function ok(cond, msg, got) {
  if (cond) console.log('  PASS  ' + msg + (got !== undefined ? '  [' + got + ']' : ''));
  else { console.log('  FAIL  ' + msg + (got !== undefined ? '  [实得 ' + got + ']' : '')); fail++; }
}

console.log('=== 1. 八宫卦表完整性 ===');
let total = 0;
const seen = new Set();
Object.keys(L.GONG).forEach(g => {
  L.GONG[g].list.forEach(pair => {
    total++;
    seen.add(pair[0] + pair[1]);
  });
});
ok(Object.keys(L.GONG).length === 8, '八个宫', String(Object.keys(L.GONG).length));
ok(total === 64, '共 64 卦', String(total));
ok(seen.size === 64, '无重复卦', String(seen.size));

console.log('\n=== 2. 京房卦序 ===');
// 乾宫第一卦为乾为天（乾上乾下）
ok(L.GONG['乾'].list[0][0] === '乾' && L.GONG['乾'].list[0][1] === '乾', '乾宫首卦 = 乾为天');
// 乾宫第二卦为天风姤（乾上巽下）
ok(L.GONG['乾'].list[1][0] === '乾' && L.GONG['乾'].list[1][1] === '巽', '乾宫二卦 = 天风姤');
// 乾宫末卦为火天大有（离上乾下）
ok(L.GONG['乾'].list[7][0] === '离' && L.GONG['乾'].list[7][1] === '乾', '乾宫末卦 = 火天大有');

const f1 = L.findGong('乾', '巽');
ok(f1.gong === '乾' && f1.pos === 2, '天风姤属乾宫第 2 卦', f1.gong + '/' + f1.pos);
const f2 = L.findGong('离', '乾');
ok(f2.gong === '乾' && f2.pos === 8, '火天大有属乾宫第 8 卦', f2.gong + '/' + f2.pos);

console.log('\n=== 3. 纳甲 ===');
ok(L.NAJIA['乾'].inner[0] === '甲子', '乾内卦初爻纳甲子', L.NAJIA['乾'].inner[0]);
ok(L.NAJIA['乾'].outer[0] === '壬午', '乾外卦四爻纳壬午', L.NAJIA['乾'].outer[0]);
ok(L.NAJIA['坤'].inner[0] === '乙未', '坤内卦初爻纳乙未', L.NAJIA['坤'].inner[0]);
ok(L.NAJIA['震'].inner[0] === '庚子', '震内卦初爻纳庚子', L.NAJIA['震'].inner[0]);

console.log('\n=== 4. 装卦：乾为天（六爻全阳，无动）===');
const qianYao = [1, 1, 1, 1, 1, 1].map(v => ({ yang: true, moving: false }));
const r = L.zhuangGua(qianYao, 0);   // 甲日
ok(r.ok === true, '装卦成功');
ok(r.ben.name === '乾为天', '卦名 = 乾为天', r.ben.name);
ok(r.ben.gong === '乾' && r.ben.pos === 1, '属乾宫第 1 卦');
ok(r.ben.shi === 6 && r.ben.ying === 3, '世在六爻、应在三爻', r.ben.shi + '/' + r.ben.ying);
ok(r.ben.gongWx === '金', '宫五行 = 金', r.ben.gongWx);

console.log('\n=== 5. 六亲 ===');
// 乾宫属金：初爻甲子(水) → 金生水 = 子孙
ok(r.ben.lines[0].liuqin === '子孙', '乾宫初爻甲子(水) = 子孙', r.ben.lines[0].liuqin);
// 二爻甲寅(木) → 金克木 = 妻财
ok(r.ben.lines[1].liuqin === '妻财', '二爻甲寅(木) = 妻财', r.ben.lines[1].liuqin);
// 三爻甲辰(土) → 土生金 = 父母
ok(r.ben.lines[2].liuqin === '父母', '三爻甲辰(土) = 父母', r.ben.lines[2].liuqin);
// 四爻壬午(火) → 火克金 = 官鬼
ok(r.ben.lines[3].liuqin === '官鬼', '四爻壬午(火) = 官鬼', r.ben.lines[3].liuqin);
// 五爻壬申(金) → 同我 = 兄弟
ok(r.ben.lines[4].liuqin === '兄弟', '五爻壬申(金) = 兄弟', r.ben.lines[4].liuqin);

console.log('\n=== 6. 六神（甲日青龙起初爻）===');
ok(r.ben.lines[0].liushen === '青龙', '甲日初爻青龙', r.ben.lines[0].liushen);
ok(r.ben.lines[1].liushen === '朱雀', '二爻朱雀', r.ben.lines[1].liushen);
ok(r.ben.lines[5].liushen === '玄武', '上爻玄武', r.ben.lines[5].liushen);

console.log('\n=== 7. 动爻变卦 ===');
// 乾为天初爻动 → 变卦为天风姤（下卦乾变巽）
const movYao = [1, 1, 1, 1, 1, 1].map((v, i) => ({ yang: true, moving: i === 0 }));
const r2 = L.zhuangGua(movYao, 0);
ok(r2.bian !== null, '有变卦');
ok(r2.bian.name === '天风姤', '乾初爻动 → 天风姤', r2.bian.name);

console.log('\n=== 8. 摇卦随机性 ===');
const s = L.shake();
ok(s.length === 6, '摇出六爻', String(s.length));
ok(s.every(y => [6, 7, 8, 9].indexOf(y.raw) >= 0), '每爻为 6/7/8/9');
ok(s.every(y => (y.raw === 7 || y.raw === 9) === y.yang), '7/9 为阳，6/8 为阴');
ok(s.every(y => (y.raw === 6 || y.raw === 9) === y.moving), '6/9 为动爻');

console.log('\n=== 9. 全部 64 卦可装 ===');
let packOk = 0;
Object.keys(L.GONG).forEach(g => {
  L.GONG[g].list.forEach(pair => {
    // 由上下卦构造六爻
    const BITS = { '乾': 7, '兑': 6, '离': 5, '震': 4, '巽': 3, '坎': 2, '艮': 1, '坤': 0 };
    const d = BITS[pair[1]], u = BITS[pair[0]];
    const yao = [(d >> 2) & 1, (d >> 1) & 1, d & 1, (u >> 2) & 1, (u >> 1) & 1, u & 1]
      .map(v => ({ yang: v === 1, moving: false }));
    const res = L.zhuangGua(yao, 0);
    if (res.ok) packOk++;
  });
});
ok(packOk === 64, '64 卦全部可装', String(packOk));

console.log('\n' + (fail === 0 ? '全部通过' : '失败 ' + fail + ' 项'));
process.exit(fail === 0 ? 0 : 1);
