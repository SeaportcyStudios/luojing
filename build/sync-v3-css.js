#!/usr/bin/env node
/**
 * 把 web/index.html 里 §16 那一段（政策弹层的落地页样式）同步到 web/v3.css。
 *
 * 背景：真正被加载的 CSS 是 web/index.html 内联的 <style>，
 *       web/v3.css 只是同一份内容的可读副本（便于整体浏览 §16 那段）。
 *       两边同时手改迟早不一致，所以只以 index.html 为准，改完跑这个脚本。
 *
 * 用法：
 *   node build/sync-v3-css.js          写入 web/v3.css
 *   node build/sync-v3-css.js --check  只检查是否一致（不一致退出码 1）
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'web', 'index.html');
const CSS = path.join(ROOT, 'web', 'v3.css');

/* §16 的起始标记。改了标题也没关系，只要这两行还在。 */
const MARK = [
  '/* ============================================================================',
  '   16. 产品端独立页 = 落地页独立页（照搬）'
].join('\n');

const BANNER = [
  '/* ⚠️ 这个文件不参与构建、也没有被 index.html 引用。',
  '   真正生效的 CSS 是 web/index.html 内联的 <style>。',
  '   下面的内容是从 index.html 同步出来的只读副本，改样式请改 index.html，',
  '   然后用 `node build/sync-v3-css.js` 同步回来。 */',
  ''
].join('\n');

const BANNER_RE = /^\/\* ⚠️ 这个文件不参与构建[\s\S]*?\*\/\s*/;

const html = fs.readFileSync(HTML, 'utf8');
const css = fs.readFileSync(CSS, 'utf8');

const hStart = html.indexOf(MARK);
if (hStart < 0) throw new Error('index.html 里找不到 §16 标题');
const hEnd = html.indexOf('</style>', hStart);
if (hEnd < 0) throw new Error('index.html 里找不到 </style>');
const block = html.slice(hStart, hEnd).replace(/\s+$/, '') + '\n';

const cStart = css.indexOf(MARK);
if (cStart < 0) throw new Error('v3.css 里找不到 §16 标题');

const head = css.slice(0, cStart).replace(BANNER_RE, '').replace(/\s+$/, '');
const next = BANNER + '\n' + head + '\n\n' + block;

if (process.argv.includes('--check')) {
  const cur = css.replace(BANNER_RE, '').replace(/\s+$/, '');
  const want = next.replace(BANNER_RE, '').replace(/\s+$/, '');
  if (cur === want) {
    console.log('web/v3.css 与 index.html §16 一致');
  } else {
    console.log('web/v3.css 与 index.html §16 不一致 —— 跑 node build/sync-v3-css.js');
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(CSS, next, 'utf8');
  console.log('已同步 web/v3.css（' + next.length + ' 字节）');
}
