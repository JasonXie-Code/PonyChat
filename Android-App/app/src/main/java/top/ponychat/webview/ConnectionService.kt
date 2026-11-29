package top.ponychat.webview

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ProcessLifecycleOwner
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import top.ponychat.webview.data.api.SyncWebSocketManager
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.util.ChatEventBus
import top.ponychat.webview.util.DebugLog
import top.ponychat.webview.util.NotificationTrace
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 登录后常驻前台服务，保活 WebSocket，便于后台/锁屏时接收推送。
 *
 * 优化策略：
 * - 使用 remoteMessaging 前台服务类型（API 34+），更贴合消息通信且规避 Android 15 dataSync 6 小时时长上限；
 * - 取消无限续期 WakeLock，改为事件驱动短锁 + AlarmManager (setAndAllowWhileIdle) 兜底唤醒；
 * - 监听网络切换/丢网恢复与 Doze 退出广播，第一时间探活/重连并补拉 outbox。
 */
class ConnectionService : Service() {

    private val serviceJob = SupervisorJob()
    private val scope = CoroutineScope(serviceJob + Dispatchers.Main.immediate)
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private var screenReceiver: BroadcastReceiver? = null
    @Volatile
    private var activeNetwork: Network? = null
    private val hadNetworkLoss = AtomicBoolean(false)

    private val processObserver = LifecycleEventObserver { _, event ->
        val prefs = (application as? PonyChatApp)?.prefs ?: return@LifecycleEventObserver
        if (!prefs.isLoggedIn()) return@LifecycleEventObserver
        when (event) {
            Lifecycle.Event.ON_START -> {
                NotificationTrace.log("lifecycle", "ON_START pull+probe")
                SyncWebSocketManager.pullUndeliveredOnce(prefs, "proc_ON_START")
                SyncWebSocketManager.ensureConnectedAndProbe(prefs, applicationContext, "proc_ON_START")
            }
            // 切后台立即补拉并确保 AlarmManager 兜底已布防
            Lifecycle.Event.ON_STOP -> {
                NotificationTrace.log("lifecycle", "ON_STOP pull+arm_alarm")
                KeepAliveAlarmReceiver.scheduleNext(applicationContext)
                SyncWebSocketManager.pullUndeliveredOnce(prefs, "proc_ON_STOP")
            }
            else -> Unit
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ProcessLifecycleOwner.get().lifecycle.addObserver(processObserver)
        registerScreenAndIdleReceiver()
        registerNetworkWatcher()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val prefs = (application as PonyChatApp).prefs
        if (!prefs.isLoggedIn()) {
            KeepAliveAlarmReceiver.cancel(applicationContext)
            stopSelf()
            return START_NOT_STICKY
        }
        startForegroundCompat()
        NotificationTrace.log("conn_svc", "onStartCommand startForeground+ws_start")
        SyncWebSocketManager.bindNotificationContext(applicationContext)
        SyncWebSocketManager.start(prefs, applicationContext)
        KeepAliveAlarmReceiver.scheduleNext(applicationContext)
        // 兜底：尽快 + 稍后各拉一次（新安装首次登录时 WS 连接较慢，短延迟可显著减少「切后台无通知」）
        scope.launch(Dispatchers.IO) {
            delay(400)
            SyncWebSocketManager.pullUndeliveredOnce(prefs, "svc_delay400")
        }
        scope.launch(Dispatchers.IO) {
            delay(2500)
            SyncWebSocketManager.pullUndeliveredOnce(prefs, "svc_delay2500")
        }
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        val prefs = (application as? PonyChatApp)?.prefs ?: return
        if (!prefs.isLoggedIn()) return
        NotificationTrace.log("conn_svc", "onTaskRemoved keep ws alive")
        KeepAliveAlarmReceiver.scheduleNext(applicationContext)
        SyncWebSocketManager.ensureConnectedAndProbe(prefs, applicationContext, "task_removed")
        SyncWebSocketManager.pullUndeliveredOnce(prefs, "task_removed")
    }

    override fun onDestroy() {
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            networkCallback?.let { cm.unregisterNetworkCallback(it) }
        } catch (_: Exception) {
        }
        networkCallback = null
        activeNetwork = null
        try {
            screenReceiver?.let { unregisterReceiver(it) }
        } catch (_: Exception) {
        }
        screenReceiver = null
        ProcessLifecycleOwner.get().lifecycle.removeObserver(processObserver)
        KeepAliveAlarmReceiver.cancel(applicationContext)
        NotificationTrace.log("conn_svc", "onDestroy stop ws")
        SyncWebSocketManager.stop()
        serviceJob.cancel()
        super.onDestroy()
    }

