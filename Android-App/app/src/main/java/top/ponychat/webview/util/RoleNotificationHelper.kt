package top.ponychat.webview.util

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import top.ponychat.webview.data.prefs.AppPreferences

/**
 * 角色消息类系统通知渠道管理与可用性诊断（运行时权限 + 应用总开关 + 渠道重要度/震动状态）。
 *
 * 使用双渠道（带震动 / 仅提示不震动）以使应用内「消息震动」开关在后台通知中真实生效，
 * 并统一采用标准的 [NotificationManager.IMPORTANCE_HIGH]，避免 API 34+ 传已弃用的 IMPORTANCE_MAX 被部分 ROM 异常降级。
 */
object RoleNotificationHelper {

    const val CHANNEL_ID_VIBRATE = "ai_message_v4"
    const val CHANNEL_ID_NO_VIBRATE = "ai_message_no_vibrate_v4"
    private val LEGACY_CHANNEL_IDS = listOf("ai_message_v3", "ai_message_v2", "ai_message")

    fun activeRoleChannelId(messageVibrationEnabled: Boolean): String =
        if (messageVibrationEnabled) CHANNEL_ID_VIBRATE else CHANNEL_ID_NO_VIBRATE

    fun activeRoleChannelId(prefs: AppPreferences): String =
        activeRoleChannelId(prefs.messageVibrationEnabled)

    fun activeRoleChannelId(context: Context): String =
        activeRoleChannelId(AppPreferences(context.applicationContext))

    fun ensureRoleNotificationChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val app = context.applicationContext
        val nm = app.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val soundUri = RingtoneManager.getActualDefaultRingtoneUri(app, RingtoneManager.TYPE_NOTIFICATION)
            ?: Settings.System.DEFAULT_NOTIFICATION_URI
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        val vibrateChannel = NotificationChannel(
            CHANNEL_ID_VIBRATE,
            "角色消息",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "管理角色新消息的通知（带震动）"
            setSound(soundUri, attrs)
            enableVibration(true)
            vibrationPattern = MessageVibrationHelper.DOUBLE_SHORT_PATTERN
            enableLights(true)
            lightColor = Color.parseColor("#6366F1")
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setShowBadge(true)
            setBypassDnd(false)
        }

        val noVibrateChannel = NotificationChannel(
            CHANNEL_ID_NO_VIBRATE,
            "角色消息（不震动）",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "管理角色新消息的通知（关闭应用内震动时使用）"
            setSound(soundUri, attrs)
            enableVibration(false)
            vibrationPattern = null
            enableLights(true)
            lightColor = Color.parseColor("#6366F1")
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setShowBadge(true)
            setBypassDnd(false)
        }

        nm.createNotificationChannel(vibrateChannel)
        nm.createNotificationChannel(noVibrateChannel)
        for (legacyId in LEGACY_CHANNEL_IDS) {
            runCatching { nm.deleteNotificationChannel(legacyId) }
        }
        NotificationTrace.log(
            "channel",
            "ensured $CHANNEL_ID_VIBRATE+$CHANNEL_ID_NO_VIBRATE importance=${NotificationManager.IMPORTANCE_HIGH}",
        )
    }

    fun channelShouldVibrate(context: Context, channelId: String): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
        val app = context.applicationContext
        val nm = app.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return false
        return nm.getNotificationChannel(channelId)?.shouldVibrate() == true
    }

    fun canPostRoleNotifications(context: Context, channelId: String? = null): Boolean {
        val app = context.applicationContext
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) {
                return false
            }
        }
        if (!NotificationManagerCompat.from(app).areNotificationsEnabled()) {
            return false
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = app.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            val targetChannelId = channelId ?: activeRoleChannelId(app)
            val channel = nm?.getNotificationChannel(targetChannelId)
            if (channel != null && channel.importance == NotificationManager.IMPORTANCE_NONE) {
                return false
            }
        }
        return true
    }

    /** 用于设置页提示：若无法正常弹窗/震动提醒，返回简短原因（简体） */
    fun roleNotificationBlockHint(context: Context, prefs: AppPreferences? = null): String? {
        val app = context.applicationContext
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) {
                return "未授予「通知」权限，无法在通知栏提醒"
            }
        }
        if (!NotificationManagerCompat.from(app).areNotificationsEnabled()) {
            return "系统已关闭本应用通知，请在系统设置中开启"
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val resolvedPrefs = prefs ?: AppPreferences(app)
            val channelId = activeRoleChannelId(resolvedPrefs)
            val nm = app.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            val channel = nm?.getNotificationChannel(channelId)
            if (channel != null) {
                if (channel.importance == NotificationManager.IMPORTANCE_NONE) {
                    return "「角色消息」通知渠道已关闭，请在系统设置中开启"
                }
                if (channel.importance < NotificationManager.IMPORTANCE_HIGH) {
                    return "「角色消息」通知重要度偏低，后台可能不弹窗，建议设为高优先级"
                }
                if (resolvedPrefs.messageVibrationEnabled && !channel.shouldVibrate()) {
                    return "「角色消息」通知渠道未开启震动，建议在系统通知设置中开启"
                }
            }
        }
        return null
    }

    fun openRoleChannelNotificationSettings(context: Context, prefs: AppPreferences? = null) {
        val app = context.applicationContext
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channelId = activeRoleChannelId(prefs ?: AppPreferences(app))
            val intent = Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, app.packageName)
                putExtra(Settings.EXTRA_CHANNEL_ID, channelId)
            }
            try {
                context.startActivity(intent)
                return
            } catch (_: Exception) {
                try {
                    app.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    return
                } catch (_: Exception) {
                }
            }
        }
        openAppNotificationSettings(context)
    }

    fun openAppNotificationSettings(context: Context) {
        val app = context.applicationContext
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, app.packageName)
            }
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", app.packageName, null)
            }
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            try {
                app.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: Exception) {
            }
        }
    }
}
