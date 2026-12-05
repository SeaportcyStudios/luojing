/**
 * 三端一致性检查：dist/罗经.html 与 APK / HAP 内嵌的 index.html 必须同一份。
 * 用法：node build/check-bundles.js
 * 内置最小 ZIP 读取（中央目录 + inflateRaw），不依赖系统 tar/PowerShell。
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();

function readZipEntry(file, wanted) {
  const buf = fs.readFileSync(file);
  const eocdOffset = (() => {
    for (let i = buf.length - 22; i >= 0; i--) {
      if (buf.readUInt32LE(i) === 0x06054b50) return i;
    }
    return -1;
  })();
  if (eocdOffset < 0) throw new Error('不是有效 ZIP');
  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);
  for (let i = 0; i < cdCount; i++) {
    if (buf.readUInt32LE(cdOffset) !== 0x02014b50) throw new Error('中央目录损坏');
    const method = buf.readUInt16LE(cdOffset + 10);
    const compSize = buf.readUInt32LE(cdOffset + 20);
    const nameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localOffset = buf.readUInt32LE(cdOffset + 42);
    const name = buf.slice(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');
    if (name === wanted) {
      const lNameLen = buf.readUInt16LE(localOffset + 26);
      const lExtraLen = buf.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const data = buf.slice(dataStart, dataStart + compSize);
      if (method === 0) return data;
      if (method === 8) return zlib.inflateRawSync(data);
      throw new Error('不支持的压缩方式 ' + method);
    }
    cdOffset += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

const distHtml = path.join(root, 'dist', '罗经.html');
if (!fs.existsSync(distHtml)) { console.error('缺少 dist/罗经.html'); process.exit(1); }
const want = sha(fs.readFileSync(distHtml));
let ok = true;
function check(label, zip, rel) {
  let data;
  try { data = readZipEntry(path.join(root, 'dist', zip), rel); }
  catch (e) { console.log(label + ': 解包失败 ' + e.message); ok = false; return; }
  if (!data) { console.log(label + ': 缺少 ' + rel); ok = false; return; }
  const got = sha(data);
  const same = got === want;
  console.log(label.padEnd(4) + ' : ' + got + (same ? '  ✓' : '  ✗'));
  if (!same) ok = false;
}

console.log('HTML : ' + want);
check('APK', '罗经.apk', 'assets/index.html');
check('HAP', '罗经.hap', 'resources/rawfile/index.html');
console.log(ok ? '✓ 三端内置 HTML 完全一致' : '✗ 三端内置 HTML 不一致');
process.exit(ok ? 0 : 1);
