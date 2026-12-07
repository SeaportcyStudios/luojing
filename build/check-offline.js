#!/usr/bin/env node
/**
 * 罗经 · 离线自检
 * ============================================================
 * 哥定的原则（2026-11-29）：断网时所有功能与样式都要能用。
 * 这个脚本把原则变成硬检查，打包前跑一遍，谁加了网络依赖就红。
 *
 * 检查三类：
 *  1. 单文件产物与产品源：不许出现任何"会发起请求"的写法
 *     （script/link/img 的 http 源、CSS url(http、fetch、XHR、WebSocket、动态 import）
 *  2. 落地页：同样规则，唯一例外是首页的 GitHub releases API（离线有静态兜底，已声明）
 *  3. 原生壳：安卓不许有 INTERNET 权限、鸿蒙不许有 ohos.permission.INTERNET
 *     —— 这是最硬的保证：系统层面就发不出去请求。
 *
 * 用法：node build/check-offline.js
 * 退出码：0 全过；1 有违规
 * ============================================================
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

/* 会真的去网络上取东西的写法。注意：<a href="http..."> 不算 —— 那是用户点击才走。 */
const FORBIDDEN = [
  { name: '<script src="http', re: /<script[^>]+src\s*=\s*["']https?:/i },
  { name: '<link href="http', re: /<link[^>]+href\s*=\s*["']https?:/i },
  { name: '<img src="http', re: /<img[^>]+src\s*=\s*["']https?:/i },
  { name: '@import url(http', re: /@import\s+url\(\s*["']?https?:/i },
  { name: 'CSS url(http', re: /url\(\s*["']?https?:\/\//i },
  { name: 'fetch(http', re: /\bfetch\s*\(\s*["'`]https?:/i },
  { name: 'XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  { name: 'WebSocket', re: /\bnew\s+WebSocket\b/ },
  { name: 'EventSource', re: /\bnew\s+EventSource\b/ },
  { name: 'sendBeacon', re: /\bsendBeacon\s*\(/ },
  { name: '动态 import(http', re: /\bimport\s*\(\s*["'`]https?:/i },
  { name: 'module import(http', re: /\bfrom\s+["']https?:\/\//i }
];

const TARGETS = [
  { file: 'dist/罗经.html', label: '产品端单文件', allow: [] },
  { file: 'web/index.html', label: '产品端源', allow: [] },
  { file: 'landing/index.html', label: '落地页首页', allow: [/api\.github\.com/] },
  { file: 'landing/privacy.html', label: '落地页·隐私政策', allow: [] },
  { file: 'landing/terms.html', label: '落地页·用户协议', allow: [] },
  { file: 'landing/legal.html', label: '落地页·法律声明', allow: [] }
];

let fail = 0;
console.log('离线自检\n');

for (const t of TARGETS) {
  const p = path.join(ROOT, t.file);
  if (!fs.existsSync(p)) {
    console.log('  ✗ ' + t.file + ' 不存在');
    fail++;
    continue;
  }
  const src = fs.readFileSync(p, 'utf8');
  const hits = [];
  for (const rule of FORBIDDEN) {
    const re = new RegExp(rule.re.source, 'gi');
    let m;
    while ((m = re.exec(src)) !== null) {
      const line = src.slice(0, m.index).split('\n').length;
      const ctx = src.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ');
      if (t.allow.some(a => a.test(ctx))) continue;   // 已声明的例外
      /* canonical / hreflang 只是 SEO 元数据，不会在运行时发请求 */
      if (rule.name === '<link href="http' && /rel=["'](canonical|alternate)["']|hreflang=/i.test(ctx)) continue;
      hits.push({ rule: rule.name, line, ctx });
    }
  }
  if (hits.length) {
    fail++;
    console.log('  ✗ ' + t.label + '  (' + t.file + ')  违规 ' + hits.length + ' 处');
    for (const h of hits.slice(0, 5)) {
      console.log('      L' + h.line + '  [' + h.rule + ']  …' + h.ctx + '…');
    }
  } else {
    const note = t.allow.length ? '（已声明例外：GitHub releases API，离线有兜底）' : '';
    console.log('  ✓ ' + t.label + note);
  }
}

/* ---------- 原生壳：联网权限（允许，但要清楚代价） ----------
   2026-11-29 哥定调：不追求"物理断网"，**离线优先**才是硬要求 ——
   断网时 8 个模块、政策页、全部样式必须正常；联网只用于"增强"
   （更新检查走商店 + GitHub Releases，关于页会拉 GitHub 信息）。
   所以这里不判失败，只提示：加了 INTERNET 就要保证核心不依赖网络。 */
const native = [
  { file: 'android/app/src/main/AndroidManifest.xml', net: /android\.permission\.INTERNET/, label: '安卓清单' },
  { file: 'harmony/entry/src/main/module.json5', net: /ohos\.permission\.INTERNET/, label: '鸿蒙配置' }
];
for (const n of native) {
  const p = path.join(ROOT, n.file);
  if (!fs.existsSync(p)) { console.log('  · ' + n.label + ' 未找到，跳过'); continue; }
  const src = fs.readFileSync(p, 'utf8');
  if (n.net.test(src)) {
    console.log('  ℹ ' + n.label + ' 声明了联网权限（允许：用于更新/关于页）');
    console.log('      前提：断网时核心功能与样式照常 —— 联网调用必须 try/catch + 超时 + 静态兜底，不许阻塞首屏');
  } else {
    console.log('  ✓ ' + n.label + ' 没有联网权限（当前版本完全离线）');
  }
}

console.log('\n' + (fail ? '有 ' + fail + ' 项未过，打包前必须处理。' : '全部通过：产物不依赖网络。'));
process.exit(fail ? 1 : 0);
