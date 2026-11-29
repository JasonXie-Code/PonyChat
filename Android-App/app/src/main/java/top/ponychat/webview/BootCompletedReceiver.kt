package top.ponychat.webview

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import top.ponychat.webview.data.api.SyncWebSocketManager
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.util.NotificationTrace

/**
 * 设备重启或应用覆盖安装后，若用户处于已登录状态，则恢复后台连接与定时兜底。
 */
class BootCompletedReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) {
            return
        }
        val app = context.applicationContext
        val prefs = runCatching { AppPreferences(app) }.getOrNull() ?: return
        if (!prefs.isLoggedIn()) return
        NotificationTrace.log("boot_rx", "action=$action -> start_conn_svc")
        SyncWebSocketManager.bindNotificationContext(app)
        KeepAliveAlarmReceiver.scheduleNext(app)
        ConnectionService.start(app)
    }
}
