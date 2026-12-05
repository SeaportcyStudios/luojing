package com.luojing.app

import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/**
 * 罗经 · 单 Activity 外壳
 *
 * 整个应用就是一个 WebView，加载打包在 assets 里的单文件 HTML。
 * 不联网、不请求权限、没有后端。
 */
class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private var compass: CompassBridge? = null
    private var haptics: HapticsBridge? = null
    private var shell: ShellBridge? = null
    private var lastImePx: Int = -1

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // 手机锁竖屏，平板放开旋转。
        // 判据用最小宽度（smallestScreenWidthDp）：600dp 是 Android 官方的平板分界，
        // 手机横过来这个值也不变，不会误判。
        val isTablet = resources.configuration.smallestScreenWidthDp >= 600
        requestedOrientation = if (isTablet) {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        } else {
            ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        }

        // 内容延伸到状态栏/导航栏之下，安全区交给网页的 env(safe-area-inset-*) 处理
        WindowCompat.setDecorFitsSystemWindows(window, false)

        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0C0A08"))

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true

                // 允许 file:// 页面读取本地资源与跨源访问
                allowFileAccess = true
                allowContentAccess = true
                @Suppress("DEPRECATION")
                allowFileAccessFromFileURLs = true
                @Suppress("DEPRECATION")
                allowUniversalAccessFromFileURLs = true

                mediaPlaybackRequiresUserGesture = false
                textZoom = 100   // 不跟随系统字体缩放，避免布局错乱
            }

            webViewClient = object : WebViewClient() {
                /**
                 * 站内页面（file://）留在 WebView 里；
                 * 外部链接（比如版权署名跳官网）交给系统浏览器。
                 * 应用本身不申请网络权限，所以也只能这样开外链。
                 */
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val url = request?.url?.toString() ?: return false
                    if (url.startsWith("file://")) return false
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                        true
                    } catch (e: Exception) {
                        true   // 没装浏览器就吞掉，别让 WebView 去加载空白
                    }
                }
            }
        }

        // 原生罗盘桥接，取代 WebView 里不可靠的 DeviceOrientation
        compass = CompassBridge(this, webView)
        /* 键盘弹出时把 WebView 的可用高度缩到键盘之上：
           edge-to-edge 下 adjustResize 不会自动生效，必须自己处理 IME inset，
           否则日期选择器里的"打字"输入框会被键盘盖住。 */
        /* 键盘高度：监听窗口根视图的 insets。
           decorView 能在键盘动画开始时拿到目标 insets，网页据此立即开始过渡，
           不会出现"键盘完全打开后卡片才动"的问题；收起时同样在开始时收到 0。 */
        var lastImePx = -1
        androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(window.decorView) { v, insets ->
            val imePx = insets.getInsets(androidx.core.view.WindowInsetsCompat.Type.ime()).bottom
            if (imePx != lastImePx) {
                lastImePx = imePx
                val dp = imePx / resources.displayMetrics.density
                webView.post {
                    webView.evaluateJavascript("window.__ime && window.__ime(" + dp + ",260)", null)
                }
            }
            insets
        }

        var latestImePx = 0
        androidx.core.view.ViewCompat.setWindowInsetsAnimationCallback(
            webView,
            object : androidx.core.view.WindowInsetsAnimationCompat.Callback(
                androidx.core.view.WindowInsetsAnimationCompat.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE
            ) {
                override fun onProgress(
                    insets: androidx.core.view.WindowInsetsCompat,
                    runningAnimations: MutableList<androidx.core.view.WindowInsetsAnimationCompat>
                ): androidx.core.view.WindowInsetsCompat {
                    latestImePx = insets.getInsets(androidx.core.view.WindowInsetsCompat.Type.ime()).bottom
                    return insets
                }

                override fun onEnd(animation: androidx.core.view.WindowInsetsAnimationCompat) {
                    if (latestImePx == 0) {
                        /* 键盘收起：卡片归位并把焦点清掉，下一次点击输入框才会重新触发聚焦抬起 */
                        webView.post {
                            webView.evaluateJavascript(
                                "window.__ime && window.__ime(0,220);" +
                                "if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();",
                                null
                            )
                        }
                    }
                }
            }
        )

        androidx.core.view.ViewCompat.requestApplyInsets(webView)

        webView.addJavascriptInterface(compass!!, "AndroidSensor")

        // 触感桥：WebView 的 navigator.vibrate 在安卓不可靠，震动走原生
        haptics = HapticsBridge(this, webView)
        webView.addJavascriptInterface(haptics!!, "AndroidHaptics")

        // 外壳桥：网页的"返回栈"空了之后由这里结束 App
        shell = ShellBridge(this) { runOnUiThread { finish() } }
        webView.addJavascriptInterface(shell!!, "AndroidShell")

        setContentView(webView)

        // Android WebView 对 env(safe-area-inset-top) 支持不稳，
        // 所以顶部内边距由原生来加，避免内容被状态栏压住。
        // 底部留给网页自己用 env(safe-area-inset-bottom) 处理，避免重复留白。
        ViewCompat.setOnApplyWindowInsetsListener(webView) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(0, bars.top, 0, 0)
            insets
        }

        webView.loadUrl("file:///android_asset/index.html")

        // 返回键：WebView 能后退就后退，否则退出
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                /* 键盘开着按返回：先让卡片同步开始回落，再走正常的返回逻辑 */
                if (lastImePx > 0) {
                    webView.evaluateJavascript("window.__ime && window.__ime(0,260)", null)
                }
                // 交给网页的返回栈：弹层→卡面→摇一摇，逐层退；空栈时网页会调 AndroidShell.finishApp()
                webView.evaluateJavascript("(window.__onNativeBack?window.__onNativeBack():false)") { res ->
                    val handled = res != null && (res == "true" || res == "\"true\"")
                    if (!handled) {
                        if (webView.canGoBack()) webView.goBack() else finish()
                    }
                }
            }
        })
    }

    override fun onResume() {
        super.onResume()
        compass?.resume()
    }

    override fun onPause() {
        super.onPause()
        compass?.pause()
    }

    override fun onDestroy() {
        compass?.destroy()
        webView.removeJavascriptInterface("AndroidShell")
        webView.removeJavascriptInterface("AndroidSensor")
        webView.removeJavascriptInterface("AndroidHaptics")
        webView.destroy()
        super.onDestroy()
    }
}
