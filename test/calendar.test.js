/**
 * 历法与八字核心验证
 * 运行：node test/calendar.test.js
 */
'use strict';

global.window = global;
require('../core/calendar.js');
const C = global.Diting.calendar;

let fail = 0;
function ok(cond, msg, got) {
  if (cond) console.log('  PASS  ' + msg);
  else { console.log('  FAIL  ' + msg + (got !== undefined ? '（实得 ' + got + '）' : '')); fail++; }
}

console.log('=== 1. 儒略日基准 ===');
ok(C.jdn(1900, 1, 1) === 2415021, '1900-01-01 JDN = 2415021', C.jdn(1900, 1, 1));
ok(C.jdn(2000, 1, 1) === 2451545, '2000-01-01 JDN = 2451545', C.jdn(2000, 1, 1));
ok(C.jdn(2024, 2, 10) === 2460351, '2024-02-10 JDN = 2460351', C.jdn(2024, 2, 10));

console.log('\n=== 2. 日柱基准 ===');
// 1900-01-01 应为甲戌（六十甲子第11位，0-based 10）
ok(C.ganZhiOf(C.dayGanZhiIndex(2415021)) === '甲戌', '1900-01-01 = 甲戌日', C.ganZhiOf(C.dayGanZhiIndex(2415021)));
// 2000-01-01 应为戊午（第55位）
ok(C.ganZhiOf(C.dayGanZhiIndex(2451545)) === '戊午', '2000-01-01 = 戊午日', C.ganZhiOf(C.dayGanZhiIndex(2451545)));

console.log('\n=== 3. 节气时刻（2024 立春 ≈ 2/4 16:27 北京）===');
const lc = C.beijingFromJD(C.termJD(2024, C.JIE[0]));
ok(lc.month === 2, '立春在 2 月', lc.month);
ok(lc.day === 4, '立春在 4 日', lc.day);
console.log('        实得：' + lc.year + '-' + lc.month + '-' + lc.day + ' ' + lc.hour + ':' + lc.minute);

const dz = C.beijingFromJD(C.termJD(2024, C.JIE[10]));
ok(dz.month === 12 && (dz.day === 6 || dz.day === 7), '大雪在 12/6-7', dz.month + '/' + dz.day);

// 节气精度：2024 立春标准时刻 2/4 16:26~16:27（北京时间）
const lcMin = lc.hour * 60 + lc.minute;
const stdMin = 16 * 60 + 27;
ok(Math.abs(lcMin - stdMin) <= 12,
  '立春时刻误差 ≤ 12 分钟（标准 16:27，实得 ' + lc.hour + ':' + lc.minute + '）');

console.log('\n=== 4. 四柱：2000-01-01 12:00（应 己卯 丙子 戊午 戊午）===');
const a = C.fourPillars({ year: 2000, month: 1, day: 1, hour: 12, minute: 0 });
const gz = p => p.year.gz + ' ' + p.month.gz + ' ' + p.day.gz + ' ' + p.hour.gz;
ok(a.pillars.year.gz === '己卯', '年柱 己卯', a.pillars.year.gz);
ok(a.pillars.month.gz === '丙子', '月柱 丙子', a.pillars.month.gz);
ok(a.pillars.day.gz === '戊午', '日柱 戊午', a.pillars.day.gz);
ok(a.pillars.hour.gz === '戊午', '时柱 戊午', a.pillars.hour.gz);
console.log('        四柱：' + gz(a.pillars));

console.log('\n=== 5. 四柱：2024-02-10 12:00（立春后，应甲辰年 丙寅月）===');
const b = C.fourPillars({ year: 2024, month: 2, day: 10, hour: 12, minute: 0 });
ok(b.pillars.year.gz === '甲辰', '年柱 甲辰', b.pillars.year.gz);
ok(b.pillars.month.gz === '丙寅', '月柱 丙寅', b.pillars.month.gz);
ok(b.yearChangedByLiChun === false, '已过立春，年柱归本年');
console.log('        四柱：' + gz(b.pillars));

