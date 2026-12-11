import java.util.Properties
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.luojing.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.seaportcy.luojing.android"
        minSdk = 24
        targetSdk = 34
        // 版本号由 build/build.js 写入 .build-info.json，再经 build-apk.ps1 传入
        versionCode = (project.findProperty("luojingVersionCode") as String?)?.toInt() ?: 1
        versionName = (project.findProperty("luojingVersionName") as String?) ?: "1.0.0"
    }

    // 正式签名：凭据在 android/keystore.properties（不进 git），缺失时回退 debug 签名
    val keystorePropsFile = rootProject.file("keystore.properties")
    val keystoreProps = Properties()
    if (keystorePropsFile.exists()) {
        keystorePropsFile.inputStream().use { keystoreProps.load(it) }
    }
    signingConfigs {
        if (keystorePropsFile.exists()) {
            create("release") {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // 有 keystore.properties 就用正式签名，否则退回 debug（保证本地能装）
            signingConfig = if (keystorePropsFile.exists()) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debug")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }

    // 资源原样打包，别压缩 html
    androidResources {
        noCompress += listOf("html", "js", "css")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.activity:activity-ktx:1.8.2")
}
