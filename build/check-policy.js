#!/usr/bin/env node
/**
 * 政策页一致性自查
 * ============================================================
 * 每次改完 privacy / terms / legal（三页 HTML 或产品端三个面板）跑一次，
 * 一次性回答"内容有没有跑偏"：
 *
 *   1. 文本一致性：web/index.html 的 #lg-privacy/terms/legal 与 landing/*.html 的 <main> 逐字比对
 *   2. 节号连续性：±面板内的 <span class="n">NN</span> 必须从 01 连续到最后一节
 *   3. 措辞红线：不许出现「开发者」「我司」（Seaportcy Studios 是组织主体，详见 HANDOFF 五之四）
 *
 * 用法：node build/check-policy.js
 * 退出码：0 全部通过；1 有问题
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const html = read('web/index.html');

const problems = [];
const lines = [];

/* ---------- 1. 面板文本 vs 落地页 <main> ---------- */
function panel(id) {
  const start = html.indexOf('id="lg-' + id + '"');
  if (start < 0) throw new Error('index.html 里找不到 #lg-' + id);
  const bodyStart = html.indexOf('>', start) + 1;
  let end = html.indexOf('<div class="lg-panel', bodyStart);
  const footer = html.indexOf('<footer>', bodyStart);
  if (end < 0 || (footer >= 0 && footer < end)) end = footer;
  return html.slice(bodyStart, end);
}

function plainText(s) {
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

for (const id of ['privacy', 'terms', 'legal']) {
  const panelText = plainText(panel(id));
  const land = read('landing/' + id + '.html');
  const m = land.indexOf('<main>');
  const e = land.indexOf('</main>');
  const landText = plainText(land.slice(m + 6, e));

  if (panelText === landText) {
    lines.push('  ✓ ' + id.padEnd(8) + panelText.length + ' 字，与 landing/' + id + '.html 逐字一致');
  } else {
    let k = 0;
    while (k < Math.min(panelText.length, landText.length) && panelText[k] === landText[k]) k++;
    problems.push(
      id + ' 文本不一致（面板 ' + panelText.length + ' 字 / 落地页 ' + landText.length + ' 字，第 ' + k + ' 字起分叉）\n' +
      '      面板  : ' + JSON.stringify(panelText.slice(Math.max(0, k - 60), k + 90)) + '\n' +
      '      落地页: ' + JSON.stringify(landText.slice(Math.max(0, k - 60), k + 90))
    );
  }
}

/* ---------- 2. 节号连续性 ---------- */
for (const id of ['privacy', 'terms', 'legal']) {
  const nums = [...panel(id).matchAll(/<span class="n">(\d\d)<\/span>/g)].map(x => Number(x[1]));
  const expected = nums.map((_, i) => i + 1);
  const ok = nums.length > 0 && nums.every((n, i) => n === expected[i]);
  if (ok) {
    lines.push('  ✓ ' + id.padEnd(8) + '节号 01–' + String(nums.length).padStart(2, '0') + ' 连续');
  } else {
    problems.push(id + ' 节号不连续：' + nums.join(' '));
  }
}

/* ---------- 3. 措辞红线 ---------- */
const modal = html.slice(html.indexOf('id="lgModal"'));
for (const bad of ['开发者', '我司']) {
  const n = (modal.match(new RegExp(bad, 'g')) || []).length;
  if (n > 0) problems.push('仍出现「' + bad + '」' + n + ' 处（应改为「开发与运营主体」「本工作室」「我们」）');
}
if (!problems.length) lines.push('  ✓ 措辞         无「开发者」「我司」');

/* ---------- 输出 ---------- */
console.log('政策页自查');
console.log(lines.join('\n'));
if (problems.length) {
  console.log('\n发现 ' + problems.length + ' 个问题：');
  problems.forEach(p => console.log('  ✗ ' + p));
  process.exitCode = 1;
} else {
  console.log('\n全部通过');
}
