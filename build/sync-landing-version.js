#!/usr/bin/env node
/**
 * 把「版本号单一数据源」同步到落地页
 * ============================================================
 * landing/index.html 里有一块 BUILD 常量，驱动页面上的版本号与安装包体积。
 * 它不会自动跟着构建走 —— 以前是手改，结果停在 v1.25.77 而 App 已经到 1.25.19x。
 *
 * 现在从 .build-info.json 取版本，从 dist/ 里现成的 apk / hap 取体积（有才算，没有就保留原值）。
 * 构建时由 build.js 自动调用；也可单独跑。
 *
 * 用法：node build/sync-landing-version.js [--check]
 * ============================================================
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LANDING = path.join(ROOT, 'landing', 'index.html');
const INFO = path.join(ROOT, '.build-info.json');

const mib = n => (n / 1024 / 1024).toFixed(2) + ' MB';

/** 同步落地页版本；返回 { changed, from, to, apkSize, hapSize } */
function syncLandingVersion() {
  const info = JSON.parse(fs.readFileSync(INFO, 'utf8'));
  let apk = null;
  let hap = null;
  const distDir = path.join(ROOT, 'dist');
  if (fs.existsSync(distDir)) {
    for (const f of fs.readdirSync(distDir)) {
      if (f.endsWith('.apk')) apk = fs.statSync(path.join(distDir, f)).size;
      if (f.endsWith('.hap')) hap = fs.statSync(path.join(distDir, f)).size;
    }
  }

  let html = fs.readFileSync(LANDING, 'utf8');
  const blockRe = /var BUILD = \{\s*version: '([^']+)',\s*apkSize: '([^']+)',\s*hapSize: '([^']+)'\s*\};/;
  const m = html.match(blockRe);
  if (!m) throw new Error('landing/index.html 里找不到 BUILD 常量');

  const next = {
    version: info.version,
    apkSize: apk ? mib(apk) : m[2],
    hapSize: hap ? mib(hap) : m[3]
  };

  const replacement =
    "var BUILD = {\n    version: '" + next.version + "',\n    apkSize: '" + next.apkSize + "',\n    hapSize: '" + next.hapSize + "'\n  };";

  const changed = m[0] !== replacement;
  if (changed) fs.writeFileSync(LANDING, html.replace(blockRe, replacement), 'utf8');

  return { changed, from: m[1], to: next.version, apkSize: next.apkSize, hapSize: next.hapSize };
}

module.exports = { syncLandingVersion };

/* 直接运行时要打印结果 */
if (require.main === module) {
  const r = syncLandingVersion();
  if (process.argv.includes('--check')) {
    console.log(r.changed
      ? '落地页版本落后：页面 ' + r.from + ' → 应为 ' + r.to + '（跑 node build/sync-landing-version.js）'
      : '落地页版本一致：' + r.to);
    if (r.changed) process.exitCode = 1;
  } else {
    console.log(r.changed
      ? '落地页版本 ' + r.from + ' → ' + r.to + '（apk ' + r.apkSize + ' / hap ' + r.hapSize + '）'
      : '落地页版本已是最新：' + r.to);
  }
}
