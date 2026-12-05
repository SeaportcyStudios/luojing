# 罗经落地页 · 上线主站与多语言方案（已确认，待执行）

> 状态：**方案已定，暂缓执行**。执行时机：产品端「关于页 + 分享卡」收尾、生产包（APK/HAP）无问题之后。
> 本文是跨会话的决策存档 —— 时间跨度可能很长，恢复工作时**以本文为准**，不要凭记忆重推。
> 确认日期：2026-12-01（v1.25.320 时点）

---

## 0. 一句话

落地页以静态页形式并入主站，路径 **`/luojing`（中）、`/luojing-en`、`/luojing-ja`**；
多语言用**构建期模板 + 字典生成三份静态 HTML**，导航右侧语言胶囊，只在中文页做浏览器语言自动跳转。

---

## 1. 路径（已确认：按推荐方案）

```
seaportcy.com/luojing       中文（默认）
seaportcy.com/luojing-en    英文
seaportcy.com/luojing-ja    日文
```

**为什么不是 `/studios/luojing`**（重要，已实测主站代码）：

- 主站是**一份 Next.js 代码 + 一个部署**，9 个站点靠 `NOTION_PAGE_ID` 的 locale 前缀切换：
  `/`(zh-CN)、`/en`、`/ja`、`/studios`、`/studios-en`、`/studios-ja`、`/packaging`、`/packaging-en`、`/packaging-ja`。
- `work/nn-deploy/next.config.js` 有 rewrite：`/:locale(studios|studios-en|…)/:path*` → `/:path*`（locale 进 query）。
  → `/studios/luojing` 会被解析成 `locale=studios` + 路径 `/luojing`，然后走 Notion 页面路由 → **404**。
- 反过来 `/luojing` 不是 locale，`middleware.ts` 对非 Notion ID 路径直接 `NextResponse.next()`，不拦。
- `public/sw.js` 的 `fetch` 是空函数，不会劫持/缓存落地页。
- 主站 `custom.js`、主题 CSS 只在主题页面加载；落地页是独立 HTML，**不存在类名/JS 互相覆盖**。
- **红线：不要把 luojing 加进 `NOTION_PAGE_ID`，也不要加进 i18n `locales` 列表**（否则 locale rewrite 会吃掉它）。

## 2. 主站侧改动（很小，纯加法）

主站仓库：`work/nn-deploy`（NotionNext，主题：starter / proxio / landing）

1. 静态文件放 `public/luojing/`、`public/luojing-en/`、`public/luojing-ja/`（各自独立 index.html + 资源）。
2. `next.config.js` 的 `rewrites` 里加 3 条（放在现有 `langsRewrites` 之后即可）：
   ```js
   { source: '/luojing',    destination: '/luojing/index.html' },
   { source: '/luojing-en', destination: '/luojing-en/index.html' },
   { source: '/luojing-ja', destination: '/luojing-ja/index.html' }
   ```
3. 不改 middleware（`NextResponse.next()` 已放行）；不改 `NOTION_PAGE_ID`；不动主题。
4. 验证：`/luojing`、`/luojing-en`、`/luojing-ja` 200；`/studios` 等既有站不受影响；无 locale 重定向误伤。

## 3. 多语言实现（已定：构建期生成）

**不做**页内 JS 替换文本（会中文闪现、SEO 差、脚本失败时中英混杂）。

- 源：`landing/src/` 下
  - `index.template.html`：结构 + `data-i18n="key"` 标记
  - `i18n/zh.json` / `i18n/en.json` / `i18n/ja.json`
- 构建脚本 `build/build-landing.js`：模板 × 字典 → 输出三份完整静态 HTML 到 `landing/dist/{luojing,luojing-en,luojing-ja}/`，
  同时输出到主站 `public/`（或由部署脚本拷贝）。
- 输出要求：
  - `<html lang="zh-CN|en|ja">`；
  - 每页 `<link rel="alternate" hreflang="zh-CN|en|ja|x-default">` + `canonical`；
  - 语言胶囊：导航栏最右侧（仿 `seaportcy.com/industrial-flooring` 的语言胶囊），三态 zh/en/ja，
    点击跳同级对应路径并记住选择；
  - 选择记忆：`localStorage['luojing:lang']`；URL 兜底 `?lang=en|ja|zh`（`lang=zh` 强制中文，用于“我不小心跳错了”）。
- 自动检测（**只在 `/luojing` 中文页执行一次**）：
  - `navigator.languages` 首选 `ja*` → `/luojing-ja`；首选 `en*` → `/luojing-en`；
  - **其他任何语言（fr/de/es/ko…）一律留在中文**（按哥的要求）；
  - `-en` / `-ja` 页**不再自动跳转**（防循环、保证分享链接稳定）；
  - 尊重 `localStorage` 里已保存的选择与 `?lang=`（有则优先，不再自动跳）。
- 三份 HTML 共享同一套 CSS/JS/图片资源（`/luojing-assets/` 或各目录复制，建议共享目录避免三份）。

## 4. 与 App 内「关于页」的一致性

- 关于页官网链接：`https://seaportcy.com/luojing`（已按此写入 v1.25.320）。
- 落地页内容与关于页同源：为什么做这个 / 规则依据（六爻·八字·黄历·玄空·合婚·健康 + 置信度）/
  免费与联网边界 / 开源与出处 / 信息 / 打赏。
- 打赏二维码素材：`landing/assets/reward-wechat.png`、`reward-alipay.png`
  （App 内已内联：微信 18.1KB / 支付宝 40.7KB，128 色保留头像颜色）。
- 关于页文案已定：提示语「扫描 / 截图」；「可以请我们喝杯茶」；不出现“经营/赞助开发”等措辞。

## 5. 恢复工作时的最短路径

1. 先跑 `node build/sync-mobile.js` 确认产品端仍绿（`check-offline` / `check-policy`）。
2. 读主站 `work/nn-deploy/next.config.js`（确认 rewrite 位置）与 `blog.config.js`（确认 NOTION_PAGE_ID 未被改）。
3. 做 `landing/src/` 模板拆分与三语字典（最大工作量在翻译：中→英/日，需 `translate` 技能规范）。
4. 加 3 条 rewrite → 本地 `next dev` 或 lint 验证 → 部署后线上验收：
   - 三路径 200、hreflang 正确、语言胶囊互通、自动检测只在 `/luojing` 生效、
     其他语言留中文、`-en/-ja` 不自动跳、`?lang=` 覆盖生效。
5. 最后再更新 `landing/index.html` 现状文件（保留为中文源），避免两套并存。

## 6. 待办卡片（执行时按序）

- [ ] 拆分 `landing/src/index.template.html` + `data-i18n` 标记（结构不动、只加标记）
- [ ] 抽取 `i18n/zh.json`（从现有中文全文提取，作为基准）
- [ ] 英文 / 日文翻译（`translate` 技能：保格式、保术语、保占位符）
- [ ] `build/build-landing.js`：模板 × 字典 → 三份 HTML + hreflang/canonical + 语言胶囊
- [ ] 自动检测脚本（只在中文页、尊重 localStorage/?lang、其他语言留中文）
- [ ] 主站 `public/luojing*/` + 3 条 rewrite
- [ ] 线上验收清单（第 5 节第 4 条）
- [ ] 清理旧 `landing/index.html` 单文件（或改为中文源）
