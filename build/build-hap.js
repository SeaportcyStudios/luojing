#!/usr/bin/env node
/**
 * 罗经 · HAP 构建（绕过 hvigor 的中文路径限制）
 * ============================================================
 * hvigor 要求项目路径只含 字母/数字/-/_/./英文括号/空格/@，
 * 而本仓库路径含「道学助手」「谛听-全量版」→ 直接在原地跑必然失败。
 *
 * 这个脚本做四件事：
 *   1. 把 harmony/ 复制到系统临时目录下的 ASCII 路径（默认 luojing-hap-build）
 *   2. 调 DevEco 自带的 node + hvigorw 构建 assembleHap
 *   3. 用华为官方 hap-sign-tool 做 **release 签名**（材料复用 D:\luojing-harmony\signing）
 *   4. 把签名 HAP 拷回 dist/罗经.hap
 *
 * 用法：
 *   node build/build-hap.js                # release 打包 + 签名（默认）
 *   node build/build-hap.js --unsigned     # 只打包，不签名
 *   node build/build-hap.js --keep         # 保留临时目录（排查用）
 *
 * 签名材料（不进仓库）：
 *   D:\luojing-harmony\signing\  luojing-release.p12 / .cer / *Release.p7b / SIGNING-PASSWORD.txt
 *   可用 SIGNING_DIR 环境变量覆盖。
 *
 * 为什么不用 hvigor 的 SignHap：
 *   它要求密码是 DevEco 加密后的密文，命令行传明文会静默失败（只报 Failed SignHap）。
 *
 * 环境：
 *   DEVECO_SDK_HOME  默认 E:\CSC\DevEco Studio\sdk
 *   DEVECO_HOME      默认 E:\CSC\DevEco Studio
 * ============================================================
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'harmony');
const DIST = path.join(ROOT, 'dist');
const DEVECO_HOME = process.env.DEVECO_HOME || 'E:\\CSC\\DevEco Studio';
const SDK_HOME = process.env.DEVECO_SDK_HOME || path.join(DEVECO_HOME, 'sdk');
const HVIGOR = path.join(DEVECO_HOME, 'tools', 'hvigor', 'bin', 'hvigorw.bat');
const NODE_DIR = path.join(DEVECO_HOME, 'tools', 'node');
const WORK = path.join(os.tmpdir(), 'luojing-hap-build');

const BUILD_MODE = 'release';
const UNSIGNED_ONLY = process.argv.includes('--unsigned');
const KEEP = process.argv.includes('--keep');
const SIGNING_DIR = process.env.SIGNING_DIR || 'D:\\luojing-harmony\\signing';
const JAVA = path.join(DEVECO_HOME, 'jbr', 'bin', 'java.exe');
const SIGN_TOOL = path.join(SDK_HOME, 'default', 'openharmony', 'toolchains', 'lib', 'hap-sign-tool.jar');

function log(s) { console.log(s); }

if (!fs.existsSync(HVIGOR)) {
  console.error('找不到 hvigorw：' + HVIGOR);
  console.error('可以用 DEVECO_HOME 指定 DevEco Studio 安装目录。');
  process.exit(1);
}

/* 1. 复制到 ASCII 路径 */
log('→ 同步 harmony/ 到临时 ASCII 目录：' + WORK);
fs.rmSync(WORK, { recursive: true, force: true });
fs.cpSync(SRC, WORK, { recursive: true });
/* 构建产物不要带过去，避免缓存干扰 */
fs.rmSync(path.join(WORK, 'entry', 'build'), { recursive: true, force: true });
fs.rmSync(path.join(WORK, '.hvigor'), { recursive: true, force: true });

/* 2. 构建 */
log('→ hvigor assembleHap (' + BUILD_MODE + ')');
const env = Object.assign({}, process.env, {
  DEVECO_SDK_HOME: SDK_HOME,
  PATH: NODE_DIR + path.delimiter + process.env.PATH
});
try {
  /* Windows 上 .bat 必须经 shell 启动。execFileSync 会自动给含空格的参数加引号并转义，
     反而把 "E:\...\hvigorw.bat" 变成 \"E:\...  → 用 execSync 直接交给 cmd，原样执行。 */
  const cmdline = '"' + HVIGOR + '" --mode module -p product=default -p buildMode=' + BUILD_MODE + ' assembleHap --no-daemon';
  execSync(cmdline, {
    cwd: WORK,
    env: env,
    stdio: 'inherit'
  });
} catch (e) {
  console.error('构建失败。临时目录保留在：' + WORK);
  process.exit(1);
}

