package top.ponychat.webview

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import top.ponychat.webview.data.api.SyncWebSocketManager
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.util.DebugLog
import top.ponychat.webview.util.NotificationTrace

/**
 * 基于 [AlarmManager.setAndAllowWhileIdle] 的后台保活/补拉兜底触发器。
 *
 * 相比协程 delay()（CPU 休眠时停表）或常持 WakeLock（易触发国产系统后台高耗电查杀），
 * AlarmManager 在息屏/轻度 Doze 下能按间隔精准唤醒并执行短时 WS 探活与 outbox 补拉。
 */
class KeepAliveAlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != ACTION_KEEPALIVE_TICK) return
        val app = context.applicationContext
        val prefs = runCatching { AppPreferences(app) }.getOrNull() ?: return
        if (!prefs.isLoggedIn()) {
            cancel(app)
            return
        }
        NotificationTrace.log("alarm", "keepalive_tick -> probe+pull")
        scheduleNext(app)
        SyncWebSocketManager.bindNotificationContext(app)
        SyncWebSocketManager.ensureConnectedAndProbe(prefs, app, reason = "alarm_tick")
        SyncWebSocketManager.pullUndeliveredOnce(prefs, "alarm_tick")
        ConnectionService.start(app)
    }

    companion object {
        const val ACTION_KEEPALIVE_TICK = "top.ponychat.webview.action.CONNECTION_KEEPALIVE_TICK"
        const val KEEPALIVE_INTERVAL_MS = 120_000L
        private const val REQUEST_CODE = 9102

        private fun buildPendingIntent(context: Context): PendingIntent {
            val intent = Intent(context.applicationContext, KeepAliveAlarmReceiver::class.java).apply {
                action = ACTION_KEEPALIVE_TICK
            }
            return PendingIntent.getBroadcast(
                context.applicationContext,
                REQUEST_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }

        fun scheduleNext(context: Context, delayMs: Long = KEEPALIVE_INTERVAL_MS) {
            val app = context.applicationContext
            val am = app.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val pi = buildPendingIntent(app)
            val triggerAt = SystemClock.elapsedRealtime() + delayMs.coerceAtLeast(15_000L)
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
                } else {
                    am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
                }
                NotificationTrace.log("alarm", "scheduled next in ${delayMs}ms")
            } catch (e: Exception) {
                DebugLog.w("KeepAliveAlarm", "scheduleNext failed: ${e.message}", e)
            }
        }

        fun cancel(context: Context) {
            val app = context.applicationContext
            val am = app.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            try {
                am.cancel(buildPendingIntent(app))
            } catch (e: Exception) {
                DebugLog.w("KeepAliveAlarm", "cancel failed: ${e.message}", e)
            }
        }
    }
}
