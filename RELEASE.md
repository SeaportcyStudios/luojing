# 罗经 · 发布收口（Release Freeze）

> 状态：**产品功能冻结**。自本文件起，不再改功能/交互/视觉；后续只做发布、上架与线上问题修复。
> 冻结日期：2026-12-05
> 版本：**v1.28.16 / code 1280016**

---

## 一、发布产物

| 文件 | 大小 | SHA-256 |
|---|---|---|
| `dist/罗经.html` | 1,774,383 B | `AA7DCC8D34929A3F57D9B83A2AA790653E645AB4F52CBB0F3E653A5491BADDBA` |
| `dist/罗经.apk` | 3,431,632 B | `C629C0B08C1743EEE397396BAD854A777D098B90BE8BCA28AFDEFB85F7D3298E` |
| `dist/罗经.hap` | 1,854,056 B | `17FCF13F1DD97832E2339173CC618A9222BF955E84696F7ED4044453AFD85402` |

- APK：release 签名 `CN=Seaportcy Studios`，SHA-256 `6932a99b544d76c76a16046c2b668a9d5f1fb111a412fd508c4d07639b8b1a33`，真机 NOH-AN01 已安装验证。
- HAP：release 证书签名，已打包；**未装机**（无鸿蒙设备）。
- 三端内置 HTML 哈希一致：`AA7DCC8D…ADDBA`。

## 二、构建与校验命令

```bash
node build/sync-mobile.js --force   # 同步并构建 dist HTML（会自增 patch）
node build/build-hap.js             # 鸿蒙 HAP
# Android: gradle assembleRelease（见 HANDOFF）
node build/check-bundles.js         # 三端 HTML 哈希一致
node build/check-offline.js         # 无网络依赖
node build/check-policy.js          # 政策页/文案红线
node build/sync-landing-version.js  # 落地页版本号
```

## 三、本版已验证内容

- 8 模块、日期/时间/下拉选择、摇卦、保存/取消、换事由清空、沉浸出卦同步、边缘返回、聚焦/翻转/阅读/删除、空态；
- PC 1442×812 与移动端 390×844 双端回归；
- 真机 NOH-AN01：长震（castLong 460ms / swipeLong 580ms）、散卡、按钮可见性、边缘返回；
- 极端：存档 200 上限、200 卡渲染、10 次开合无返回栈泄漏、翻转中连按返回、保存按钮连点；
- 三端一致、离线、政策检查全绿。

## 四、已定但未执行：落地页上线

复查记忆确认，2026-12-01 的决策是（原文见 `HANDOFF-2026-11-29.md` 关于页 v31 段）：

1. **路径**：`/luojing`（中）、`/luojing-en`、`/luojing-ja`；**不挂** `/studios/luojing`（locale rewrite 会 404）。
2. **顺序**：先收尾关于页 + 分享卡 → 产品生产包无问题 → 再动落地页上线与多语言。

现在产品已收口，落地页是下一项。完整施工方案见 **`LANDING-DEPLOY-PLAN.md`**，要点：

- 主站只加 3 条 rewrite，静态文件放 `public/luojing*/`；
- **红线**：不要把 luojing 加进 `NOTION_PAGE_ID`，也不要加进 i18n `locales`；
- 三语用构建期模板 + 字典生成，不做页内 JS 替换；
- `/luojing` 按浏览器语言检测：ja→-ja、en→-en，其他语言留中文；
- `-en`/`-ja` 不自动跳转；选择记 `localStorage` + `?lang=`；每页 hreflang/canonical；
- 三份页面共享资源，最后跑线上验收清单。

## 五、冻结后允许的改动

- 仅修复发布阻塞级缺陷（功能崩溃、审核硬性问题）；
- 任何功能/视觉改动必须先解冻并记录原因；
- 打赏与上架审核策略见 `docs/REVIEW-打赏与上架审核细究.md`（结论：打赏保留，关于页静态经营码，自愿赞赏，保留主体/退款信息）。
