/**
 * 梅花易数验证
 * 运行：node test/meihua.test.js
 */
'use strict';

global.window = global;
require('../core/registry.js');
require('../core/svg.js');
require('../core/calendar.js');
require('../core/lunar.js');
require('../modules/meihua/index.js');

const M = global.Diting.meihua;

let fail = 0;
function ok(cond, msg, got) {
  if (cond) console.log('  PASS  ' + msg + (got !== undefined ? '  [' + got + ']' : ''));
  else { console.log('  FAIL  ' + msg + (got !== undefined ? '  [实得 ' + got + ']' : '')); fail++; }
}

console.log('=== 1. 六十四卦表完整性 ===');
let count = 0;
const names = new Set();
Object.keys(M.GUA64).forEach(up => {
  Object.keys(M.GUA64[up]).forEach(down => {
    count++;
    names.add(M.GUA64[up][down]);
  });
});
ok(count === 64, '共 64 个卦名', String(count));
ok(names.size === 64, '卦名无重复', String(names.size));
ok(Object.keys(M.GUA64).length === 8, '八个上卦', String(Object.keys(M.GUA64).length));
ok(M.GUA64['乾']['乾'] === '乾为天', '乾上乾下 = 乾为天');
ok(M.GUA64['坤']['坤'] === '坤为地', '坤上坤下 = 坤为地');
ok(M.GUA64['坎']['离'] === '水火既济', '坎上离下 = 水火既济');
ok(M.GUA64['离']['坎'] === '火水未济', '离上坎下 = 火水未济');

console.log('\n=== 2. 经典案例：辰年十二月十七日申时 → 泽火革 ===');
// 原文：辰年(5) + 十二月(12) + 十七日(17) = 34 → 34%8=2 → 兑（上卦）
//       34 + 申时(9) = 43 → 43%8=3 → 离（下卦）；43%6=1 → 初爻动
const up = M.guaByNum(34 % 8 === 0 ? 8 : 34 % 8);
const down = M.guaByNum(43 % 8 === 0 ? 8 : 43 % 8);
const dong = 43 % 6 === 0 ? 6 : 43 % 6;
ok(up.name === '兑', '上卦为兑', up.name);
ok(down.name === '离', '下卦为离', down.name);
ok(dong === 1, '动爻为初爻', String(dong));

const r = M.build({ up: up, down: down, moving: dong, method: '经典案例', seed: {} });
ok(r.ben.name === '泽火革', '本卦 = 泽火革', r.ben.name);
ok(r.ben.up === '兑' && r.ben.down === '离', '上兑下离');

console.log('\n=== 3. 卦爻编码自洽 ===');
// 乾为天：六爻全阳
const qian = M.build({ up: M.guaByNum(1), down: M.guaByNum(1), moving: 1, method: 't', seed: {} });
ok(qian.ben.yao.join('') === '111111', '乾卦六爻全阳', qian.ben.yao.join(''));
// 坤为地：六爻全阴
const kun = M.build({ up: M.guaByNum(8), down: M.guaByNum(8), moving: 1, method: 't', seed: {} });
ok(kun.ben.yao.join('') === '000000', '坤卦六爻全阴', kun.ben.yao.join(''));

console.log('\n=== 4. 变卦：动爻取反 ===');
ok(qian.bian.yao[0] === 0, '乾卦初爻动 → 变卦初爻为阴');
ok(qian.bian.yao.slice(1).join('') === '11111', '乾卦其余五爻不变');
ok(qian.bian.name === '天风姤', '乾初爻动 → 天风姤', qian.bian.name);

console.log('\n=== 5. 体用判定 ===');
// 动爻在上卦（4-6）→ 上卦为用，下卦为体
const r4 = M.build({ up: M.guaByNum(1), down: M.guaByNum(8), moving: 4, method: 't', seed: {} });
ok(r4.tiYong.ti.gua === '坤', '动爻在上卦时，下卦坤为体', r4.tiYong.ti.gua);
ok(r4.tiYong.yong.gua === '乾', '动爻在上卦时，上卦乾为用', r4.tiYong.yong.gua);
// 动爻在下卦（1-3）→ 下卦为用，上卦为体
const r2 = M.build({ up: M.guaByNum(1), down: M.guaByNum(8), moving: 2, method: 't', seed: {} });
ok(r2.tiYong.ti.gua === '乾', '动爻在下卦时，上卦乾为体', r2.tiYong.ti.gua);
ok(r2.tiYong.yong.gua === '坤', '动爻在下卦时，下卦坤为用', r2.tiYong.yong.gua);

console.log('\n=== 6. 五行生克 ===');
// 体坤(土) 用乾(金)：土生金 = 体生用
ok(r4.tiYong.relation === '体生用', '坤(土)体 + 乾(金)用 = 体生用', r4.tiYong.relation);
// 体乾(金) 用坤(土)：土生金 = 用生体
ok(r2.tiYong.relation === '用生体', '乾(金)体 + 坤(土)用 = 用生体', r2.tiYong.relation);

// 比和
const same = M.build({ up: M.guaByNum(1), down: M.guaByNum(1), moving: 1, method: 't', seed: {} });
ok(same.tiYong.relation === '体用比和', '乾体乾用 = 比和', same.tiYong.relation);

console.log('\n=== 7. 互卦 ===');
// 泽火革：初爻到上爻
console.log('        泽火革六爻：' + r.ben.yao.join(''));
console.log('        互卦：' + r.hu.name);
ok(r.hu.name && r.hu.name.length >= 3, '互卦有名', r.hu.name);

console.log('\n=== 8. 数字起卦确定性 ===');
const a1 = M.fromNumbers(7, 13);
const a2 = M.fromNumbers(7, 13);
ok(a1.ben.name === a2.ben.name && a1.moving === a2.moving, '同数字两次起卦一致');
ok(a1.moving >= 1 && a1.moving <= 6, '动爻在 1-6 范围', String(a1.moving));

console.log('\n=== 9. 时间起卦 ===');
const t1 = M.fromTime(2024, 2, 10, 12);
ok(t1.ok === true, '时间起卦成功');
ok(t1.ben.name && t1.ben.name.length >= 3, '得到卦名', t1.ben.name);
ok(t1.moving >= 1 && t1.moving <= 6, '动爻合法', String(t1.moving));
console.log('        2024-02-10 12时 → ' + t1.ben.name + '，动' + t1.moving + '爻，「' + t1.tiYong.relation + '」');

console.log('\n' + (fail === 0 ? '全部通过' : '失败 ' + fail + ' 项'));
process.exit(fail === 0 ? 0 : 1);
