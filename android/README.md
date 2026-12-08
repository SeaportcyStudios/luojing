# 罗经 · APK 构建说明

这个目录是一个完整可编译的 Android 工程：WebView 套壳 + 原生罗盘桥接，
所有逻辑跑在打包进 assets 的单文件 HTML 里，**不联网、无后端、无第三方 SDK**。

---

## 一、先把网页打进去

```
node build/sync-mobile.js
```

它会重建 `dist/罗经.html`，并同步到 `android/app/src/main/assets/index.html` 与 HarmonyOS 资源目录。

**每次改了网页代码，都要重跑这一条**，否则装进 APK 的还是旧版。

---

## 二、第一次构建（只有第一次需要装环境）

### 1. 装 Android Studio

官网下载，一路下一步。它会自动带上 JDK 17 和 Android SDK。

首次启动会引导你下载 SDK（约 1–2 GB，看网速）。

### 2. 打开工程

Android Studio → `Open` → 选择本目录 `android/`（不是整个项目根目录）。

第一次打开会自动 Sync，下载 Gradle 8.4 和依赖，约 5–20 分钟。

**如果 Sync 报 "Gradle wrapper not found"**：
Settings → Build → Build Tools → Gradle → 把 `Use Gradle from` 改成
`Specified location`，或直接让 AS 用内置 Gradle 版本。

### 3. 出 APK

菜单 `Build` → `Build Bundle(s) / APK(s)` → `Build APK(s)`。

产物在 `android/app/build/outputs/apk/debug/app-debug.apk`。

这个包可以直接装手机，用数据线或微信传都行。

---

## 三、签名（建议一开始就做）

debug 包能装，但有个坑：**签名每次都不同，以后装新版必须先卸载旧的，本地存档会丢**。

所以第一次就生成一个自己的 keystore，以后所有版本都用它签：

```
keytool -genkeypair -v ^
  -keystore luojing.jks ^
  -alias luojing ^
  -keyalg RSA -keysize 2048 -validity 36500 ^
  -storepass 你的密码 -keypass 你的密码 ^
  -dname "CN=LuoJing, OU=Personal, O=Personal, L=, ST=, C=CN"
```

然后把 `luojing.jks` 放在 `android/` 目录下，并新建 `android/keystore.properties`：

```properties
storeFile=luojing.jks
storePassword=你的密码
keyAlias=luojing
keyPassword=你的密码
```

有了这个文件，`Build → Generate Signed Bundle / APK` 就会自动使用它，
也可以直接 `Build → Build APK(s)` 出 release 包（gradle 里已接好）。

**这个 jks 和密码要留好**，丢了就没法给已安装的用户升级（只能卸载重装）。

---

## 四、工程结构

```
android/
├── app/
│   ├── build.gradle.kts              应用配置（minSdk 24 / target 34）
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── assets/index.html          ← 单文件网页，由脚本生成，别手改
│       ├── java/com/luojing/app/
│       │   ├── MainActivity.kt       WebView 外壳、返回键、生命周期
│       │   └── CompassBridge.kt      原生罗盘，通过 JS 接口喂给网页
│       └── res/                      图标、颜色、主题
├── build.gradle.kts
├── settings.gradle.kts
└── gradle.properties
```

---

## 五、原生罗盘是怎么接的

WebView 里的 `DeviceOrientationEvent` 在多数安卓机型上拿不到罗盘数据，
所以改成原生读 `SensorManager`，再推给网页：

```
Kotlin: SensorManager → 方位角 → webView.evaluateJavascript("__onCompass(deg)")
页面:   window.__onCompass → Diting.compass 的回调链
```

网页侧 `core/compass.js` 会自动检测：

- 有 `window.AndroidSensor` → 走原生桥
- 没有 → 回退到 `DeviceOrientation`

推送频率限制在约 12Hz（80ms 一次），跟得上手转的节奏，也不会费电。

**屏幕旋转补偿**已经做了（`remapCoordinateSystem`），横屏读数不会差 90°。

### 如果读数不对

网页控制台可以看 `Diting.compass.lastEvent()` 拿到最后一条原始事件。

安卓这边如果方位角偏了固定角度，是 `CompassBridge.kt` 里 `remapCoordinateSystem`
的轴向组合需要按机型调整——理论上不用改，但不排除个别机型。

---

## 六、已知限制

| 项目 | 说明 |
|---|---|
| **不联网** | 整个 APK 不申请任何网络权限，物理隔离 |
| **无传感器设备** | 会提示「原生罗盘启动失败」，手动输度数照常可用 |
| **字体** | 用系统字体，不同机型宋体/黑体略有差异，不影响布局 |
| **体积** | APK 约 3–5 MB（WebView 套壳 + 305KB 网页） |
| **最低版本** | Android 7.0（API 24） |

---

## 七、日常改代码的流程

```
1. 改 web/ 或 core/ 或 modules/ 下的文件
2. node build/sync-mobile.js
3. Android Studio → Build → Build APK(s)
```

第 2、3 步加起来一两分钟。
