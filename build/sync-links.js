#!/usr/bin/env node
/**
 * 罗经 · 发布链接生效
 * ============================================================
 * 做两件事：
 *  1. 把 `build/release-links.json` 里填了 URL 的应用商店，从占位块
 *     （`.store.soon`：「审核中 / 准备中 / 待提交」）换成真链接（`.store.live`）。
 *  2. 校验 GitHub 仓库 slug 在落地页各处的写法是否一致 ——
 *     改仓库名时只要改 json 的 repo，这里会把三份独立页 + 首页的 URL 一起换掉。
 *
 * GitHub 那几处（直接下载 / 全部版本 / 源码 / Issues）不需要改码：
 * 仓库建好、发布 Release 之后 URL 自动转 200。
 *
 * 用法：
 *   node build/sync-links.js            # 应用配置
 *   node build/sync-links.js --check    # 只报告：还有几个商店是占位、slug 是否一致
 * ============================================================
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'release-links.json'), 'utf8'));
const CHECK = process.argv.includes('--check');

/* 文档顺序 = 出现顺序：安卓 4 个（华为/酷安/小米/OPPO·vivo）+ 鸿蒙 1 个（华为） */
const ORDER = ['hw-android', 'coolapk', 'xiaomi', 'oppo-vivo', 'hw-harmony'];
const LABEL = {
  'hw-android': '华为应用市场',
  'coolapk': '酷安',
  'xiaomi': '小米应用商店',
  'oppo-vivo': 'OPPO / vivo',
  'hw-harmony': '华为应用市场'
};

const LANDING = path.join(ROOT, 'landing');
const INDEX = path.join(LANDING, 'index.html');
const POLICY = ['privacy.html', 'terms.html', 'legal.html'].map(f => path.join(LANDING, f));

let changed = 0;
let html = fs.readFileSync(INDEX, 'utf8');

/* ---------- 1. 商店占位 → 真链接 ---------- */
let idx = 0;
html = html.replace(/<div class="store soon"><b>([^<]+)<\/b><span>[^<]*<\/span><\/div>/g, (m, name) => {
  const key = ORDER[idx++];
  const url = key && CFG.stores[key];
  if (!url) return m;
  changed++;
  return `<a class="store live" href="${url}" target="_blank" rel="noopener noreferrer">` +
         `<b>${name}</b><span>前往下载</span></a>`;
});

/* ---------- 2. 仓库 slug 一致性 ---------- */
const slug = (CFG.repo || '').trim();
const files = [INDEX, ...POLICY];
const slugReport = [];
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  const found = [...new Set([...t.matchAll(/github\.com\/([\w.-]+\/[\w.-]+)/g)].map(x => x[1]))];
  slugReport.push({ file: path.basename(f), found });
  if (!CHECK && slug) {
    for (const s of found) {
      if (s !== slug) {
        const next = t.split('github.com/' + s).join('github.com/' + slug);
        fs.writeFileSync(f, next, 'utf8');
        changed++;
      }
    }
  }
}

/* ---------- 报告 ---------- */
const remaining = [...html.matchAll(/<div class="store soon"><b>([^<]+)<\/b>/g)].map(m => m[1]);
console.log('仓库：' + (slug || '（未填）'));
for (const r of slugReport) {
  const bad = r.found.filter(s => s !== slug);
  console.log('  ' + r.file + '  → ' + (r.found.join(', ') || '无') + (bad.length ? '   ⚠️ 与配置不一致' : '   ✓'));
}
console.log('应用商店：' + (ORDER.length - remaining.length) + '/' + ORDER.length + ' 已接上' +
  (remaining.length ? '；仍占位：' + remaining.join('、') : ''));
if (CHECK) {
  console.log('\n（--check，仅报告，未写入）');
} else if (changed) {
  fs.writeFileSync(INDEX, html, 'utf8');
  console.log('\n已更新 ' + changed + ' 处 → landing/index.html 等');
} else {
  console.log('\n没有需要改的地方（商店 URL 都是空的，或都已接上）');
}
console.log('提示：GitHub 相关链接（直接下载 / 全部版本 / 源码 / Issues）不需要改码，' +
  '仓库建好并发布 Release 后自动生效。');
