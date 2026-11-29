package top.ponychat.webview.data.api

import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ProcessLifecycleOwner
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import top.ponychat.webview.data.prefs.AppPreferences

data class NetworkQualityState(
    val quality: String = "unknown", // good | poor | bad | unknown
    val pingMs: Long? = null,
    val routeMode: String = "wan",
    val activeBase: String = "",
    val networkType: String = "未知",
    val lastUpdatedAt: Long = 0L
)

object NetworkQualityCenter {
    private const val TAG = "NetworkQualityCenter"
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val _state = MutableStateFlow(NetworkQualityState())
    val state: StateFlow<NetworkQualityState> = _state.asStateFlow()

    @Volatile
    private var started = false
    @Volatile
    private var prefsRef: AppPreferences? = null
    private val loopLock = Any()
    private var loopJob: Job? = null

    internal val isPollingActive: Boolean
        get() = synchronized(loopLock) { loopJob?.isActive == true }

    private val processObserver = LifecycleEventObserver { _, event ->
        when (event) {
            Lifecycle.Event.ON_START -> prefsRef?.let { startForegroundLoop(it) }
            Lifecycle.Event.ON_STOP -> stopForegroundLoop()
            else -> Unit
        }
    }

    fun start(prefs: AppPreferences) {
        prefsRef = prefs
        if (started) return
        started = true
        SmartRouteManager.init(prefs)
        val registerObserver = Runnable {
            val lifecycle = ProcessLifecycleOwner.get().lifecycle
            lifecycle.addObserver(processObserver)
            if (lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) {
                startForegroundLoop(prefs)
            }
        }
        if (Looper.myLooper() == Looper.getMainLooper()) {
            registerObserver.run()
        } else {
            Handler(Looper.getMainLooper()).post(registerObserver)
        }
    }

    internal fun setForegroundActiveForTest(active: Boolean, prefs: AppPreferences? = prefsRef) {
        if (active && prefs != null) {
            startForegroundLoop(prefs)
        } else {
            stopForegroundLoop()
        }
    }

    private fun startForegroundLoop(prefs: AppPreferences) {
        synchronized(loopLock) {
            if (loopJob?.isActive == true) return
            loopJob = scope.launch {
                while (isActive) {
                    runCatching { testNow(prefs) }
                    delay(30_000L)
                }
            }
        }
    }

    private fun stopForegroundLoop() {
        synchronized(loopLock) {
            loopJob?.cancel()
            loopJob = null
        }
    }

    suspend fun testNow(prefs: AppPreferences): NetworkQualityState {
        val startedAt = System.currentTimeMillis()
        val active = SmartRouteManager.activeBase(prefs)
        val result = runCatching {
            NetworkClient.createDirectApiService(
                baseUrl = active,
                connectTimeoutMs = 6_000L,
                readTimeoutMs = 8_000L
            ).getStatus()
        }
        val elapsed = System.currentTimeMillis() - startedAt
        val netType = "公网"
        val next = if (result.isSuccess && result.getOrNull()?.isSuccessful == true) {
            val q = when {
                elapsed < 120 -> "good"
                elapsed < 500 -> "poor"
                else -> "bad"
            }
            NetworkQualityState(
                quality = q,
                pingMs = elapsed,
                routeMode = prefs.routeMode,
                activeBase = active,
                networkType = netType,
                lastUpdatedAt = System.currentTimeMillis()
            )
        } else {
            val fallback = SmartRouteManager.onRequestFailure(prefs, active)
            if (!fallback.isNullOrBlank()) {
                Log.i(TAG, "Probe failed, switched to fallback: $fallback")
            }
            NetworkQualityState(
                quality = "bad",
                pingMs = null,
                routeMode = prefs.routeMode,
                activeBase = SmartRouteManager.activeBase(prefs),
                networkType = netType,
                lastUpdatedAt = System.currentTimeMillis()
            )
        }
        _state.value = next
        return next
    }
}
