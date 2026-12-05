package com.luojing.app

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import android.media.AudioAttributes
import android.os.VibrationAttributes
import android.webkit.JavascriptInterface
import org.json.JSONArray

/**
 * 罗经 · 触感桥
 *
 * 网页侧调用：window.AndroidHaptics.vibrate("[9,26,9]")（毫秒数组，JSON 字符串）
 * 返回 true 表示真的震了；没振动器 / 系统关掉触感时返回 false，网页侧静默跳过。
 *
 * WebView 里的 navigator.vibrate 在多数安卓机上不生效（需要 VIBRATE 权限 +
 * WebView 支持），所以震动也走原生。
 */
class HapticsBridge(private val ctx: Context, private val view: android.view.View? = null) {

    private val vibrator: Vibrator? = try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            (ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            ctx.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    } catch (e: Exception) {
        null
    }

    /**
     * 系统触摸反馈通道：走 View.performHapticFeedback，
     * 和系统 UI 的"点按反馈"同一条路，EMUI 上比裸 vibrator 更稳定。
     * kind: tap / wheel / focus / confirm / long
     */
    @JavascriptInterface
    fun hapticFeedback(kind: String?): Boolean {
        val v = view ?: return false
        return try {
            val type = when (kind) {
                "wheel" -> android.view.HapticFeedbackConstants.CLOCK_TICK
                "focus" -> android.view.HapticFeedbackConstants.KEYBOARD_TAP
                "confirm" -> android.view.HapticFeedbackConstants.CONFIRM
                "long" -> android.view.HapticFeedbackConstants.LONG_PRESS
                else -> android.view.HapticFeedbackConstants.VIRTUAL_KEY
            }
            v.performHapticFeedback(type)
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun available(): Boolean = try {
        vibrator?.hasVibrator() == true
    } catch (e: Exception) {
        false
    }

    /** timings：毫秒数组。偶数位是震动时长，奇数位是间隔（与 Web Vibration API 一致） */
    @JavascriptInterface
    fun vibrate(timingsJson: String?): Boolean {
        Log.i("Luojing", "haptic " + (timingsJson ?: ""))
        val v = vibrator ?: return false
        if (!available()) return false

        val timings: LongArray = try {
            val arr = JSONArray(timingsJson ?: "[]")
            LongArray(arr.length()) { i -> arr.optLong(i, 9L).coerceIn(1L, 1000L) }
        } catch (e: Exception) {
            longArrayOf(9L)
        }
        if (timings.isEmpty()) return false

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                /* 带上振幅（255=最大）：默认振幅在部分华为机型上弱到感觉不到 */
                val amps = IntArray(timings.size) { if (it % 2 == 0) 255 else 0 }
                val effect = VibrationEffect.createWaveform(timings, amps, -1)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    val attrs = VibrationAttributes.Builder()
                        .setUsage(VibrationAttributes.USAGE_TOUCH)
                        .build()
                    v.vibrate(effect, attrs)
                } else {
                    val audio = AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                    v.vibrate(effect, audio)
                }
            } else {
                @Suppress("DEPRECATION")
                v.vibrate(timings, -1)
            }
            true
        } catch (e: Exception) {
            false
        }
    }
}
