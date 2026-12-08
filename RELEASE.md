# 罗经 · v1.29.120 发布说明

> 产品功能已冻结。自本版本起，主线只做发布、上架与线上问题修复。
> 发布日期：2026-12-08
> 版本：**v1.29.120 / versionCode 1290120**

---

## 发布产物

| 文件 | 大小 | SHA-256 |
|---|---:|---|
| `罗经.html` | 2,244,776 B | `EC8C702FA3614998C5FD153462717FF670D1AB3210A88E2B90E7FB653948F08C` |
| `罗经-V1.29.120.apk` | 3,902,028 B | `D9F3FE13382083EC3918D9C4BB15FEFF28A76838D79B03C6D66A8CA376B1DDF9` |
| `罗经-V1.29.120.hap` | 2,325,093 B | `AF5B0D248826B34AE78F69CDEFC37DDE92B9FBFF958D0F14EDDDB6B40DD0A6EC` |

- APK：release 签名，证书 `CN=Seaportcy Studios`
- HAP：release 证书签名，`hap-sign-tool verify-app` 通过
- 三端内置 HTML 完全一致

## 本版内容

- 摇一摇/阅读态边缘返回改为 `document` 捕获阶段识别，修复第三次复发的边缘返回无响应
- 修正梅花等非六爻模块误显示「保留」卡片的问题
- 移动端背景罗盘按滚动高度连续插值，去除板块硬切与遮罩
- 落地页英文标题适配、平板导航宽度修复
- 产品 v1.29.120 与落地页 v1.29.120 同版发布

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