    private fun startForegroundCompat() {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING,
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun registerNetworkWatcher() {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                val prefs = (application as? PonyChatApp)?.prefs ?: return
                if (!prefs.isLoggedIn()) return
                val previous = activeNetwork
                activeNetwork = network
                val recoveredFromLoss = hadNetworkLoss.getAndSet(false)
                val interfaceSwitched = previous != null && previous != network
                val forceReconnect = recoveredFromLoss || interfaceSwitched
                NotificationTrace.log(
                    "network",
                    "onAvailable force=$forceReconnect loss=$recoveredFromLoss switch=$interfaceSwitched",
                )
                SyncWebSocketManager.ensureConnectedAndProbe(
                    prefs,
                    applicationContext,
                    reason = if (forceReconnect) "net_switched" else "net_available",
                    forceReconnect = forceReconnect,
                )
                SyncWebSocketManager.pullUndeliveredOnce(prefs, "net_available")
                ChatEventBus.notifyNetworkAvailable()
            }

            override fun onLost(network: Network) {
                if (activeNetwork == network) {
                    activeNetwork = null
                    hadNetworkLoss.set(true)
                    NotificationTrace.log("network", "onLost active_network")
                }
            }

            override fun onCapabilitiesChanged(network: Network, networkCapabilities: NetworkCapabilities) {
                val prefs = (application as? PonyChatApp)?.prefs ?: return
                if (!prefs.isLoggedIn()) return
                val validated = networkCapabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
                if (validated && hadNetworkLoss.getAndSet(false)) {
                    activeNetwork = network
                    NotificationTrace.log("network", "onCapabilitiesChanged validated_after_loss")
                    SyncWebSocketManager.ensureConnectedAndProbe(
                        prefs,
                        applicationContext,
                        reason = "net_validated",
                        forceReconnect = true,
                    )
                    SyncWebSocketManager.pullUndeliveredOnce(prefs, "net_validated")
                    ChatEventBus.notifyNetworkAvailable()
                }
            }
        }
        networkCallback = cb
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                cm.registerDefaultNetworkCallback(cb)
            } else {
                @Suppress("DEPRECATION")
                cm.registerNetworkCallback(NetworkRequest.Builder().build(), cb)
            }
        } catch (e: Exception) {
            DebugLog.w("ConnectionService", "registerNetworkCallback: ${e.message}", e)
        }
    }

    private fun registerScreenAndIdleReceiver() {
        if (screenReceiver != null) return
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                val prefs = (application as? PonyChatApp)?.prefs ?: return
                if (!prefs.isLoggedIn()) return
                when (intent?.action) {
                    Intent.ACTION_SCREEN_OFF -> {
                        NotificationTrace.log("screen", "OFF arm_alarm+pull")
                        KeepAliveAlarmReceiver.scheduleNext(applicationContext)
                        SyncWebSocketManager.start(prefs, applicationContext)
                        SyncWebSocketManager.pullUndeliveredOnce(prefs, "screen_off")
                    }
                    Intent.ACTION_SCREEN_ON,
                    Intent.ACTION_USER_PRESENT -> {
                        NotificationTrace.log("screen", "${intent.action} probe+pull")
                        SyncWebSocketManager.ensureConnectedAndProbe(
                            prefs,
                            applicationContext,
                            reason = "screen_on",
                            forceReconnect = false,
                        )
                        SyncWebSocketManager.pullUndeliveredOnce(prefs, "screen_on")
                    }
                    PowerManager.ACTION_DEVICE_IDLE_MODE_CHANGED -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
                            val idle = pm?.isDeviceIdleMode == true
                            NotificationTrace.log("doze", "device_idle_changed isIdle=$idle")
                            if (!idle) {
                                // 退出深度 Doze 瞬间立即探活并补拉消息
                                SyncWebSocketManager.ensureConnectedAndProbe(
                                    prefs,
                                    applicationContext,
                                    reason = "doze_exit",
                                    forceReconnect = false,
                                )
                                SyncWebSocketManager.pullUndeliveredOnce(prefs, "doze_exit")
                            }
                        }
                    }
                }
            }
        }
        screenReceiver = receiver
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_USER_PRESENT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                addAction(PowerManager.ACTION_DEVICE_IDLE_MODE_CHANGED)
            }
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                @Suppress("DEPRECATION")
                registerReceiver(receiver, filter)
            }
        } catch (e: Exception) {
            screenReceiver = null
            DebugLog.w("ConnectionService", "registerScreenAndIdleReceiver: ${e.message}", e)
        }
    }

    private fun buildNotification(): Notification {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "保持在线",
                NotificationManager.IMPORTANCE_MIN
            ).apply { description = "保持与服务器同步，便于接收消息" }
            val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(ch)
        }
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pi = PendingIntent.getActivity(
            this, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(getString(R.string.app_name))
            .setContentText("保持在线同步")
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setOngoing(true)
            .setContentIntent(pi)
            .build()
    }

    companion object {
        private const val CHANNEL_ID = "ponychat_connection"
        private const val NOTIFICATION_ID = 9101

        fun start(context: Context) {
            val app = context.applicationContext
            val prefs = AppPreferences(app)
            if (!prefs.isLoggedIn()) return
            val i = Intent(app, ConnectionService::class.java)
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    app.startForegroundService(i)
                } else {
                    app.startService(i)
                }
            } catch (e: Exception) {
                // Android 12+ 后台启动前台服务受限时避免崩溃，仍保活 WS 与 Alarm 兜底
                DebugLog.w("ConnectionService", "startForegroundService blocked: ${e.message}", e)
                NotificationTrace.log("conn_svc", "start_blocked fallback_ws_only err=${e.javaClass.simpleName}")
                SyncWebSocketManager.bindNotificationContext(app)
                SyncWebSocketManager.start(prefs, app)
                KeepAliveAlarmReceiver.scheduleNext(app)
            }
        }

        fun stop(context: Context) {
            val app = context.applicationContext
            KeepAliveAlarmReceiver.cancel(app)
            try {
                app.stopService(Intent(app, ConnectionService::class.java))
            } catch (e: Exception) {
                DebugLog.w("ConnectionService", "stop: ${e.message}", e)
            }
        }
    }
}
