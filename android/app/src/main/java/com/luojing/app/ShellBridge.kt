package com.luojing.app

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream

/**
 * 罗经 · 外壳桥（ShellBridge）
 *
 * 网页侧需要"由壳执行"的动作走这里：
 *  - finishApp()           ：返回栈空了（没有弹层/卡面可退），结束 App
 *  - shareImage(base64)    ：分享卡出图后，交给系统分享面板（不经网络）
 *
 * 不联网、不请求网络权限。注册名：AndroidShell
 * 分享图写到 cacheDir/share/，通过 FileProvider 授权给目标应用。
 */
class ShellBridge(private val ctx: Context, private val onFinish: () -> Unit) {

    @android.webkit.JavascriptInterface
    fun finishApp() {
        onFinish()
    }

    @android.webkit.JavascriptInterface
    fun available(): Boolean = true

    /** base64 为 data:image/png;base64,xxx 或纯 base64；name 形如 罗经-山地剥-20261201.png */
    @android.webkit.JavascriptInterface
    fun shareImage(base64: String?, name: String?): Boolean {
        return try {
            val raw = (base64 ?: "").substringAfter("base64,", "")
            if (raw.isEmpty()) return false
            val bytes = Base64.decode(raw, Base64.DEFAULT)
            val dir = File(ctx.cacheDir, "share").apply { mkdirs() }
            val safeName = (name ?: "luojing.png").replace(Regex("[\\\\/:*?\"<>|]"), "_")
            val file = File(dir, safeName)
            FileOutputStream(file).use { it.write(bytes) }

            val uri: Uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "image/png"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(send, "分享罗经卡片").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ctx.startActivity(chooser)
            true
        } catch (e: Exception) {
            false
        }
    }

    /** 保存到系统相册（分享不可用时的降级） */
    @android.webkit.JavascriptInterface
    fun saveImage(base64: String?, name: String?): Boolean {
        return try {
            val raw = (base64 ?: "").substringAfter("base64,", "")
            if (raw.isEmpty()) return false
            val bytes = Base64.decode(raw, Base64.DEFAULT)
            val bitmap: Bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return false
            val dir = File(ctx.cacheDir, "share").apply { mkdirs() }
            val safeName = (name ?: "luojing.png").replace(Regex("[\\\\/:*?\"<>|]"), "_")
            val file = File(dir, safeName)
            FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
            // 交给系统"保存图片"：用 ACTION_CREATE_DOCUMENT 让用户选目录
            val create = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "image/png"
                putExtra(Intent.EXTRA_TITLE, safeName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ctx.startActivity(create)
            true
        } catch (e: Exception) {
            false
        }
    }
}
