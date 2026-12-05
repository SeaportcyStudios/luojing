/**
 * 黄历模块验证
 * 运行：node test/almanac.test.js
 */
'use strict';

global.window = global;
require('../core/registry.js');
require('../core/svg.js');
require('../core/calendar.js');
require('../core/lunar.js');
require('../modules/almanac/index.js');

const C = global.Diting.calendar;
const A = global.Diting.almanac;

let fail = 0;
function ok(cond, msg, got) {
  if (cond) console.log('  PASS  ' + msg + (got !== undefined ? '  [' + got + ']' : ''));
  else { console.log('  FAIL  ' + msg + (got !== undefined ? '  [实得 ' + got + ']' : '')); fail++; }
}

console.log('=== 1. 结构完整性 ===');
const a = A.almanac(2024, 2, 10);
ok(a.ok === true, '返回 ok');
ok(a.lunar.monthName === '正月' && a.lunar.day === 1, '2024-02-10 = 正月初一', a.lunar.text);
ok(a.ganzhi.day === '甲辰', '日柱 甲辰', a.ganzhi.day);
ok(a.jianchu && a.jianchu.name, '有建除神', a.jianchu.name);
ok(a.huangdao && a.huangdao.name, '有黄道黑道', a.huangdao.name);
ok(a.chong && a.chong.text, '有冲煞', a.chong.text);

console.log('\n=== 2. 建除以月建起「建」 ===');
// 找到日支与月支相同的日子，建除应为「建」
let found = false;
for (let i = 0; i < 40; i++) {
  const dt = new Date(2024, 1, 1 + i);   // 2024 年 2 月起
  const y = dt.getFullYear(), m = dt.getMonth() + 1, d = dt.getDate();
  const day = A.almanac(y, m, d);
  const fp = C.fourPillars({ year: y, month: m, day: d, hour: 12, minute: 0 });
  const dayZhi = C.ZHI.indexOf(day.dayZhi);
  const monthZhi = fp.pillars.month.zhiIdx;
  if (dayZhi === monthZhi) {
    ok(day.jianchu.name === '建', `${y}-${m}-${d} 日支=月支(${C.ZHI[monthZhi]})，建除=建`, day.jianchu.name);
    found = true;
    break;
  }
}
ok(found, '在 40 天内找到建日');

console.log('\n=== 3. 建除十二神顺序循环（须避开交节）===');
// 2024 惊蛰 3/5 → 清明 4/4，取 3/10 起 12 天，全程在卯月内，不跨节
const seq = [];
for (let i = 0; i < 12; i++) {
  const dt = new Date(2024, 2, 10 + i);
  seq.push(A.almanac(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()).jianchu.name);
}
const uniq = new Set(seq);
ok(uniq.size === 12, '同一月建内连续 12 天建除神互不相同', seq.join(''));
const allNames = A.JIANCHU.map(x => x.name).join('');
ok(seq.join('').split('').every(ch => allNames.includes(ch)), '建除神均在十二神范围内');

console.log('\n=== 3b. 交节处建除重起（这是正确行为）===');
// 2024 惊蛰 3/5 交节，月建由寅转卯，建除序列应在该处重置
const before = A.almanac(2024, 3, 4);
const after = A.almanac(2024, 3, 5);
ok(before.monthZhi !== after.monthZhi, '3/5 惊蛰前后月建不同', before.monthZhi + '→' + after.monthZhi);
console.log('        3/4 建除=' + before.jianchu.name + '，3/5 建除=' + after.jianchu.name);

console.log('\n=== 4. 冲煞 ===');
// 冲 = 日支 + 6
const chongOk = (() => {
  for (let i = 0; i < 12; i++) {
    const dt = new Date(2024, 5, 1 + i);
    const day = A.almanac(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    const dz = C.ZHI.indexOf(day.dayZhi);
    const cz = C.ZHI.indexOf(day.chong.zhi);
    if ((dz + 6) % 12 !== cz) return false;
  }
  return true;
})();
ok(chongOk, '冲一律为日支冲（相隔 6 位）');

console.log('\n=== 5. 破日不择 ===');
const po = A.JIANCHU.find(x => x.name === '破');
ok(po.lucky === '凶', '破日为凶');
ok(A.fits({ jianchu: { name: '破', yi: '开市', ji: '' }, huangdao: { lucky: true } }, 'open') === false,
  '破日不被选为吉日');

console.log('\n=== 6. 择日筛选 ===');
const picks = A.pickDays(2024, 3, 1, 'open', 60);
ok(Array.isArray(picks), '返回数组');
ok(picks.length > 0 && picks.length < 60, '有筛选效果（非全选）', picks.length + ' 个');
ok(picks.every(p => p.jianchu !== '破'), '结果中无破日');
ok(picks.every(p => p.y >= 2024), '日期在范围内');
console.log('        前 3 个：' + picks.slice(0, 3).map(p => p.m + '/' + p.d + ' ' + p.jianchu).join('，'));

console.log('\n=== 7. 宜忌对应 ===');
const jc = A.almanac(2024, 2, 10).jianchu;
ok(jc.yi.length > 0, '宜非空', jc.yi);
ok(jc.ji.length > 0, '忌非空', jc.ji);

console.log('\n=== 8. 黄道黑道 12 神 ===');
const hdNames = new Set();
for (let i = 0; i < 60; i++) {
  const dt = new Date(2024, 0, 1 + i);
  hdNames.add(A.almanac(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()).huangdao.name);
}
ok(hdNames.size === 12, '60 天内出现全部 12 个黄道黑道神', hdNames.size + ' 个');

console.log('\n' + (fail === 0 ? '全部通过' : '失败 ' + fail + ' 项'));
process.exit(fail === 0 ? 0 : 1);
