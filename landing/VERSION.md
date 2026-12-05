# 罗经 · 版本同步规范

> 每次发版必须按本文件逐项核对。产物之间版本或数据不一致，比不发版更糟。

---

## 一、产物清单

| 产物 | 路径 | 说明 |
|---|---|---|
| 单文件 HTML | `dist/罗经.html` | PC 端，双击即用 |
| Android APK | `dist/罗经.apk` | Android 8.0+ |
| HarmonyOS HAP | `dist/罗经.hap` | HarmonyOS 5.0+，发布证书签名 |
| 落地页 | `landing/index.html` | 含版本号等展示信息 |
| 政策页 | `landing/privacy.html`<br>`landing/terms.html`<br>`landing/legal.html` | 独立文件，商店审核用 |
| 背景模块源 | `landing/disc-bg.js` | 独立页内联用，改后需同步到三页 |

**lite 版与旧版备份已废除**，归入 `landing/_archive/`，不再维护。

---

## 二、版本号在哪里

版本号出现在以下位置，**必须全部一致**：

```
1. web/index.html              <meta name="version"> 或页内版本串
2. android/app/build.gradle    versionCode / versionName
3. harmony/AppScope/app.json5  versionCode / versionName
4. landing/index.html          首屏四角标注 + 关于板块 + 下载区文件大小
```

### 落地页的单一数据源

`landing/index.html` 里有一处 `BUILD` 对象，页面用 `data-ver` / `data-apk-size` / `data-hap-size`
标记，JS 统一填充 —— 改一处，首屏角标、关于板块、下载区三处同步。

**不用手改**：跑

```bash
node build/sync-landing-version.js          # 从 .build-info.json 取版本、从 dist/*.apk|*.hap 取体积
node build/sync-landing-version.js --check  # 只检查是否落后（落后则退出码 1）
```

它会写成这样（下面永远是最新一次构建的值）：

```js
var BUILD = {
  version: 'v1.25.197',
  apkSize: '2.61 MB',
  hapSize: '0.62 MB'
};
```

### 校验方法

不要看文件时间戳，**读文件内部的版本串**：

```powershell
# HTML
Select-String -Path "dist\罗经.html" -Pattern 'v1\.\d+\.\d+' | Select-Object -First 1

# APK —— 解包读 AndroidManifest
# HAP —— 解包读 module.json
```

---

## 三、发版检查清单

### 发版前

- [ ] `web/index.html` 版本号已更新
- [ ] `android/app/build.gradle` 的 `versionCode` +1、`versionName` 同步
- [ ] `harmony/AppScope/app.json5` 的两个版本字段同步
- [ ] 运行 `node build/build.js` 生成 `dist/罗经.html`
- [ ] 运行 `build-apk.ps1` 生成 APK
- [ ] 运行 `D:\luojing-harmony\build-release.ps1` 生成并签名 HAP

### 发版后必验

三个产物的版本串必须一致。**版本不一致就重打，不要用「大概是这个版本」糊过去。**

### 落地页同步

改 `BUILD` 对象后，三处自动更新。另外手动核对：

| 位置 | 内容 |
|---|---|
| 首屏四角标注 | `版本` 角标 |
| 关于板块 | `版本` 字段 |
| 下载区 | `APK · 2.61 MB` / `HAP · 0.62 MB` |

```powershell
$apk = (Get-Item "dist\罗经.apk").Length / 1MB
$hap = (Get-Item "dist\罗经.hap").Length / 1MB
"{0:N2} MB / {1:N2} MB" -f $apk, $hap
```

### 商店状态同步

下载区的商店状态是静态文案，有进展时手动改（位置：`landing/index.html` 的 `.dl-stores` 区块）：

| 状态 | 文案 |
|---|---|
| 未提交 | 待提交 |
| 审核中 | 审核中 |
| 已上架 | 显示直达链接（可点击） |

---

## 四、落地页结构

```
7 屏（滚一次/滑一次走一屏）
  s1   首屏 · 3D 盘组装
  q1   它是什么
  s2   八个模块（自动轮播，每格 2.2s）
  q2   规则依据（含置信度）
  q3   常见问题
  q4   关于 / 打赏
  s3   下载 + 页脚

3 个独立页
  privacy.html   隐私政策（11 节）
  terms.html     用户协议（12 节）
  legal.html     法律声明（10 节）
```

### 断点规则（重要）

**只有 `<768px` 算移动端，`≥769px` 一律按 PC 处理。** 没有中间态。

```css
@media (max-width: 768px) { /* 移动 */ }
@media (min-width: 769px) { /* PC */ }
```

JS 里同理：`innerWidth < 769`。

不要引入 900 / 1080 等中间断点。

### 交互规则

| 场景 | 行为 |
|---|---|
| PC 滚轮 | 一次滚轮走一屏，760ms 冷却 |
| PC 键盘 | PageDown / Space / 方向键，同样一屏 |
| 移动端滑动（短屏） | 阈值 45px，一次滑一屏 |
| 移动端滑动（长屏） | 阈值 300px，且必须贴底/贴顶才切屏 |
| 长屏判定 | `offsetHeight > innerHeight + 8`（不能用 scrollHeight，overflow:hidden 时它等于 clientHeight） |
| 导航点击 | 直接落位，不经过中间屏 |

---

## 五、改动落地页时的注意事项

1. **改大段 CSS 用行号定位**，不要用 `String.replace`——找不到匹配时它静默返回原文，不报错。改完必须验证选择器是否还在。
2. **`.stage` 的 CSS 必须存在**（`position:relative; height:100svh`）。曾因它被误删，导致内容全甩到页面外。
3. **指针位置由 3D 投影计算**，不要用 CSS 硬编码，两套坐标系永远对不齐。
4. **轮播指针用累计角度**，取模会导致梅花→六爻逆回。
5. **遮罩的 `z-index`**：`main` 必须有自己的 `z-index` 才能让 `::before` 的 `-1` 生效，否则遮罩沉到 canvas 下面。
6. **`.nav` 不要被 `position:relative` 覆盖**，否则 sticky 失效。
7. **长屏的滑动判定**：容差越大反而越容易误翻，必须用 2px 严格判定。

---

## 六、固定外链

| 用途 | 地址 |
|---|---|
| Studios 主页 | https://seaportcy.com/studios |
| 主站隐私条款 | https://seaportcy.com/privacy-policy |
| GitHub 仓库 | https://github.com/SeaportcyStudios/luojing |
| 联系邮箱 | seaportcystudios@qq.com |

---

## 七、版本历史

| 版本 | 日期 | 变更 |
|---|---|---|
| v1.25.75 | 2026-11-27 | 落地页搭建完成：7 屏 + 3 政策页、断点统一 768、lite 废除 |
| v1.25.x | 2026-11 | C 层内容深化、自审、APK 与 HAP 产出、发布证书签名 |

---

## 八、待办

- [ ] 打赏二维码图片（微信 / 支付宝）
- [ ] 商店提交前的截图与描述文案
- [ ] 落地页部署（`seaportcy.com/luojing/`）
