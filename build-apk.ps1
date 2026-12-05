# 罗经 · 一键构建 APK
# ============================================================
# 用法：右键「使用 PowerShell 运行」，或在项目根目录执行
#   .\build-apk.ps1
#
# 做的事：
#   1. 重建单文件 HTML（web/core/modules → dist\罗经.html）
#   2. 同步到 Android assets
#   3. 调 Gradle 出 APK
#   4. 把 APK 复制到 dist\罗经.apk
# ============================================================

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

# ---- 环境 ----
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$gradleBin = "D:\android-build\gradle-8.4\bin\gradle.bat"

if (-not (Test-Path $sdk)) { throw "未找到 Android SDK：$sdk" }
if (-not (Test-Path $gradleBin)) { throw "未找到 Gradle：$gradleBin" }

$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
if (Test-Path 'D:\Application Data Storage\MicrosoftJavaJdk') {
  $env:JAVA_HOME = 'D:\Application Data Storage\MicrosoftJavaJdk'
}

Write-Host "`n[1/3] 构建单文件 HTML ..." -ForegroundColor Cyan
node "$root\build\sync-android.js"
if ($LASTEXITCODE -ne 0) { throw "网页构建失败" }

# 读构建号（build.js 刚写入）
$infoFile = "$root\.build-info.json"
if (-not (Test-Path $infoFile)) { throw "未找到 .build-info.json，构建号缺失" }
$info = Get-Content $infoFile -Raw | ConvertFrom-Json
Write-Host "  版本：$($info.version)　versionCode $($info.versionCode)" -ForegroundColor DarkGray

Write-Host "`n[2/3] 编译 APK ..." -ForegroundColor Cyan
& $gradleBin -p "$root\android" assembleDebug --no-daemon --console=plain `
  "-PluojingVersionCode=$($info.versionCode)" `
  "-PluojingVersionName=$($info.versionName)"
if ($LASTEXITCODE -ne 0) { throw "APK 构建失败" }

Write-Host "`n[3/3] 复制产物 ..." -ForegroundColor Cyan
$apk = "$root\android\app\build\outputs\apk\debug\app-debug.apk"
if (-not (Test-Path $apk)) { throw "未找到生成的 APK" }
Copy-Item $apk "$root\dist\罗经.apk" -Force

$size = [math]::Round((Get-Item "$root\dist\罗经.apk").Length / 1MB, 2)
Write-Host "`n完成：" -ForegroundColor Green
Write-Host "  dist\罗经.html   单文件网页（PC 双击用）"
Write-Host "  dist\罗经.apk    Android 安装包（$size MB）"
Write-Host "  版本 $($info.version)　versionCode $($info.versionCode)"
