package top.ponychat.webview.util

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import top.ponychat.webview.data.prefs.AppPreferences

object MessageVibrationHelper {
    val DOUBLE_SHORT_PATTERN = longArrayOf(0L, 45L, 60L, 45L)
    private val DOUBLE_SHORT_AMPLITUDES = intArrayOf(
        0,
        VibrationEffect.DEFAULT_AMPLITUDE,
        0,
        VibrationEffect.DEFAULT_AMPLITUDE,
    )

    /**
     * Decide whether a manual fallback vibration is needed after posting a system notification.
     *
     * On API 26+, the notification channel itself owns notification vibration; calling [vibrateForMessage]
     * simultaneously would collide with or cancel the system notification vibration. Only fall back to
     * manual notification-attributed vibration if the ROM/user turned off channel vibration while the
     * user still enabled message vibration inside PonyChat.
     */
    fun shouldTriggerManualFallbackVibration(
        messageVibrationEnabled: Boolean,
        sdkInt: Int,
        channelShouldVibrate: Boolean,
    ): Boolean {
        if (!messageVibrationEnabled) return false
        if (sdkInt < Build.VERSION_CODES.O) return false
        return !channelShouldVibrate
    }

    fun vibrateForMessage(context: Context, prefs: AppPreferences? = null) {
        val app = context.applicationContext
        val preferences = prefs ?: AppPreferences(app)
        if (!preferences.messageVibrationEnabled) return
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                app.getSystemService(VibratorManager::class.java)?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                app.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            } ?: return
            if (!vibrator.hasVibrator()) return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val effect = VibrationEffect.createWaveform(
                    DOUBLE_SHORT_PATTERN,
                    DOUBLE_SHORT_AMPLITUDES,
                    -1,
                )
                val attributes = VibrationAttributes.Builder()
                    .setUsage(VibrationAttributes.USAGE_NOTIFICATION)
                    .build()
                vibrator.vibrate(effect, attributes)
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val effect = VibrationEffect.createWaveform(
                    DOUBLE_SHORT_PATTERN,
                    DOUBLE_SHORT_AMPLITUDES,
                    -1,
                )
                val audioAttributes = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
                @Suppress("DEPRECATION")
                vibrator.vibrate(effect, audioAttributes)
            } else {
                val audioAttributes = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
                @Suppress("DEPRECATION")
                vibrator.vibrate(DOUBLE_SHORT_PATTERN, -1, audioAttributes)
            }
        } catch (e: Throwable) {
            DebugLog.w("MessageVibration", "vibrateForMessage failed: ${e.message}", e)
        }
    }
}
