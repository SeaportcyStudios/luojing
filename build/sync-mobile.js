#!/usr/bin/env node
/**
 * 罗经 · 移动端打包同步
 * ============================================================
 * 1.（按需）重新构建单文件 dist/罗经.html —— 源文件没变就跳过，避免版本号白跳
 * 2. 复制到 android/app/src/main/assets/index.html
 * 3. 复制到 harmony/entry/src/main/resources/rawfile/index.html
 *
 * 之前只有安卓这一路，鸿蒙那份是手放的，结果停在 v1.25.52（11-25）没人管；
 * 现在两边一起喂，谁也不会悄悄落后。
 *
 * 用法：node build/sync-mobile.js [--force]
 *   --force  不管源文件时间戳，强制重建
 * ============================================================
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'dist', '罗经.html');
const WEB_INDEX = path.join(ROOT, 'web', 'index.html');

const TARGETS = [
  path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'index.html'),
  path.join(ROOT, 'harmony', 'entry', 'src', 'main', 'resources', 'rawfile', 'index.html')
];

const FORCE = process.argv.includes('--force');

/* ---------- 源文件是否比产物新 ---------- */
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|css|html)$/.test(e.name)) out.push(p);
  }
  return out;
}

const SOURCES = [
  WEB_INDEX,
  ...walk(path.join(ROOT, 'core')),
  ...walk(path.join(ROOT, 'modules'))
];

let newest = 0;
let newestFile = '';
for (const s of SOURCES) {
  const m = fs.statSync(s).mtimeMs;
  if (m > newest) { newest = m; newestFile = s; }
}

const builtMs = fs.existsSync(SRC) ? fs.statSync(SRC).mtimeMs : 0;

if (FORCE || !builtMs || newest > builtMs) {
  console.log('源文件比产物新（' + path.relative(ROOT, newestFile) + '），开始构建');
  execFileSync(process.execPath,
    [path.join(__dirname, 'build.js')].concat((process.argv.includes('--minor') || process.argv.includes('--feature')) ? ['--minor'] : []),
    { stdio: 'inherit' });
} else {
  console.log('产物已是最新，跳过构建（要强制重建加 --force）');
}

if (!fs.existsSync(SRC)) {
  console.error('构建产物不存在：' + SRC);
  process.exit(1);
}

/* ---------- 同步 ---------- */
const kb = n => (n / 1024).toFixed(1) + ' KB';
const size = fs.statSync(SRC).size;

for (const dest of TARGETS) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(SRC, dest);
  console.log('已同步 → ' + path.relative(ROOT, dest) + '  ' + kb(size));
}

/* ---------- 原生版本号（之前是漏的，靠人记，必然对不上） ----------
   安卓：gradle 从 gradle.properties 读 luojingVersionCode / luojingVersionName
   鸿蒙：AppScope/app.json5 直接写死 versionCode / versionName
   两边都从 .build-info.json 来，和单文件同源。 */
const info = JSON.parse(fs.readFileSync(path.join(ROOT, '.build-info.json'), 'utf8'));

const GRADLE_PROPS = path.join(ROOT, 'android', 'gradle.properties');
let props = fs.existsSync(GRADLE_PROPS) ? fs.readFileSync(GRADLE_PROPS, 'utf8') : '';
const setProp = (t, k, v) => {
  const re = new RegExp('^' + k + '=.*$', 'm');
  return re.test(t) ? t.replace(re, k + '=' + v) : (t.replace(/\s*$/, '') + '\n' + k + '=' + v + '\n');
};
props = setProp(props, 'luojingVersionCode', info.versionCode);
props = setProp(props, 'luojingVersionName', info.versionName);
fs.writeFileSync(GRADLE_PROPS, props, 'utf8');
console.log('已同步 → android/gradle.properties  ' + info.versionName + ' / code ' + info.versionCode);

const APP_JSON = path.join(ROOT, 'harmony', 'AppScope', 'app.json5');
if (fs.existsSync(APP_JSON)) {
  let j = fs.readFileSync(APP_JSON, 'utf8');
  j = j.replace(/"versionCode"\s*:\s*\d+/, '"versionCode": ' + info.versionCode);
  j = j.replace(/"versionName"\s*:\s*"[^"]*"/, '"versionName": "' + info.versionName + '"');
  fs.writeFileSync(APP_JSON, j, 'utf8');
  console.log('已同步 → harmony/AppScope/app.json5  ' + info.versionName + ' / code ' + info.versionCode);
}

console.log('\n下一步：安卓用 Android Studio 打开 android/ 构建 APK；鸿蒙用 DevEco 打开 harmony/ 构建 HAP。');
