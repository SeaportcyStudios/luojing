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
const LANDINGS = [
  path.join(ROOT, 'landing', 'index.html'),
  path.join(ROOT, 'landing', 'dist', 'luojing-en', 'index.html'),
  path.join(ROOT, 'landing', 'dist', 'luojing-ja', 'index.html')
];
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

  let result = { changed: false, from: '', to: info.version, apkSize: '', hapSize: '' };
  for (const landing of LANDINGS) {
    if (!fs.existsSync(landing)) continue;
    let html = fs.readFileSync(landing, 'utf8');
    const blockRe = /var BUILD = \{\s*version: '([^']+)',\s*apkSize: '([^']+)',\s*hapSize: '([^']+)'\s*\};/;
    const m = html.match(blockRe);
    if (!m) continue;
    const next = {
      version: info.version,
      apkSize: apk ? mib(apk) : m[2],
      hapSize: hap ? mib(hap) : m[3]
    };
    const replacement =
      "var BUILD = {\n    version: '" + next.version + "',\n    apkSize: '" + next.apkSize + "',\n    hapSize: '" + next.hapSize + "'\n  };";
    let out = html.replace(blockRe, replacement);
    /* 静态首屏版本号也同步，避免脚本执行前短暂显示旧版本 */
    out = out.replace(/(data-ver>)(v?\d+\.\d+\.\d+)(<\/)/g, '$1' + next.version + '$3');
    /* 下载文件名跟随版本 */
    const versionTag = next.version.replace(/^v/, '');
    out = out.replace(/luojing-[vV]\d+\.\d+\.\d+\.apk/g, 'luojing-V' + versionTag + '.apk');
    out = out.replace(/luojing-[vV]\d+\.\d+\.\d+\.hap/g, 'luojing-V' + versionTag + '.hap');
    if (out !== html) {
      fs.writeFileSync(landing, out, 'utf8');
      result.changed = true;
    }
    if (!result.from) result.from = m[1];
    result.apkSize = next.apkSize;
    result.hapSize = next.hapSize;
  }
  return result;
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
