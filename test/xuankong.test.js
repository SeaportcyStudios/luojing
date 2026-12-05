/**
 * 玄空飞星验证
 * 运行：node test/xuankong.test.js
 */
'use strict';

global.window = global;
require('../core/registry.js');
require('../core/svg.js');
require('../core/calendar.js');
// engine 是 UMD：node 下走 module.exports，需要手动挂到 window 供模块读取
global.window.LuopanEngine = require('../modules/space/engine.js');
require('../modules/xuankong/index.js');

const X = global.Diting.xuankong;

let fail = 0;
function ok(cond, msg, got) {
  if (cond) console.log('  PASS  ' + msg + (got !== undefined ? '  [' + got + ']' : ''));
  else { console.log('  FAIL  ' + msg + (got !== undefined ? '  [实得 ' + got + ']' : '')); fail++; }
}

console.log('=== 1. 三元九运 ===');
ok(X.yunOf(2024).yun === 9, '2024 = 九运', String(X.yunOf(2024).yun));
ok(X.yunOf(2024).startYear === 2024, '九运始于 2024', String(X.yunOf(2024).startYear));
ok(X.yunOf(2004).yun === 8, '2004 = 八运', String(X.yunOf(2004).yun));
ok(X.yunOf(1984).yun === 7, '1984 = 七运', String(X.yunOf(1984).yun));
ok(X.yunOf(1864).yun === 1, '1864 = 一运', String(X.yunOf(1864).yun));
ok(X.yunOf(2023).yun === 8, '2023 仍八运', String(X.yunOf(2023).yun));

console.log('\n=== 2. 飞宫路径：5 入中顺飞应得洛书 ===');
const g5 = X.fly(5, true);
// 洛书：上排 4 9 2 / 中排 3 5 7 / 下排 8 1 6
ok(g5[0][0] === 4 && g5[0][1] === 9 && g5[0][2] === 2, '上排 4 9 2', g5[0].join(' '));
ok(g5[1][0] === 3 && g5[1][1] === 5 && g5[1][2] === 7, '中排 3 5 7', g5[1].join(' '));
ok(g5[2][0] === 8 && g5[2][1] === 1 && g5[2][2] === 6, '下排 8 1 6', g5[2].join(' '));

console.log('\n=== 3. 逆飞 ===');
const g5r = X.fly(5, false);
ok(g5r[1][1] === 5, '中宫仍为 5');
ok(g5r[2][2] === 4, '乾宫为 4（5 逆飞一位）', String(g5r[2][2]));
ok(g5r[1][2] === 3, '兑宫为 3', String(g5r[1][2]));

console.log('\n=== 4. 九宫布局 ===');
// 上南下北：巽4 离9 坤2 / 震3 中5 兑7 / 艮8 坎1 乾6
ok(X.GRID[0][0] === '巽' && X.GRID[0][1] === '离' && X.GRID[0][2] === '坤', '上排 巽 离 坤');
ok(X.GRID[1][1] === '中', '中宫为「中」');
ok(X.GRID[2][1] === '坎', '下排中为坎（北）');

console.log('\n=== 5. 排盘结构 ===');
const c = X.chart(315, 2024);   // 坐西北（乾）
ok(c.ok === true, '排盘成功');
ok(c.yun.yun === 9, '2024 年取九运', String(c.yun.yun));
ok(c.sit.gua === '乾', '坐山为乾', c.sit.gua);
ok(c.facing.gua === '巽', '向首为巽', c.facing.gua);
ok(c.cells.length === 9, '九宫齐全', String(c.cells.length));
ok(c.cells.every(x => x.yun >= 1 && x.yun <= 9), '运星均在 1-9');
ok(c.cells.every(x => x.shan >= 1 && x.shan <= 9), '山星均在 1-9');
ok(c.cells.every(x => x.xiang >= 1 && x.xiang <= 9), '向星均在 1-9');

console.log('\n=== 6. 每宫每星不重复（同一盘内 1-9 各一次）===');
const yunSet = new Set(c.cells.map(x => x.yun));
const shanSet = new Set(c.cells.map(x => x.shan));
const xiangSet = new Set(c.cells.map(x => x.xiang));
ok(yunSet.size === 9, '运星 1-9 各现一次', String(yunSet.size));
ok(shanSet.size === 9, '山星 1-9 各现一次', String(shanSet.size));
ok(xiangSet.size === 9, '向星 1-9 各现一次', String(xiangSet.size));

console.log('\n=== 7. 坐山宫运星取数 ===');
// 乾宫在 3×3 的 (2,2)，运星盘该格即坐山宫运星
const yunPan = X.fly(9, true);
const expectSit = yunPan[2][2];
ok(c.sitPalaceStar === expectSit, '坐山宫（乾）运星取数正确', String(c.sitPalaceStar));

console.log('\n' + (fail === 0 ? '全部通过' : '失败 ' + fail + ' 项'));
process.exit(fail === 0 ? 0 : 1);