console.log('\n=== 6. 立春换年：2024-02-01（立春前，年柱应退到癸卯）===');
const c = C.fourPillars({ year: 2024, month: 2, day: 1, hour: 12, minute: 0 });
ok(c.pillars.year.gz === '癸卯', '年柱 癸卯', c.pillars.year.gz);
ok(c.yearChangedByLiChun === true, '标记为立春前换年');

console.log('\n=== 7. 月建推进 ===');
const m3 = C.fourPillars({ year: 2024, month: 3, day: 10, hour: 12, minute: 0 });
ok(m3.pillars.month.zhi === '卯', '3/10 应卯月', m3.pillars.month.zhi);
const m7 = C.fourPillars({ year: 2024, month: 7, day: 10, hour: 12, minute: 0 });
ok(m7.pillars.month.zhi === '未', '7/10 应未月', m7.pillars.month.zhi);

console.log('\n=== 8. 时柱五鼠遁 ===');
const h0 = C.fourPillars({ year: 2024, month: 2, day: 10, hour: 1, minute: 0 });
const h12 = C.fourPillars({ year: 2024, month: 2, day: 10, hour: 12, minute: 0 });
ok(h0.pillars.hour.zhi === '丑', '1:00 为丑时', h0.pillars.hour.zhi);
ok(h12.pillars.hour.zhi === '午', '12:00 为午时', h12.pillars.hour.zhi);
// 同一天，午时地支必为午，天干按日干推
ok(h12.pillars.hour.ganIdx === (h12.pillars.day.ganIdx * 2 + 6) % 10, '午时天干 = (日干×2+6)%10');

console.log('\n=== 9. 晚子时换日 ===');
const late = C.fourPillars({ year: 2024, month: 2, day: 10, hour: 23, minute: 30 });
ok(late.dayShifted === true, '23:30 标记为换日');
const next = C.fourPillars({ year: 2024, month: 2, day: 11, hour: 0, minute: 30 });
ok(late.pillars.day.gz === next.pillars.day.gz, '晚子时日柱与次日相同（' + late.pillars.day.gz + '）', late.pillars.day.gz);

console.log('\n=== 10. 十神 ===');
const dayGan = C.GAN.indexOf('甲');
ok(C.shiShen(dayGan, C.GAN.indexOf('甲')) === '比肩', '甲见甲 = 比肩');
ok(C.shiShen(dayGan, C.GAN.indexOf('乙')) === '劫财', '甲见乙 = 劫财');
ok(C.shiShen(dayGan, C.GAN.indexOf('丙')) === '食神', '甲见丙 = 食神');
ok(C.shiShen(dayGan, C.GAN.indexOf('丁')) === '伤官', '甲见丁 = 伤官');
ok(C.shiShen(dayGan, C.GAN.indexOf('戊')) === '偏财', '甲见戊 = 偏财');
ok(C.shiShen(dayGan, C.GAN.indexOf('己')) === '正财', '甲见己 = 正财');
ok(C.shiShen(dayGan, C.GAN.indexOf('庚')) === '七杀', '甲见庚 = 七杀');
ok(C.shiShen(dayGan, C.GAN.indexOf('辛')) === '正官', '甲见辛 = 正官');
ok(C.shiShen(dayGan, C.GAN.indexOf('壬')) === '偏印', '甲见壬 = 偏印');
ok(C.shiShen(dayGan, C.GAN.indexOf('癸')) === '正印', '甲见癸 = 正印');

console.log('\n=== 11. 五行统计 ===');
ok(a.wxCount['木'] + a.wxCount['火'] + a.wxCount['土'] + a.wxCount['金'] + a.wxCount['水'] === 8, '共 8 个字（四干四支）');
ok(a.dayMaster.gan === a.pillars.day.gan, '日主 = 日柱天干');

console.log('\n' + (fail === 0 ? '全部通过' : '失败 ' + fail + ' 项'));
process.exit(fail === 0 ? 0 : 1);
