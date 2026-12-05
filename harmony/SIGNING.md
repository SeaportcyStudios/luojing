# 罗经 · HAP 签名与真机验证

> **结论先说**：签名早已是**正式发布签名（release）**，不是测试签名。
> 材料与流程来自「道学助手」父级对话：`luojing-release.p12 / .cer / *Release.p7b`，
> 用华为官方 `hap-sign-tool` 手工签名（hvigor 的 SignHap 要 DevEco 加密密码，命令行传明文会静默失败）。
> 本仓库已把它接进 `build/build-hap.js`，一条命令出**已签名** `dist/罗经.hap`。

## 一条命令出签名包

```powershell
node build/build-hap.js            # release 打包 + 签名 → dist/罗经.hap
node build/build-hap.js --unsigned # 只打包（排查用）
node build/build-hap.js --keep     # 保留 ASCII 临时目录（排查用）
```

脚本做四件事：
1. `harmony/` → 临时 ASCII 目录（hvigor 不支持中文路径）；
2. hvigor `assembleHap --buildMode=release` 出 unsigned HAP；
3. `java -jar hap-sign-tool.jar sign-app` 用发布证书签名；
4. 产物拷到 `dist/罗经.hap`。

已验证（2026-12-01）：
- `verify-app` → `Digest verify result: true` / `verify-app success`；
- 产物 1.56 MB，内含当前版本页面（v1.26.336）。

## 签名材料在哪

**不进仓库**，放在旧工作目录：

```
D:\luojing-harmony\signing\
  luojing-release.p12            # 密钥库（别名 luojing）
  luojing-release.cer            # 发布证书
  luojing-releaseRelease.p7b     # Release Profile
  SIGNING-PASSWORD.txt           # 口令（明文文件，仅本机）
```

换机器/换目录时用环境变量覆盖：

```powershell
$env:SIGNING_DIR = 'D:\some\signing'
```

`.gitignore` 已忽略 `*.p12 / *.cer / *.p7b`。

## 为什么不用 DevEco 的「自动签名」

- 「Automatically generate signature」生成的是 **debug 调试证书 + 绑定设备的调试 Profile**，
  只能装到绑定过 UDID 的设备上，也不能用于商店分发；
- 调试证书与发布证书**签名不同**：换签名装新版必须先卸载，`localStorage` 存档会丢；
- 父级对话已踩过这个坑，所以直接走发布签名。

> 只有一种情况才用自动签名：临时想在某台新设备上跑一下，且不在乎存档。

## 真机安装与验证

```powershell
$hdc = "E:\CSC\DevEco Studio\sdk\default\openharmony\toolchains\hdc.exe"
& $hdc list targets                     # 应出现设备序列号
& $hdc install "dist\罗经.hap"
```

分享功能验证：
1. 打开应用 → 六爻摇一卦 / 黄历看结果；
2. 点右上角分享图标（或摇一摇卡里的分享按钮、解读抽屉底部）；
3. 「分享 / 保存」→ 系统分享面板 → 选微信/文件管理器；
4. 确认：图片能打开、文件名中文（如 `罗经-山地剥-20261201.png`）、竖版/方版尺寸正确；
5. 出问题抓日志：
   ```powershell
   & $hdc hilog | Select-String 'luojing|share'
   ```
   失败会打 `shareImage failed` / `share cancelled`。

## 已知限制

- **hvigor 不支持含中文的项目路径**（只能是字母/数字/`-`/`_`/`.`/英文括号/空格/`@`）。
  本仓库路径含中文 → 必须用 `build/build-hap.js`（自动复制到 ASCII 临时目录），
  或在 DevEco 里打开英文路径副本；直接 `cd harmony && hvigorw` 一定失败。
- **SDK 版本**：本机 SDK 为 HarmonyOS 26.0.1（API 26），项目 `compatibleSdkVersion` 为 `5.0.5(17)`，
  当前可编译；若以后 hvigor 报 SDK 版本错误，先对齐 `build-profile.json5`。
- **密码**：`SIGNING-PASSWORD.txt` 是明文口令文件，只在本机；不要提交、不要贴到聊天里。
- **hvigor SignHap 的空配置告警**（`Will skip sign 'hos_hap'`）是预期的 —— 签名由第 3 步接管。
