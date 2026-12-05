#!/usr/bin/env node
/**
 * 罗经 · 单文件构建
 * ============================================================
 * 把 web/index.html 里所有外链 <script src> 内联，
 * 产出一个可双击、可发送、完全离线的 HTML。
 *
 * 版本号自动注入：
 *   v1.0.0+261125.3   （主版本 + 日期 + 当日第几次构建）
 * 同时写入 .build-info.json，供 APK 构建读取 versionCode。
 *
 * 用法：node build/build.js
 * 输出：dist/罗经.html
 * ============================================================
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WEB = path.join(ROOT, 'web');
const OUT_DIR = path.join(ROOT, 'dist');
const INFO_FILE = path.join(ROOT, '.build-info.json');

/* ---------------- 版本号 ---------------- */
/* 纯递增的构建序号，不带日期。
   起始值按开发阶段的实际迭代量盘点得出（见下方清单），之后每次构建 +1。

   盘点依据：
     8 个功能模块（含计算引擎与界面）        ≈ 24 次迭代
     8 个内容库（680 条场景化内容）          ≈ 16 次迭代
     112 条术语库 + 点触系统                 ≈ 4 次迭代
     4 个自绘控件（日期/时间/下拉/性别）      ≈ 10 次迭代
     视觉分层与玻璃质感                       ≈ 6 次迭代
     动效系统（切换/滑块/展开/导航）          ≈ 8 次迭代
     传感器（持续读向 + 3 处单次检测）        ≈ 5 次迭代
     三端布局适配                             ≈ 8 次迭代
     交互缺陷修复（点击区/焦点环/滚轮/轴对齐）≈ 12 次迭代
     构建与版本体系                           ≈ 3 次迭代
                                          ─────────
                                          合计约 96 次

   故起始构建号取 96，v1.0.97 起继续累积。 */
/* 语义化版本：
     主.次  = 功能版本（手动维护，每次加模块/加控件/架构级改动时 +1 次版本）
     修订   = 构建号（自动递增，每次构建 +1）

   功能版本里程碑：
     1.0.0  项目骨架 + 空间模块
     1.1.0  3D 盘面 + 视觉系统
     1.2.0  命宅            1.3.0  合婚
     1.4.0  八字            1.5.0  玄空
     1.6.0  黄历            1.7.0  六爻
     1.8.0  梅花            1.9.0  解读栏 + 术语点触
     1.10.0 六爻内容库      1.11.0 八字内容库
     1.12.0 空间内容库      1.13.0 玄空内容库
     1.14.0 黄历内容库      1.15.0 梅花内容库
     1.16.0 命宅内容库      1.17.0 合婚内容库
     1.18.0 日期选择器      1.19.0 时间选择器
     1.20.0 下拉选择器      1.21.0 性别分段控件
     1.22.0 视觉分层        1.23.0 动效系统
     1.24.0 传感器          1.25.0 三端适配完成 ← 当前
*/
const BASE_MINOR_DEFAULT = 25;

/* 版本规则（2026-12-04 更新，方案 A）：
     展示版本 = <major>.<minor>.<patch>，patch 0–999
     - patch 每次构建自动 +1；到 1000 自动进位：minor+1、patch=0（1.27.999 → 1.28.0）
     - minor 到 1000 时 major+1、minor=0（极远期兜底）
     - 功能完成（显示 +0.1）= node build/build.js --feature（或 --minor）：minor+1、patch=0
     - versionCode 独立单调递增：max(上次+1, major*1000000 + minor*10000 + patch)
       Google Play / 鸿蒙只要求它单调，不随 patch 重置而回退 */
/* 功能版本：完成一个功能（显示 +0.1）用 --feature（--minor 兼容别名），minor+1、patch 归零 */
const BUMP_MINOR = process.argv.includes('--minor') || process.argv.includes('--feature');
/* 起始修订号：v1.25.0（三端适配完成）之后已完成的修复批次。
   清单：
     1  表单控件高度统一 44px         2  性别分段控件触控目标
     3  装饰伪元素不再吃点击           4  焦点环消除
     5  滑块胶囊底（圆角+过渡）        6  滑块背景超出轨道宽度
     7  chips 光晕被裁                 8  滚轮末项不居中（padding）
     9  滚轮一次一格                   10 日期选择器默认滚轮
     11 启动动画时长与移除同步          12 页脚版本号
     13 版本号自动化                   14 APK versionCode 接入
     15 出行/远行拆分                  16 选项文案调整
     17 解读收尾文案                   18 页脚警示语
     19 details 圆角                   20 窄屏 grid 溢出
     21 背景回退 + 山脊拔高            22 浏览器兼容性排查
*/
const START_BUILD = 22;

