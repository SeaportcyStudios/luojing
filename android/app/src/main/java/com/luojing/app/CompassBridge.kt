package com.luojing.app

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.view.Surface
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView

/**
 * 罗经 · 原生罗盘桥接
 *
 * WebView 里的 DeviceOrientationEvent 在多数安卓机型上拿不到罗盘数据，
 * 所以这里直接读 SensorManager，把方位角通过 JS 回调推给网页。
 *
 * 网页侧用法：
 *   AndroidSensor.available()  -> Boolean
 *   AndroidSensor.start()      -> 开始推送
 *   AndroidSensor.stop()       -> 停止
 *   window.__onCompass(deg)    <- 原生回调，0=正北，顺时针
 */
class CompassBridge(
    private val ctx: Context,
    private val webView: WebView
) : SensorEventListener {

    private val sensorManager =
        ctx.getSystemService(Context.SENSOR_SERVICE) as SensorManager

    private val rotationSensor: Sensor? =
        sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)

    private val accelSensor: Sensor? =
        sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

    private val magSensor: Sensor? =
        sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)

    private var running = false
    private var lastPushMs = 0L

    private val rotationMatrix = FloatArray(9)
    private val remappedMatrix = FloatArray(9)
    private val orientation = FloatArray(3)

    private val gravity = FloatArray(3)
    private val geomagnetic = FloatArray(3)
    private var hasGravity = false
    private var hasGeomag = false

    /** 有没有可用的传感器组合 */
    @JavascriptInterface
    fun available(): Boolean =
        rotationSensor != null || (accelSensor != null && magSensor != null)

    /** 开始推送方位角 */
    @JavascriptInterface
    fun start(): Boolean {
        if (running) return true
        if (!available()) return false

        running = true
        if (rotationSensor != null) {
            sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_UI)
        } else {
            sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_UI)
            sensorManager.registerListener(this, magSensor, SensorManager.SENSOR_DELAY_UI)
        }
        // 加速度计始终注册：摇一摇要靠它（旋转矢量只给姿态，不给"甩动"）
        if (accelSensor != null && rotationSensor != null) {
            sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_UI)
        }
        return true
    }

    /** 停止推送 */
    @JavascriptInterface
    fun stop() {
        running = false
        sensorManager.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!running) return

        // 摇一摇：把加速度原始值推给网页（m/s²），不做滤波，网页侧判阈值
        if (event.sensor.type == Sensor.TYPE_ACCELEROMETER) {
            val ax = String.format("%.2f", event.values[0])
            val ay = String.format("%.2f", event.values[1])
            val az = String.format("%.2f", event.values[2])
            webView.post {
                webView.evaluateJavascript(
                    "window.__onMotion && window.__onMotion($ax,$ay,$az)", null
                )
            }
        }

        // 约 12Hz，读数够跟上手转的节奏，又不至于费电
        val now = System.currentTimeMillis()
        if (now - lastPushMs < 80L) return

        val ok = when (event.sensor.type) {
            Sensor.TYPE_ROTATION_VECTOR -> {
                SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
                true
            }
            Sensor.TYPE_ACCELEROMETER -> {
                System.arraycopy(event.values, 0, gravity, 0, 3)
                hasGravity = true
                buildFromGravityMag()
            }
            Sensor.TYPE_MAGNETIC_FIELD -> {
                System.arraycopy(event.values, 0, geomagnetic, 0, 3)
                hasGeomag = true
                buildFromGravityMag()
            }
            else -> false
        }
        if (!ok) return

        // 屏幕旋转时把设备坐标系摆正，否则横屏读数会差 90°
        val (axisX, axisY) = when (displayRotation()) {
            Surface.ROTATION_90 -> SensorManager.AXIS_Y to -SensorManager.AXIS_X
            Surface.ROTATION_180 -> -SensorManager.AXIS_X to -SensorManager.AXIS_Y
            Surface.ROTATION_270 -> -SensorManager.AXIS_Y to SensorManager.AXIS_X
            else -> SensorManager.AXIS_X to SensorManager.AXIS_Y
        }
        SensorManager.remapCoordinateSystem(
            rotationMatrix, axisX, axisY, remappedMatrix
        )
        SensorManager.getOrientation(remappedMatrix, orientation)

        var azimuth = Math.toDegrees(orientation[0].toDouble()).toFloat()
        azimuth = (azimuth + 360f) % 360f

        lastPushMs = now
        val deg = String.format("%.1f", azimuth)
        // 姿态角：pitch(beta) / roll(gamma)，单位度，给背景盘做陀螺倾斜用
        val beta = String.format("%.1f", Math.toDegrees(orientation[1].toDouble()))
        val gamma = String.format("%.1f", Math.toDegrees(orientation[2].toDouble()))
        webView.post {
            webView.evaluateJavascript(
                "window.__onCompass && window.__onCompass($deg);" +
                "window.__onTilt && window.__onTilt($beta,$gamma)", null
            )
        }
    }

    private fun buildFromGravityMag(): Boolean {
        if (!hasGravity || !hasGeomag) return false
        return SensorManager.getRotationMatrix(
            rotationMatrix, null, gravity, geomagnetic
        )
    }

    private fun displayRotation(): Int {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            ctx.display?.rotation ?: Surface.ROTATION_0
        } else {
            @Suppress("DEPRECATION")
            (ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager)
                .defaultDisplay.rotation
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        // 不做处理：方位角抖动由网页侧平滑
    }

    fun resume() {
        if (running) {
            // 重新注册，避免亮屏后传感器被系统回收
            sensorManager.unregisterListener(this)
            start()
        }
    }

    fun pause() {
        sensorManager.unregisterListener(this)
    }

    fun destroy() {
        running = false
        sensorManager.unregisterListener(this)
    }
}
