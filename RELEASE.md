# 罗经 · v1.29.120 发布说明

> 发布日期：2026-12-08
> 版本：**v1.29.120 / versionCode 1290120**

---

## 发布产物

| 文件 | 大小 |
|---|---:|
| `luojing-V1.29.120.apk` | 3,902,028 B |
| `luojing-V1.29.120.hap` | 2,325,093 B |
| `luojing-V1.29.120.html` | 2,244,776 B |

- APK：release 签名，证书 `CN=Seaportcy Studios`
- HAP：release 证书签名，`hap-sign-tool verify-app` 通过
- 三端内置 HTML 完全一致
- 安装包完整性校验值见 Release 附件 `SHA256SUMS.txt`

## 本版内容

- 摇一摇/阅读态边缘返回改为 `document` 捕获阶段识别，修复第三次复发的边缘返回无响应
- 修正梅花等非六爻模块误显示「保留」卡片的问题
- 移动端背景罗盘按滚动高度连续插值，去除板块硬切与遮罩
- 落地页英文标题适配、平板导航宽度修复
- 产品与落地页同版发布

## 构建与校验

```bash
node build/build.js
node build/sync-mobile.js
node build/build-hap.js
node build/check-bundles.js
node build/check-offline.js
node build/check-policy.js
```

Android：

```bash
gradle -p android assembleRelease
```

## 发布地址

- 产品页：https://seaportcy.com/luojing
- English：https://seaportcy.com/luojing-en
- 日本語：https://seaportcy.com/luojing-ja
- GitHub Releases：https://github.com/SeaportcyStudios/luojing/releases

## 许可

- 代码：GNU AGPL-3.0-or-later
- 闭源商业授权：https://seaportcy.com/studios
- 第三方组件许可见 `NOTICE` 与 `licenses/`