function nextBuildInfo() {
  const now = new Date();

  let info = null;
  try {
    info = JSON.parse(fs.readFileSync(INFO_FILE, 'utf8'));
  } catch (e) { /* 首次构建 */ }

  const prevBuild = info && typeof info.build === 'number' ? info.build : START_BUILD - 1;
  const build = prevBuild + 1;

  /* 旧版信息迁移：没有 major/minor/patch 时，用展示串 1.<minor>.<build> 回填 */
  const prevMajor = info && typeof info.major === 'number' ? info.major : 1;
  const prevMinor = info && typeof info.minor === 'number' ? info.minor : BASE_MINOR_DEFAULT;
  const prevPatch = info && typeof info.patch === 'number'
    ? info.patch
    : (info && typeof info.build === 'number' ? info.build : START_BUILD);

  let major = prevMajor;
  let minor = prevMinor;
  let patch;

  if (BUMP_MINOR) {
    minor = prevMinor + 1;
    patch = 0;
  } else {
    patch = prevPatch + 1;
    /* patch 满 1000 进位：1.27.999 → 1.28.0 */
    if (patch > 999) { minor += 1; patch = 0; }
  }
  /* 极远期兜底：minor 满 1000 进 major */
  if (minor > 999) { major += 1; minor = 0; }

  /* versionCode 与展示版本解耦，只保证单调递增：
     既不会被 patch 重置拉回去，也远大于历史上用过的 100+build */
  const codeBase = major * 1000000 + minor * 10000 + patch;
  const prevCode = info && typeof info.versionCode === 'number' ? info.versionCode : 0;
  const versionCode = Math.max(prevCode + 1, codeBase);

  const versionName = `${major}.${minor}.${patch}`;
  const next = {
    build,
    major,
    minor,
    patch,
    version: `v${versionName}`,
    versionName,
    versionCode,
    builtAt: now.toISOString()
  };

  fs.writeFileSync(INFO_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

const BUILD = nextBuildInfo();

/* ---------------- 内联脚本 ---------------- */
let html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');

// 注入版本号
html = html.replace(/__VERSION__/g, BUILD.version);
html = html.replace(/__VERSION_CODE__/g, String(BUILD.versionCode));
html = html.replace(/__BUILD_TIME__/g, BUILD.builtAt);

const inlined = [];
const missing = [];

html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, src) => {
  const abs = path.resolve(WEB, src);
  if (!fs.existsSync(abs)) {
    missing.push(src);
    return m;
  }
  let code = fs.readFileSync(abs, 'utf8');
  // 防止 JS 里的 </script> 提前闭合标签
  code = code.replace(/<\/script>/gi, '<\\/script>');
  inlined.push({ src, bytes: Buffer.byteLength(code, 'utf8') });
  return '<script>\n/* ' + src + ' */\n' + code + '\n</script>';
});

// 去掉只对 file:// 目录结构有意义的注释提示
html = html.replace(/<!-- =+\s*主应用\s*=+ -->/, '<!-- 主应用 -->');

if (missing.length) {
  console.error('缺少脚本文件：\n  ' + missing.join('\n  '));
  process.exit(1);
}

/* 构建指纹：内容摘要，用于侵权取证时比对来源 */
const crypto = require('crypto');
const buildId = crypto.createHash('sha256').update(html).digest('hex').slice(0, 16);
html = html.replace(/__BUILD_ID__/g, buildId);
html = html.replace('<head>', '<head>\n<!-- SPC-RIGHTS | © 2026 Seaportcy Studios | build ' + buildId + ' | GNU AGPL-3.0-or-later | Retain copyright, attribution and license notices; modified versions must be marked and AGPL-licensed. | Source & commercial licensing: https://seaportcy.com/studios -->');

fs.mkdirSync(OUT_DIR, { recursive: true });
const outFile = path.join(OUT_DIR, '罗经.html');
fs.writeFileSync(outFile, html, 'utf8');

const total = Buffer.byteLength(html, 'utf8');
const kb = n => (n / 1024).toFixed(1) + ' KB';

console.log('版本：' + BUILD.version + '　（versionCode ' + BUILD.versionCode + '）');
console.log('');
console.log('已内联 ' + inlined.length + ' 个脚本：');
inlined.forEach(s => console.log('  ' + s.src.padEnd(42) + kb(s.bytes).padStart(10)));
console.log('');
console.log('输出：' + outFile);
console.log('大小：' + kb(total));
console.log('');
console.log('剩余的 <script src> 引用：' +
  (html.match(/<script\s+src=/g) || []).length);

/* ---------- 自动同步落地页版本（避免某处被遗漏） ---------- */
try {
  const { syncLandingVersion } = require('./sync-landing-version');
  const r = syncLandingVersion();
  console.log(r.changed
    ? '已同步 → landing/index.html  ' + r.from + ' → ' + r.to
    : '落地页版本已同步：' + r.to);
} catch (e) {
  console.error('落地页版本同步失败：' + e.message);
  process.exitCode = 1;
}
