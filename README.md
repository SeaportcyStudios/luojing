# 罗经 · Luojing

> 单文件、离线、可审计的传统术数工具。
> 8 个模块，全部计算在本机完成：不上传、不依赖后端、不调用 AI。

**最新版本：v1.29.120**

- 产品页：https://seaportcy.com/luojing
- 产品页-English：https://seaportcy.com/luojing-en
- 产品页-日本語：https://seaportcy.com/luojing-ja
- Releases：https://github.com/SeaportcyStudios/luojing/releases

---

## 什么是罗经

罗经不是“预测生意”。它把传统术数中的规则、数据、出处和分歧摊开，
让每个结论都能看到依据、来源和把握度。

- 完全离线
- 无账号、无云端同步、无统计
- 出生信息、地址、提问都留在本机
- 单文件 HTML 可直接打开
- Android APK / HarmonyOS HAP 独立打包

八个模块：

| 模块 | 能力 |
|---|---|
| 六爻 | 摇卦/手动装卦、世应、纳甲、六亲六神、变卦、断卦 |
| 八字 | 四柱、十神、五行、大运、流年 |
| 黄历 | 农历、节气、建除、黄道黑道、宜忌、择日 |
| 空间 | 八宅八宫、门位、磁偏角、多种空间类型 |
| 命宅 | 日主五行 × 宅卦五行 |
| 合婚 | 日主生克、五合、地支合冲、生肖、五行互补 |
| 玄空 | 三元九运、运星/山星/向星 |
| 梅花 | 时间/数字起卦、互卦变卦、体用生克 |

规则表尚未经过专业堪舆师全面校对；免费使用，不作为收费交付物。

---

## 目录

```text
core/          历法、农历、背景盘、返回栈、选择器、分享、存档
modules/       8 个术数模块（index.js + lore.js [+ engine.js/analysis.js]）
web/           主界面、全部样式、模块挂载与政策弹层
landing/       产品页 + 隐私政策/用户协议/法律声明
build/         单文件构建、移动端同步、HAP 构建、自查脚本
test/          历法、农历、黄历、梅花、玄空、六爻测试
android/       Android WebView 壳工程
harmony/       HarmonyOS 壳工程
licenses/      第三方许可证
```

---

## 构建

### 1. 单文件 HTML

```bash
node build/build.js
```

产物：`dist/罗经.html`。构建会把 `core/`、`modules/`、`web/` 内联成单个离线 HTML。

### 2. Android / HarmonyOS 资源同步

```bash
node build/sync-mobile.js
```

把最新 HTML 复制到 Android `assets/` 和 HarmonyOS `rawfile/`。

### 3. Android APK

用 Android Studio 打开 `android/`，或：

```bash
gradle -p android assembleRelease
```

签名配置见 `android/README.md`，不要把 keystore 或密码提交到仓库。

### 4. HarmonyOS HAP

```bash
node build/build-hap.js
```

需要本机安装 DevEco Studio / HarmonyOS SDK，并准备自己的发布签名材料。
脚本通过 `SIGNING_DIR` 环境变量读取签名目录，签名材料不进入仓库。

---

## 测试与自检

```bash
node test/calendar.test.js
node test/lunar.test.js
node test/almanac.test.js
node test/meihua.test.js
node test/xuankong.test.js
node test/liuyao.test.js

node build/check-bundles.js
node build/check-offline.js
node build/check-policy.js
```

`check-bundles` 校验 HTML/APK/HAP 内置 HTML 一致；`check-offline` 校验无联网依赖；
`check-policy` 校验产品内政策与落地页政策文案一致。

---

## 许可

- 代码：**GNU AGPL-3.0-or-later**
- 闭源商用：需要商业授权，入口 https://seaportcy.com/studios
- 「罗经」名称与 Logo 不随 AGPL 授权
- 第三方组件（Three.js、lunar-javascript 等）遵循各自许可证

详见 `LICENSE`、`LICENSING.md`、`NOTICE`。

## 安全与隐私

罗经不收集、不上传任何用户数据。完整说明见：

- https://seaportcy.com/luojing/privacy.html
- https://seaportcy.com/luojing/terms.html
- https://seaportcy.com/luojing/legal.html
