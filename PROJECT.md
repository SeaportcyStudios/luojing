# 罗经 · PROJECT.md

> **这是给 AI 的交接文档，不是给用户看的。** README.md 讲业务，这份讲"改代码前必须知道的东西"。
> 建立：2026-11-29（一次 30 轮返工之后）。

---

## 零、路线图（2026-11-29 与哥对齐 —— 别再自己加塞）

1. **做好产品**：功能补齐、规则表校对、缺陷清零。
2. **生产 + 上线**：打 APK / HAP；落地页部署上线。上线前必须先解决首屏 three.js 走 unpkg CDN 的问题。
3. **开源 + 应用商店审核**：GitHub 仓库公开（AGPL 的源码提供义务）、各应用市场提交审核。
4. **补齐链接**：落地页与政策页里「先写进去、还没生效」的外部链接（GitHub Releases、直接下载、源码、
   Issues），等开源与审核通了之后自动或手动接上。

> ⚠️ 第 4 步的链接现在返回 404 是**预期状态**，不是缺陷。第 1 阶段不要把它当阻塞项。

### 跨文档联动的硬规矩（做之前先看这条）

- **加任何联网功能**（更新检查、关于页拉 GitHub、任何统计）→ **同一任务里**改三份政策文书
  （`landing/{privacy,terms,legal}.html`）与产品端面板文案，写清请求对象、内容、频率。
  文书现在写的是「没有服务器，不发起任何网络请求」，只改代码就会变成实现与声明打架。
  改完跑 `node build/check-policy.js`（面板与落地页必须逐字一致）+ `node build/check-offline.js`。
- 离线优先级：断网时 8 个模块、政策页、全部样式必须正常。联网只能当"增强"，
  并且 `try/catch` + 超时 + 静态兜底，不许阻塞首屏。
- 出处：2026-11-29 哥明确要求，已记入 `memory/corrections.md` C-024。

### 摇一摇起卦（2026-11-30 已实现，v1.25.242）

六爻 / 梅花各有一个「摇一摇起卦（沉浸模式）」入口：
模块内容隐藏 → 只留背景 + 左上角退出 → 引导卡（摇一摇图标，随鼠标/陀螺仪轻倾）
→ 检测到摇动（或 PC 点卡片/空格）→ 结果卡从盘后穿出 → 正面：卦名 + 六爻线（动爻金色）+ 非解读信息
→ 「看解读」翻面并放大到 80% → 背面即模块原解读 → 退出翻回。

实现要点：`core/shakecast.js` 状态机（guide/result/back）；摇动阈值 26 m/s²、1.5s 内 3 次冲量；
倾斜来自 pointermove / `__onTilt`；触感 cast/success/tap。
**音效暂不做**（2026-11-30 哥：音效不好听反而减分，要专门细究）。

### 已明确放弃（2026-11-23 哥定的，别再提）

- 紫微斗数
- 黄历神煞
- 玄空山向取数

原话：「还欠着的不用管了，其他的看看还有没有，然后终极全面测试，没问题功能就定下结束。」
产品功能那一天就定版了；之后的活都是视觉 / 体验 / 生产化，**不是加术数模块**。
`README.md` 里那几条「已知限制 / 待办」是 11-23 以前的旧账，不代表现在的范围。

---

## 一、一句话

**单文件离线罗经**：8 个命理模块 + Three.js 背景盘。零后端、零外部请求、不上传、不调用 AI。
产物 `dist/罗经.html` 约 1.29 MB，是唯一交付物（另有 APK / HAP）。

---

## 二、构建

```bash
cd "D:\Application Data Storage\DSH DT\道学助手\谛听-全量版"
node build/build.js          # → dist/罗经.html
```

**构建做的事**：把 `core/*.js`、`modules/*/*.js`、`web/index.html` 内联成一个 HTML。
**校验点**：输出必须以「剩余的 `<script src>` 引用：0」结尾。

其他产物：