/* 3. 收集产物 */
const outDir = path.join(WORK, 'entry', 'build', 'default', 'outputs', 'default');
fs.mkdirSync(DIST, { recursive: true });
let got = 0;
if (fs.existsSync(outDir)) {
  for (const f of fs.readdirSync(outDir)) {
    if (!f.endsWith('.hap')) continue;
    const src = path.join(outDir, f);
    const dst = path.join(DIST, '罗经-' + f.replace('entry-default-', '').replace('.hap', '') + '-' + BUILD_MODE + '.hap');
    fs.copyFileSync(src, dst);
    log('→ 产物：' + dst + '  (' + (fs.statSync(dst).size / 1024 / 1024).toFixed(2) + ' MB)');
    got++;
  }
}
if (!got) {
  console.error('没有找到 .hap 产物，检查构建输出。');
  process.exit(1);
}

/* 4. release 签名（hap-sign-tool） */
function findOne(dir, re) {
  if (!fs.existsSync(dir)) return null;
  const f = fs.readdirSync(dir).find(function (x) { return re.test(x); });
  return f ? path.join(dir, f) : null;
}

if (UNSIGNED_ONLY) {
  log('');
  log('（--unsigned）只出未签名包，未做签名。');
} else {
  const pwdFile = path.join(SIGNING_DIR, 'SIGNING-PASSWORD.txt');
  const p12 = findOne(SIGNING_DIR, /\.p12$/i);
  const p7b = findOne(SIGNING_DIR, /\.p7b$/i);
  const cer = findOne(SIGNING_DIR, /-release\.cer$/i) || findOne(SIGNING_DIR, /\.cer$/i);

  if (!fs.existsSync(SIGN_TOOL) || !fs.existsSync(JAVA)) {
    log('');
    log('⚠ 找不到 hap-sign-tool 或 java，跳过签名。');
  } else if (!fs.existsSync(pwdFile) || !p12 || !p7b || !cer) {
    log('');
    log('⚠ 签名材料不全（目录：' + SIGNING_DIR + '），跳过签名。');
    log('   需要：.p12 / .p7b / -release.cer / SIGNING-PASSWORD.txt');
  } else {
    const pwd = fs.readFileSync(pwdFile, 'utf8').trim();
    const unsignedName = fs.readdirSync(outDir).find(function (f) { return f.endsWith('-unsigned.hap'); });
    const inFile = path.join(outDir, unsignedName);
    const outFile = path.join(DIST, '罗经.hap');
    log('');
    log('→ release 签名（hap-sign-tool）：' + unsignedName);
    try {
      execSync(
        '"' + JAVA + '" -jar "' + SIGN_TOOL + '" sign-app' +
        ' -keyAlias "luojing" -signAlg "SHA256withECDSA" -mode "localSign"' +
        ' -appCertFile "' + cer + '" -profileFile "' + p7b + '"' +
        ' -inFile "' + inFile + '" -keystoreFile "' + p12 + '"' +
        ' -outFile "' + outFile + '"' +
        ' -keyPwd "' + pwd + '" -keystorePwd "' + pwd + '"',
        { stdio: 'pipe', encoding: 'utf8' }
      );
      if (!fs.existsSync(outFile)) throw new Error('未生成签名文件');
      log('→ 签名产物：' + outFile + '  (' + (fs.statSync(outFile).size / 1024 / 1024).toFixed(2) + ' MB)');
    } catch (e) {
      const msg = String((e.stdout || '') + (e.stderr || '') + (e.message || ''));
      console.error('签名失败：' + msg.split('\n').filter(Boolean).slice(-4).join(' | '));
      process.exitCode = 1;
    }
  }
}

if (!KEEP) fs.rmSync(WORK, { recursive: true, force: true });
else log('（--keep）临时目录保留：' + WORK);
