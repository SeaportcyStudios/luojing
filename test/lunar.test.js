/**
 * 农历核心验证
 * 运行：node test/lunar.test.js
 */
'use strict';

global.window = global;
require('../core/calendar.js');
require('../core/lunar.js');
const C = global.Diting.calendar;
const L = global.Diting.lunar;

let fail = 0;
function ok(cond, msg, got) {
  if (cond) console.log('  PASS  ' + msg + (got !== undefined ? '  [' + got + ']' : ''));
  else { console.log('  FAIL  ' + msg + (got !== undefined ? '  [实得 ' + got + ']' : '')); fail++; }
}

function lunarText(y, m, d) {
  const r = L.solarToLunar(y, m, d);
  return r.ganzhiYear + '年 ' + r.monthName + r.dayName;
}

console.log('=== 1. 朔的计算 ===');
// 已知：2000-01-06 18:14 UT 为朔
const nm = L.newMoonNear(2451550);
const nmDay = L.jdToDay(nm);
ok(nmDay === C.jdn(2000, 1, 7) || nmDay === C.jdn(2000, 1, 6),
  '2000-01 朔落在 1/6 或 1/7（北京）', C.beijingFromJD(nm).month + '/' + C.beijingFromJD(nm).day);

console.log('\n=== 2. 春节（正月初一）===');
ok(lunarText(2024, 2, 10) === '甲辰年 正月初一', '2024-02-10 = 甲辰年正月初一', lunarText(2024, 2, 10));
ok(lunarText(2023, 1, 22) === '癸卯年 正月初一', '2023-01-22 = 癸卯年正月初一', lunarText(2023, 1, 22));
ok(lunarText(2025, 1, 29) === '乙巳年 正月初一', '2025-01-29 = 乙巳年正月初一', lunarText(2025, 1, 29));

console.log('\n=== 3. 除夕（春节前一天）===');
const c2024 = L.solarToLunar(2024, 2, 9);
ok(c2024.month === 12, '2024-02-09 是腊月', c2024.monthName);
ok(c2024.day === 29 || c2024.day === 30, '除夕为廿九或三十', c2024.dayName);
console.log('        2024-02-09 = ' + c2024.ganzhiYear + '年 ' + c2024.monthName + c2024.dayName);

console.log('\n=== 4. 闰月检测 ===');
// 2023 年闰二月；闰二月初一 = 2023-03-22
const leap = L.solarToLunar(2023, 3, 22);
ok(leap.isLeap === true, '2023-03-22 是闰月', leap.monthName);
ok(leap.month === 2, '闰的是二月', String(leap.month));
console.log('        2023-03-22 = ' + leap.ganzhiYear + '年 ' + leap.monthName + leap.dayName);

// 2025 年闰六月；闰六月初一 = 2025-07-25
const leap2 = L.solarToLunar(2025, 7, 25);
ok(leap2.isLeap === true, '2025-07-25 是闰月', leap2.monthName);
ok(leap2.month === 6, '闰的是六月', String(leap2.month));
console.log('        2025-07-25 = ' + leap2.ganzhiYear + '年 ' + leap2.monthName + leap2.dayName);

console.log('\n=== 5. 平年不应有闰月 ===');
const py = L.solarToLunar(2024, 6, 1);
ok(py.isLeapYear === false, '2024 农历年无闰月', '月数=' + py.monthsInYear);
ok(py.monthsInYear === 12, '2024 农历年 12 个月', String(py.monthsInYear));

console.log('\n=== 6. 月份推进 ===');
// 2024 正月初一 2/10，正月十五 = 2/24，二月初一 = 3/10
const d15 = L.solarToLunar(2024, 2, 24);
ok(d15.month === 1 && d15.day === 15, '2024-02-24 = 正月十五', d15.monthName + d15.dayName);
const d2 = L.solarToLunar(2024, 3, 10);
ok(d2.month === 2 && d2.day === 1, '2024-03-10 = 二月初一', d2.monthName + d2.dayName);

console.log('\n=== 7. 干支年 ===');
const gy = L.solarToLunar(2024, 6, 1);
ok(gy.ganzhiYear === '甲辰', '2024 农历年干支 甲辰', gy.ganzhiYear);
const gy2 = L.solarToLunar(2023, 6, 1);
ok(gy2.ganzhiYear === '癸卯', '2023 农历年干支 癸卯', gy2.ganzhiYear);

console.log('\n=== 8. 腊月末与正月衔接 ===');
const lastDay = L.solarToLunar(2024, 2, 9);
const firstDay = L.solarToLunar(2024, 2, 10);
ok(lastDay.ganzhiYear === '癸卯' && firstDay.ganzhiYear === '甲辰',
  '跨春节干支年切换（癸卯→甲辰）', lastDay.ganzhiYear + '→' + firstDay.ganzhiYear);

console.log('\n' + (fail === 0 ? '全部通过' : '失败 ' + fail + ' 项'));
process.exit(fail === 0 ? 0 : 1);