| 命令 | 产物 |
|---|---|
| `node build/build.js` | `dist/罗经.html` |
| `node build/sync-mobile.js` | 按需构建 + 覆盖 android assets 与 harmony rawfile（`--force` 强制重建） |
| `node build/sync-v3-css.js` | 把 index.html 的 §16（政策弹层样式）同步进 `web/v3.css` |
| `node build/check-policy.js` | 政策三页自查：面板与落地页逐字比对、节号连续、措辞红线 |
| `node build/sync-landing-version.js` | 落地页的版本号/安装包体积从 `.build-info.json` 与 `dist/*.apk|hap` 自动填（`--check` 只查） |
| `node build/sync-links.js` | 发布链接：商店占位换成真链接（读 `build/release-links.json`）+ 校验 GitHub slug 一致（`--check` 只查） |
| `node build/check-offline.js` | 离线自检：产物里不许有会联网的写法；安卓/鸿蒙不许有 INTERNET 权限（打包前必跑） |
| `build-apk.ps1` | `dist/罗经.apk`（Android） |
| harmony/ + DevEco | `dist/罗经.hap`（鸿蒙） |

---

## 三、目录职责

```
core/
  registry.js      模块注册表。扩模块只需 register 一行
  calendar.js      历法核心：儒略日/太阳黄经/节气/干支/十神
  lunar.js         农历：天文定朔定气（不是查表）
  explain.js       解读层：CONFIDENCE（已验证/通行待校/推测）+ 中文术语词典
  bg.js            3D 背景罗盘（Three.js 场景 + 分环系统）
  three.min.js     654 KB UMD，被构建内联
  svg.js           SVG 绘图辅助（el / polar / sector / clear）
  datepicker.js    dp-* 组件（动态生成 DOM）
  timepicker.js    tp-* 组件
  selectpicker.js  sp-* 组件
modules/           8 个模块，每个 = index.js(渲染) + lore.js(文案) [+ engine.js/analysis.js]
web/
  index.html       主界面 + base CSS + 模块挂载逻辑（**唯一生效的 CSS 都在这里**）
  v3.css           §1–§16 的可读副本，不被引用；改样式请改 index.html 再跑 sync-v3-css.js
landing/           落地页 + 三个政策页（独立部署，不参与构建）
test/              模块级验证脚本（node test/xxx.test.js）
```

---

## 四、8 个模块

| 模块 | 目录 | 顶层容器 class 前缀 |
|---|---|---|
| 六爻 | `modules/liuyao` | `ly-*`（`ly-shake` 是起卦按钮） |
| 黄历 | `modules/almanac` | `al-*`（`al-today` 是回到今天） |
| 八字 | `modules/bazi` | 走通用 `row`/`card`，输入区在 `.bazi-inputs` |
| 空间 | `modules/space` | `sp-*` 与 `spot-*`；盘在 `.pan-stack`（3 个 SVG） |
| 命宅 | 无独立目录（复用 space 的八宅） | — |
| 合婚 | `modules/hehun` / `modules/match` | `hh-*` / `mt-*`（`mt-compass` 是读向） |
| 玄空 | `modules/xuankong` | `xk-*`（`xk-compass` 是读向） |
| 梅花 | `modules/meihua` | `mh-*`（`mh-go` 是起卦） |

> ⚠️ **`mingzhai` 不存在**。之前我在 `bg.js` 里写了 `case 'mingzhai'`，那是死代码。

---

## 五、CSS 选择器地图（最重要）

### 通用容器（所有模块共用）

```
.mod              模块根，flex 列
.block            内容块
.block-title      块标题（不是 mod-title！没有 .mod > h2 这种结构）
.card             卡片，实底 var(--surface)
.card--hero       大卡片，⚠️ background-color 是 rgba(0,0,0,0)，只有径向渐变
.card-title       卡片标题
.row              行布局
.chips / .chip    场景切换按钮组
.presets          方位/预设按钮组（带 data-deg 属性）
.btn              主按钮
details.card      折叠卡（padding:0，内距在 summary 上）
```

### ⚠️ 以下选择器**匹配不到任何 DOM**（别用了）

`.mod-title` `.mod-head` `.topbar` `.toolbar` `.field-label` `.panel` `.sheet` `.drawer-body` `.acc` `.rule-wrap` `.pan-wrap` `.disc-*`

### 动态生成的 DOM（静态 grep 找不到，但真实存在）

`dp-*`（日期选择器）、`tp-*`（时间选择器）、`sp-*`（下拉选择器）—— 都在 `core/*picker.js` 里运行时创建。

**所以"grep 不到就以为不存在"会误判。** 验证 DOM 要看**浏览器实际渲染结果**，不是源码 grep。

---

## 六、性能红线（单文件 WebView）

| 禁止 | 原因 |
|---|---|
| ❌ `backdrop-filter` 叠在 3D canvas 上 | 每帧重算，滚动/切页掉帧（原作者注释明确禁止过） |
| ❌ 纹理尺寸 > 512 | 4 层 1024 纹理显著拖慢帧率 |
| ❌ 星尘 > 1000 个点 | 同上 |
| ❌ 在 `touchmove` 里 `preventDefault` | 浏览器滚动开始后 cancelable=false，会报 Intervention |

**背景盘 canvas `#bg3d`**：`position:fixed; z-index:1; pointer-events:none`，由 `rAF` 驱动。

---

## 七、已知的坑（都真实踩过）

### 1. `.card--hero` 的背景是透明的

```css
/* 它只有径向渐变，background-color 是 rgba(0,0,0,0) */
/* 背后一旦有 3D 盘，盘上的字会透上来 */
```
**修法**：`.card--hero { background-color: #171310; }`

### 2. 定位类改动必须区分 PC / 移动端

`.nav` 在 PC 是**侧栏**（`top:50% + translateY(-50%)`），在移动端是**底部导航**（`bottom:0; top:auto`）。

**曾经把它改成 `top:0; height:100vh` 撑满 → 移动端导航变成全屏覆盖层，整个 app 不可用。**

**规则**：所有定位改动包在媒体查询里。

### 3. 折叠卡 `details` 的 padding

`details.card` 是 `padding:0`，内距在 `summary` 上。改回 `padding` 会造出整块点击死区。

### 4. `display: table` 才能居中

`display:inline-flex` + `margin:auto` **不会**让按钮居中。要么 `display:table + margin-inline:auto`，要么用 flex 父容器。

### 5. `String.replace` 插大段代码会炸

three.min.js 里含 `$'` 序列，会被当成"匹配之后的内容"插进自己中间。
**一律用 `slice` 拼接。**

### 6. 正则替换后必须回读验证

曾以为改了 8 个模块参数，实际一个都没改（正则少了 `drift:[...]` 字段、CRLF 导致 `$` 不匹配）。

**规则**：替换脚本末尾必须 `console.log` 实际替换了几个 + 回读打印结果。

---

## 八、背景盘的现状（未完成）

`core/bg.js` 的方位跟随功能**是半成品**：

- 读数 → 盘转动的**映射关系没完全调对**，哥判定"解决不了就算了"
- 现在改成**分环差值转**：`setFollow` 里各环按倍率（1.0 / -0.65 / 0.45 / -0.32）各自 tween
- **指针已换成太极**（盘心），不再承诺指向
- 这是当前**有意的设计状态**，不要"顺手修好"——除非哥明确要求

**已验证正确的部分**：
- 二十四山纹理方位序（0°=北=子）
- 八环独立 tween + 累积目标（拖动连续触发不会互相覆盖）
- 太极缓慢自转

---

## 九、审美约束

完整版见 `memory/aesthetic-preferences.md`。对这个项目，**三条不可破**：

1. **单光源**：页面上只有一个亮的东西，其余退到 0.02–0.5 透明度
2. **克制**：装饰做到"几乎看不见"。描边 1px 且 ≤ .10 透明度
3. **不凭空造**：加任何装饰前先问「原本这里是什么？会不会盖住别的层？」

配色：金 `#ecbc56` / 粉 `#e74483` / 墨底 `#100e0c` / 暖白 `rgba(242,237,228,.62)`

---

## 十、未完成 / 待做

- [ ] 方位盘精确指向（已放弃，见第八节）
- [ ] in-app 关于页（6 屏：开源叙事 / GitHub / 打赏 / Studios）
- [ ] 结果分享图（带出处 + 置信度）
- [ ] PDF / 长图导出
- [ ] 落地页部署到 seaportcy.com/luojing/
- [ ] 鸿蒙 HAP 重新打包（新图标未进包）
- [ ] `v3.css.bak`（26 KB，130 个 !important 的旧版）可以删
