package top.ponychat.webview.data.api

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ProcessLifecycleOwner
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject
import top.ponychat.webview.MainActivity
import top.ponychat.webview.R
import top.ponychat.webview.data.local.LocalCacheStore
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.util.ChatCompletionSource
import top.ponychat.webview.util.ChatEventBus
import top.ponychat.webview.util.DebugLog
import top.ponychat.webview.util.GalgameNotificationPreview
import top.ponychat.webview.util.NormalChatPreview
import top.ponychat.webview.util.MessageVibrationHelper
import top.ponychat.webview.util.MessageNotifyDeduper
import top.ponychat.webview.util.NotificationTrace
import top.ponychat.webview.util.RoleNotificationHelper
import androidx.core.app.NotificationManagerCompat
import com.google.gson.Gson
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import top.ponychat.webview.data.local.ChatVoiceCache
import top.ponychat.webview.data.model.MessageVoiceUpdate
import top.ponychat.webview.data.model.VoiceAudioTransfer

/**
 * 与后端 /ws/{username} 保持长连接，用于：
 *  1. 让管理控制台看到 App 用户"在线"状态
 *  2. 接收服务端推送的实时消息（角色更新、galgame 同步等）
 *
 * 使用方式：
 *   SyncWebSocketManager.start(prefs)   // 登录后调用
 *   SyncWebSocketManager.stop()         // 退出登录时调用
 */
object SyncWebSocketManager {

    private const val TAG = "SyncWS"

    /** 本会话已处理过的 outbox_id，避免 WS 补推与 HTTP 兜底重复通知 */
    private val seenOutboxIds = java.util.Collections.synchronizedSet(mutableSetOf<String>())

    /** 心跳与半开死连接快检配置（可由单测/仪器测试覆盖加速验证） */
    @Volatile
    internal var heartbeatConfig: WsHeartbeatConfig = WsHeartbeatConfig()

    /** 重连退避上限（毫秒） */
    private const val MAX_RECONNECT_DELAY_MS = 30_000L

    /** 后台事件短时唤醒锁超时（毫秒），执行完立即释放 */
    private const val EVENT_WAKE_LOCK_MS = 6_000L
    private const val PULL_WAKE_LOCK_MS = 10_000L
    private const val NOTIFY_WAKE_LOCK_MS = 3_500L

    /**
     * 每次 [nudgeReconnect] 自增。当前会话的保活循环在 [sessionEpoch] 上捕获；
     * 值变化时立即退出内层循环，避免在已被 nudge 关闭的套接字上发 ping 误报「ping failed」。
     */
    private val nudgeEpoch = AtomicInteger(0)
    @Volatile
    private var lastNudgeWallMs: Long = 0L
    private val nudgeLock = Any()
    /** 两次强制断连 nudge 至少间隔，合并短时间多次网络抖动（毫秒） */
    private const val NUDGE_MIN_INTERVAL_MS = 3_000L

    private val isSocketOpen = AtomicBoolean(false)
    private val pendingPingSentAt = AtomicLong(0L)
    private val pendingPingTimeoutMs = AtomicLong(0L)

    private val pullInFlight = AtomicBoolean(false)
    private val pullPendingAgain = AtomicBoolean(false)
    private val ioScope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    private val wakeSignalLock = Any()
    private var reconnectWakeSignal: CompletableDeferred<Unit>? = null

    private fun signalReconnectWake() {
        synchronized(wakeSignalLock) {
            reconnectWakeSignal?.complete(Unit)
            reconnectWakeSignal = null
        }
    }

    private suspend fun awaitBackoffOrWake(delayMs: Long) {
        if (delayMs <= 0L) return
        val deferred = CompletableDeferred<Unit>()
        synchronized(wakeSignalLock) {
            reconnectWakeSignal = deferred
        }
        try {
            withTimeoutOrNull(delayMs) { deferred.await() }
        } finally {
            synchronized(wakeSignalLock) {
                if (reconnectWakeSignal === deferred) {
                    reconnectWakeSignal = null
                }
            }
        }
    }

    private fun acquireShortWakeLock(ctx: Context?, tagSuffix: String, timeoutMs: Long): PowerManager.WakeLock? {
        val app = ctx?.applicationContext ?: return null
        return try {
            val pm = app.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return null
            pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PonyChat:SyncWs:$tagSuffix").apply {
                setReferenceCounted(false)
                acquire(timeoutMs)
            }
        } catch (e: Throwable) {
            DebugLog.w(TAG, "acquireShortWakeLock($tagSuffix) failed: ${e.message}", e)
            null
        }
    }

    private fun releaseShortWakeLock(lock: PowerManager.WakeLock?) {
        try {
            if (lock?.isHeld == true) lock.release()
        } catch (_: Throwable) {
        }
    }

    private fun nextBackoffMs(current: Long): Long {
        val cap = (current * 2).coerceAtMost(MAX_RECONNECT_DELAY_MS)
        val jitter = 0.8 + kotlin.random.Random.nextDouble() * 0.4
        return (cap * jitter).toLong().coerceAtLeast(1_000L)
    }

    private fun parseMessageCountValue(value: Any?): Int {
        return when (value) {
            is Number -> value.toInt()
            is String -> value.trim().toIntOrNull() ?: 0
            is JSONArray -> value.length()
            is Collection<*> -> value.size
            else -> 0
        }.coerceAtLeast(0)
    }

    private fun chatCompleteMessageCount(payload: Map<*, *>): Int {
        val explicit = parseMessageCountValue(
            payload["message_count"]
                ?: payload["bubble_count"]
                ?: payload["assistant_message_count"]
        )
        if (explicit > 0) return explicit
        return parseMessageCountValue(payload["assistant_message_ids"]).takeIf { it > 0 } ?: 1
    }

    private fun chatCompleteMessageCount(json: JSONObject): Int {
        val explicit = parseMessageCountValue(
            json.opt("message_count")
                ?: json.opt("bubble_count")
                ?: json.opt("assistant_message_count")
        )
        if (explicit > 0) return explicit
        return parseMessageCountValue(json.opt("assistant_message_ids")).takeIf { it > 0 } ?: 1
    }

    private var scope: CoroutineScope? = null
    private var ws: WebSocket? = null
    private val running = AtomicBoolean(false)
    private var currentPrefs: AppPreferences? = null
    private var appContext: Context? = null
    private val gson = Gson()
    @Volatile
    private var activeChatPayload: String? = null
    @Volatile
    private var activeCharacterId: String? = null
    @Volatile
    private var activeMode: String? = null
    @Volatile
    private var activeConversationId: String? = null

    private val _messageUpdateFlow = MutableSharedFlow<MessageVoiceUpdate>(extraBufferCapacity = 16)
    val messageUpdateFlow: SharedFlow<MessageVoiceUpdate> = _messageUpdateFlow.asSharedFlow()

    /**
     * 尽早设置 [appContext]，避免登录后、前台服务 [onStartCommand] 尚未执行时调用
     * [pullUndeliveredOnce] 导致无法弹出角色消息系统通知。
     */
    fun bindNotificationContext(context: Context) {
        appContext = context.applicationContext
        NotificationTrace.log("bind_ctx", "appContext set")
    }

    /**
     * 登录后启动，传入 prefs 用于读取 username 和 baseUrl；context 用于发送系统通知。
     * [force] 为 true 时总是取消并重连（内部或排障用）；默认在同一会话且保活协程仍在跑时直接返回，
     * 避免 [ConnectionService.onStartCommand] 等重复进入时误杀已有 WebSocket。
     */
    fun start(prefs: AppPreferences, context: Context? = null, force: Boolean = false) {
        if (!prefs.isLoggedIn()) {
            NotificationTrace.log("ws_start", "skip not_logged_in")
            return
        }
        if (context != null) appContext = context.applicationContext

        val sameSession = !force &&
            running.get() &&
            scope?.isActive == true &&
            currentPrefs?.username == prefs.username &&
            currentPrefs?.effectiveApiBase() == prefs.effectiveApiBase()

        if (sameSession) {
            NotificationTrace.log("ws_start", "skip_already_running user=${prefs.username}")
            return
        }

        currentPrefs = prefs
        running.set(true)
        scope?.cancel()
        scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
        NotificationTrace.log("ws_start", "user=${prefs.username} hasCtx=${appContext != null} force=$force")
        scope!!.launch { connectLoop() }
    }

    /** 退出登录时停止 */
    fun stop() {
        running.set(false)
        isSocketOpen.set(false)
        pendingPingSentAt.set(0L)
        pendingPingTimeoutMs.set(0L)
        signalReconnectWake()
        ws?.close(1000, "logout")
        ws = null
        scope?.cancel()
        scope = null
        currentPrefs = null
        appContext = null
        activeChatPayload = null
        seenOutboxIds.clear()
        MessageNotifyDeduper.clear()
        NotificationTrace.log("ws_stop", "cleared")
        Log.i(TAG, "stopped")
    }

    fun setActiveChat(characterId: String, mode: String, conversationId: String?) {
        val cid = characterId.trim()
        val conv = conversationId?.trim().orEmpty()
        if (cid.isBlank() || conv.isBlank()) {
            clearActiveChat(characterId, mode, conversationId)
            return
        }
        val payload = JSONObject()
            .put("type", "active_chat")
            .put("character_id", cid)
            .put("mode", mode.ifBlank { "normal" })
            .put("conversation_id", conv)
            .toString()
        activeChatPayload = payload
        activeCharacterId = cid
        activeMode = mode.ifBlank { "normal" }
        activeConversationId = conv
        ws?.send(payload)
    }

    fun clearActiveChat(characterId: String? = null, mode: String? = null, conversationId: String? = null) {
        activeChatPayload = null
        activeCharacterId = null
        activeMode = null
        activeConversationId = null
        val payload = JSONObject().put("type", "chat_inactive")
        characterId?.trim()?.takeIf { it.isNotBlank() }?.let { payload.put("character_id", it) }
        mode?.trim()?.takeIf { it.isNotBlank() }?.let { payload.put("mode", it) }
        conversationId?.trim()?.takeIf { it.isNotBlank() }?.let { payload.put("conversation_id", it) }
        ws?.send(payload.toString())
    }

    private fun chatCompleteTsFromPayload(payload: Map<*, *>): Long {
        val n = payload["completed_at_ms"] ?: return System.currentTimeMillis()
        val v = (n as? Number)?.toLong() ?: n.toString().toLongOrNull() ?: 0L
        return v.takeIf { it > 0L } ?: System.currentTimeMillis()
    }

    private fun chatCompleteTsFromJson(json: JSONObject): Long {
        val v = json.optLong("completed_at_ms", 0L)
        return v.takeIf { it > 0L } ?: System.currentTimeMillis()
    }

    private fun recordChatCompleteListPreview(
        prefs: AppPreferences,
        characterId: String,
        mode: String,
        preview: String,
        timestamp: Long,
        messageId: String,
        conversationId: String?,
    ) {
        if (characterId.isBlank()) return
        val text = GalgameNotificationPreview.stripMarkdownForListPreview(preview)
        if (mode == "normal") {
            prefs.setNormalSyncedChatPreview(characterId, NormalChatPreview(text, timestamp, messageId, conversationId))
        } else {
            prefs.setModeLastChatSnippet(characterId, mode, text)
        }
    }

    private fun emitVoiceUpdateFromChatCompletePayload(payload: Map<*, *>) {
        if (payload["voice_state"] == null && payload["voiceState"] == null) return
        runCatching {
            emitVoiceUpdateFromChatCompleteJson(JSONObject(gson.toJson(payload)))
        }.onFailure {
            Log.d(TAG, "chat_complete voice payload parse failed: ${it.message}")
        }
    }

    private fun emitVoiceUpdateFromChatCompleteJson(json: JSONObject) {
        val messageId = json.optString("message_id", "").trim()
        if (messageId.isBlank()) return
        val voiceObj = json.optJSONObject("voice_state") ?: json.optJSONObject("voiceState") ?: return
        val patch = JSONObject(voiceObj.toString())
        val audioObj = json.optJSONObject("audio_transfer") ?: json.optJSONObject("audioTransfer")
        val characterId = json.optString("character_id", "").trim()
        val conversationId = json.optString("conversation_id", "").trim()
        val cacheKey = voiceObj.optString("voice_cache_key", "").trim().ifBlank { null }
            ?: voiceObj.optString("voiceCacheKey", "").trim().ifBlank { null }
        if (audioObj != null) {
            val ctx = appContext
            val transfer = runCatching {
                gson.fromJson(audioObj.toString(), VoiceAudioTransfer::class.java)
            }.getOrNull()
            val cached = if (ctx != null && cacheKey != null && transfer != null) {
                ChatVoiceCache.save(ctx, cacheKey, transfer)
            } else {
                null
            }
            if (cached != null) {
                patch.put("local_file", cached.localFile)
                patch.put("duration_ms", cached.durationMs)
                patch.put("waveform", JSONArray().apply {
                    cached.waveform.forEach { put(it.toDouble()) }
                })
                if (cacheKey != null) {
                    ackCachedVoiceAudio(characterId, conversationId, messageId, cacheKey)
                }
            } else {
                patch.put("audio_transfer", audioObj)
            }
        }
        val updateJson = JSONObject()
            .put("character_id", characterId)
            .put("conversation_id", conversationId)
            .put("message_id", messageId)
            .put("updated_at_ms", chatCompleteTsFromJson(json))
            .put("patch", patch)
        val update = gson.fromJson(updateJson.toString(), MessageVoiceUpdate::class.java)
        if (!update.messageId.isNullOrBlank()) {
            _messageUpdateFlow.tryEmit(update)
        }
    }

    private fun ackCachedVoiceAudio(
        characterId: String,
        conversationId: String,
        messageId: String,
        voiceCacheKey: String,
    ) {
        val prefs = currentPrefs ?: return
        if (prefs.username.isBlank() || characterId.isBlank() || conversationId.isBlank() || messageId.isBlank()) return
        val runner = scope ?: CoroutineScope(Dispatchers.IO + SupervisorJob())
        runner.launch {
            runCatching {
                NetworkClient.createApiService(prefs).ackMessageVoiceAudio(
                    mapOf(
                        "username" to prefs.username,
                        "character_id" to characterId,
                        "conversation_id" to conversationId,
                        "message_id" to messageId,
                        "voice_cache_key" to voiceCacheKey,
                    )
                )
            }.onFailure {
                Log.d(TAG, "voice audio ack failed: ${it.message}")
            }
        }
    }

    private fun tryConsumeOutbox(id: String): Boolean {
        if (id.isBlank()) return true
        synchronized(seenOutboxIds) {
            if (seenOutboxIds.contains(id)) return false
            seenOutboxIds.add(id)
            return true
        }
    }

    private fun sendWsAck(outboxId: String) {
        if (outboxId.isBlank()) return
        try {
            val j = JSONObject()
            j.put("type", "msg_ack")
            val arr = JSONArray()
            arr.put(outboxId)
            j.put("outbox_ids", arr)
            ws?.send(j.toString())
        } catch (e: Exception) {
            Log.d(TAG, "sendWsAck failed: ${e.message}")
        }
    }

    private fun notificationTitleFromPayload(
        context: Context,
        payload: Map<*, *>,
        characterId: String,
    ): String {
        val direct = listOf("character_name", "characterName", "display_name", "displayName", "name")
            .firstNotNullOfOrNull { key -> payload[key]?.toString()?.trim()?.takeIf { it.isNotBlank() } }
        return resolveCharacterNotificationTitle(context, characterId, direct)
    }

    private fun notificationTitleFromJson(
        context: Context,
        json: JSONObject,
        characterId: String,
    ): String {
        val direct = listOf("character_name", "characterName", "display_name", "displayName", "name")
            .firstNotNullOfOrNull { key -> json.optString(key, "").trim().takeIf { it.isNotBlank() } }
        return resolveCharacterNotificationTitle(context, characterId, direct)
    }

    private fun conversationIdFromPayload(payload: Map<*, *>): String? {
        return listOf("conversation_id", "conversationId", "conversation")
            .firstNotNullOfOrNull { key ->
                payload[key]?.toString()?.trim()?.takeIf { it.isNotBlank() }
            }
    }

    private fun conversationIdFromJson(json: JSONObject): String? {
        return listOf("conversation_id", "conversationId", "conversation")
            .firstNotNullOfOrNull { key ->
                json.optString(key, "").trim().takeIf { it.isNotBlank() }
            }
    }

    private fun resolveCharacterNotificationTitle(
        context: Context,
        characterId: String,
        explicitName: String? = null,
    ): String {
        explicitName?.trim()?.takeIf { it.isNotBlank() }?.let { return it }
        val ctx = context.applicationContext
        val prefs = currentPrefs ?: AppPreferences(ctx)
        val username = prefs.username.trim()
        if (username.isNotBlank() && characterId.isNotBlank()) {
            runCatching {
                LocalCacheStore(ctx).loadCharacters(username)
                    .firstOrNull { it.id == characterId || it.stableId() == characterId }
                    ?.displayName()
                    ?.trim()
                    ?.takeIf { it.isNotBlank() }
            }.getOrNull()?.let { return it }
        }
        return characterId.ifBlank { "角色" }
    }

    private fun isCurrentActiveChat(characterId: String, mode: String, conversationId: String?): Boolean {
        val cid = characterId.trim()
        if (cid.isBlank()) return false
        val md = mode.ifBlank { "normal" }.trim()
        if (activeCharacterId != cid || activeMode != md) return false
        val activeConv = activeConversationId?.trim().orEmpty()
        val incomingConv = conversationId?.trim().orEmpty()
        if (activeConv.isNotBlank() && incomingConv.isNotBlank() && activeConv != incomingConv) return false
        return ProcessLifecycleOwner.get().lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)
    }

    /**
     * HTTP 兜底：拉取未送达 outbox，展示后批量 ACK（由 ConnectionService / 生命周期 / 网络恢复调用）。
     * 合并并发调用，并用短时唤醒锁保证后台拉取与发通知不被 CPU 休眠截断。
     */
    @Suppress("UNCHECKED_CAST")
    fun pullUndeliveredOnce(prefs: AppPreferences, trigger: String = "unspecified") {
        if (!prefs.isLoggedIn()) {
            NotificationTrace.log("pull_skip", "trigger=$trigger reason=not_logged_in")
            return
        }
        if (!pullInFlight.compareAndSet(false, true)) {
            pullPendingAgain.set(true)
            NotificationTrace.log("pull_coalesce", "trigger=$trigger queued_after_inflight")
            return
        }
        NotificationTrace.log("pull_begin", "trigger=$trigger user=${prefs.username}")
        ioScope.launch {
            var currentTrigger = trigger
            val lock = acquireShortWakeLock(appContext, "pull", PULL_WAKE_LOCK_MS)
            try {
                while (true) {
                    pullPendingAgain.set(false)
                    runPullUndeliveredPass(prefs, currentTrigger)
                    if (!pullPendingAgain.compareAndSet(true, false) || !prefs.isLoggedIn()) {
                        break
                    }
                    currentTrigger = "${trigger}_trailing"
                }
            } finally {
                pullInFlight.set(false)
                releaseShortWakeLock(lock)
            }
        }
    }

    @Suppress("UNCHECKED_CAST")
    private suspend fun runPullUndeliveredPass(prefs: AppPreferences, trigger: String) {
        try {
            val api = NetworkClient.createApiService(prefs)
            val resp = api.getUndeliveredMessages()
            if (!resp.isSuccessful) {
                NotificationTrace.log("pull_http", "trigger=$trigger code=${resp.code()}")
                return
            }
            val body = resp.body() ?: run {
                NotificationTrace.log("pull_http", "trigger=$trigger empty_body")
                return
            }
            val list = body["messages"] as? List<*> ?: run {
                NotificationTrace.log("pull_http", "trigger=$trigger no_messages_key")
                return
            }
            NotificationTrace.log("pull_batch", "trigger=$trigger msg_count=${list.size}")
            val toAck = mutableListOf<String>()
            for (item in list) {
                val m = item as? Map<*, *> ?: continue
                val oid = m["outbox_id"]?.toString()?.trim().orEmpty()
                if (oid.isNotBlank() && !tryConsumeOutbox(oid)) {
                    NotificationTrace.log("pull_dup", "trigger=$trigger outbox_id=$oid skip_duplicate")
                    continue
                }
                val msgType = m["msg_type"]?.toString().orEmpty()
                val payload = m["payload"] as? Map<*, *> ?: emptyMap<String, Any>()
                if (msgType == "provider_notice") {
                    ProviderServiceNotice.receive(appContext, payload["incident_id"]?.toString().orEmpty(),
                        payload["state"]?.toString().orEmpty(), (payload["timestamp"] as? Number)?.toLong() ?: 0L,
                        payload["message"]?.toString().orEmpty())
                }
                if (msgType == "chat_complete") {
                    NotificationTrace.log("pull_item", "trigger=$trigger chat_complete oid=$oid char=${payload["character_id"]}")
                    val previewRaw = payload["preview"]?.toString().orEmpty()
                    val characterId = payload["character_id"]?.toString().orEmpty()
                    val mode = payload["mode"]?.toString()?.ifBlank { "normal" } ?: "normal"
                    val sceneMap = GalgameNotificationPreview.normalizeSceneMap(payload["scene"])
                    val scoreReason = payload["score_delta_reason"]?.toString()?.trim()?.ifBlank { null }
                    val preview = GalgameNotificationPreview.resolveForChatComplete(mode, previewRaw, sceneMap, scoreReason)
                    val messageId = payload["message_id"]?.toString()?.trim().orEmpty()
                    emitVoiceUpdateFromChatCompletePayload(payload)
                    val ts = chatCompleteTsFromPayload(payload)
                    val conversationId = conversationIdFromPayload(payload)
                    val messageCount = if (mode.startsWith("galgame")) 1 else chatCompleteMessageCount(payload)
                    val skipDup = characterId.isNotBlank() &&
                        !MessageNotifyDeduper.markIfFirst(
                            "pull",
                            "chat_complete",
                            oid.ifBlank { null },
                            messageId.ifBlank { null },
                        )
                    if (skipDup) {
                        NotificationTrace.log("pull_dup", "trigger=$trigger chat_complete deduped oid=$oid")
                    } else {
                        recordChatCompleteListPreview(prefs, characterId, mode, preview, ts, messageId, conversationId)
                        // 与前台 [ChatViewModel.emitForegroundChatCompleted] 使用同一 message_id，避免与 outbox_id 不一致导致未读 +2
                        ChatEventBus.notifyCompleted(
                            characterId,
                            mode,
                            ts,
                            ChatCompletionSource.HTTP_PULL,
                            messageId.ifBlank { oid }.ifBlank { null },
                            messageCount = messageCount,
                            messageId = messageId.ifBlank { null },
                            conversationId = conversationId,
                        )
                        showChatCompleteNotification(
                            appContext?.let { notificationTitleFromPayload(it, payload, characterId) }
                                ?: characterId.ifBlank { "角色" },
                            preview,
                            characterId,
                            mode,
                            messageId.ifBlank { null },
                            oid.ifBlank { null },
                            conversationId = conversationId,
                            notificationCount = messageCount,
                        )
                    }
                }
                if (oid.isNotBlank()) toAck.add(oid)
            }
            if (toAck.isNotEmpty()) {
                api.ackOutbox(mapOf("outbox_ids" to toAck))
                NotificationTrace.log("pull_ack", "trigger=$trigger count=${toAck.size}")
            } else {
                NotificationTrace.log("pull_done", "trigger=$trigger nothing_to_ack")
            }
        } catch (e: Exception) {
            NotificationTrace.log("pull_err", "trigger=$trigger ${e.message}")
            Log.w(TAG, "pullUndelivered: ${e.message}")
        }
    }

    private suspend fun connectLoop() {
        var delayMs = 1_000L
        var connectAttempt = 0
        while (running.get()) {
            val prefs = currentPrefs ?: break
            val username = prefs.username
            if (username.isBlank()) break
            val wsUrl = buildWsUrl(prefs, username)
            if (wsUrl == null) {
                Log.w(TAG, "no valid base url, retry later")
                NotificationTrace.log("ws_connect_skip", "reason=no_url user=$username")
                awaitBackoffOrWake(10_000L)
                continue
            }
            connectAttempt++
            NotificationTrace.log("ws_connect_try", "attempt=$connectAttempt url=$wsUrl nudgeEp=${nudgeEpoch.get()}")

            val connected = CompletableDeferred<Boolean>()
            val lastRxAt = AtomicLong(SystemClock.elapsedRealtime())
            val socketClosed = AtomicBoolean(false)
            isSocketOpen.set(false)
            pendingPingSentAt.set(0L)
            pendingPingTimeoutMs.set(0L)

            val client = NetworkClient.createTrustAllClient(
                connectTimeoutSec = 15,
                readTimeoutSec = 90,
                writeTimeoutSec = 15,
                // 由下文基于 elapsedRealtime 的应用层 ping/pong 统一负责保活与快检，避免双份心跳重复唤醒射频
                pingIntervalSec = 0
            )
            val request = Request.Builder().url(wsUrl).build()

            ws = client.newWebSocket(request, object : WebSocketListener() {
                override fun onOpen(webSocket: WebSocket, response: Response) {
                    val code = response.code
                    val proto = response.protocol
                    Log.i(TAG, "connected: $wsUrl")
                    lastRxAt.set(SystemClock.elapsedRealtime())
                    pendingPingSentAt.set(0L)
                    pendingPingTimeoutMs.set(0L)
                    isSocketOpen.set(true)
                    delayMs = 1_000L
                    connected.complete(true)
                    NotificationTrace.log("ws_open", "code=$code protocol=$proto url=$wsUrl")
                    activeChatPayload?.let { webSocket.send(it) }
                    // 连接一建立即 HTTP 补拉：新安装时 WS 晚于首条回复完成，防漏通知与未读
                    currentPrefs?.let { pullUndeliveredOnce(it, "ws_onOpen") }
                    ChatEventBus.notifyNetworkAvailable()
                }

                override fun onMessage(webSocket: WebSocket, text: String) {
                    lastRxAt.set(SystemClock.elapsedRealtime())
                    pendingPingSentAt.set(0L)
                    pendingPingTimeoutMs.set(0L)
                    if (text == "ping") {
                        webSocket.send("pong")
                        return
                    }
                    // 服务端对客户端 ping 的文本回应；勿当 JSON 解析（否则会 handleServerMessage failed）
                    if (text == "pong") return
                    val lock = acquireShortWakeLock(appContext, "msg", EVENT_WAKE_LOCK_MS)
                    try {
                        handleServerMessage(text, webSocket)
                    } finally {
                        releaseShortWakeLock(lock)
                    }
                }

                override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                    isSocketOpen.set(false)
                    pendingPingSentAt.set(0L)
                    socketClosed.set(true)
                    webSocket.close(code, reason)
                }

                override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                    isSocketOpen.set(false)
                    pendingPingSentAt.set(0L)
                    socketClosed.set(true)
                    Log.i(TAG, "closed code=$code reason=$reason")
                    if (!connected.isCompleted) connected.complete(false)
                    NotificationTrace.log("ws_closed", "code=$code reason=${reason.ifBlank { "(empty)" }} url=$wsUrl")
                }

                override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                    isSocketOpen.set(false)
                    pendingPingSentAt.set(0L)
                    socketClosed.set(true)
                    val http = response?.code
                    Log.w(TAG, "failure: ${t.message} http=$http", t)
                    if (!connected.isCompleted) connected.complete(false)
                    NotificationTrace.log("ws_fail", "http=$http ex=${t.javaClass.simpleName} msg=${t.message}")
                }
            })

            val ok = withTimeoutOrNull(20_000L) { connected.await() } ?: false
            if (!ok || !running.get()) {
                isSocketOpen.set(false)
                ws?.cancel()
                ws = null
                if (!running.get()) break
                NotificationTrace.log("ws_handshake_fail", "ok=$ok open_timeout_or_failed backoff=${delayMs}ms")
                Log.i(TAG, "reconnect in ${delayMs}ms")
                awaitBackoffOrWake(delayMs)
                delayMs = nextBackoffMs(delayMs)
                continue
            }

            // 与本次 TCP 建连绑定的 nudge 世代：nudge 自增后与此不等则立刻退出，不发 ping
            val sessionEpoch = nudgeEpoch.get()
            var loopExit: String? = null
            try {
                var tick = 0
                while (running.get()) {
                    val pollIntervalMs = if (pendingPingSentAt.get() > 0L) 500L else 1_000L
                    delay(pollIntervalMs)
                    if (!running.get()) {
                        loopExit = "stop_running"
                        break
                    }
                    if (nudgeEpoch.get() != sessionEpoch) {
                        loopExit = "nudge_epoch"
                        NotificationTrace.log("ws_loop_exit", "reason=$loopExit sessionEp=$sessionEpoch nowEp=${nudgeEpoch.get()}")
                        break
                    }
                    if (socketClosed.get()) {
                        loopExit = "socket_closed"
                        break
                    }
                    val now = SystemClock.elapsedRealtime()
                    val cfg = heartbeatConfig
                    val idle = (now - lastRxAt.get()).coerceAtLeast(0L)
                    if (tick % 30 == 0 && tick > 0) {
                        NotificationTrace.log("ws_tick", "idle_ms=$idle url=$wsUrl ep=$sessionEpoch")
                    }
                    tick++
                    when (
                        WsHeartbeatPolicy.evaluate(
                            nowElapsedMs = now,
                            lastRxElapsedMs = lastRxAt.get(),
                            pendingPingSentAtMs = pendingPingSentAt.get(),
                            pendingPingTimeoutMs = pendingPingTimeoutMs.get(),
                            config = cfg,
                        )
                    ) {
                        WsHeartbeatAction.NONE -> Unit
                        WsHeartbeatAction.DISCONNECT_RX_IDLE -> {
                            loopExit = "rx_idle"
                            Log.w(TAG, "rx idle timeout, reconnecting idleMs=$idle")
                            NotificationTrace.log("ws_loop_exit", "reason=$loopExit idleMs=$idle")
                            break
                        }
                        WsHeartbeatAction.DISCONNECT_PING_TIMEOUT -> {
                            val waitMs = (now - pendingPingSentAt.get()).coerceAtLeast(0L)
                            loopExit = "ping_timeout"
                            Log.w(TAG, "ping response timeout, reconnecting waitMs=$waitMs")
                            NotificationTrace.log("ws_loop_exit", "reason=$loopExit waitMs=$waitMs")
                            break
                        }
                        WsHeartbeatAction.SEND_PING -> {
                            if (nudgeEpoch.get() != sessionEpoch) {
                                loopExit = "nudge_epoch_before_ping"
                                NotificationTrace.log("ws_loop_exit", "reason=$loopExit")
                                break
                            }
                            pendingPingSentAt.set(now)
                            pendingPingTimeoutMs.set(cfg.pingResponseTimeoutMs)
                            val sent = ws?.send("ping") ?: false
                            if (!sent) {
                                pendingPingSentAt.set(0L)
                                loopExit = "ping_send_failed"
                                Log.w(TAG, "ping send returned false, reconnecting (socket likely closed)")
                                NotificationTrace.log("ws_loop_exit", "reason=$loopExit ep=$sessionEpoch")
                                break
                            }
                            // Enqueueing a ping does not prove the downlink is alive.
                            // Only onOpen/onMessage advance lastRxAt and clear pendingPingSentAt.
                            NotificationTrace.log("ws_ping_out", "ok=true ep=$sessionEpoch timeoutMs=${cfg.pingResponseTimeoutMs}")
                        }
                    }
                }
            } catch (e: CancellationException) {
                throw e
            }

            isSocketOpen.set(false)
            pendingPingSentAt.set(0L)
            pendingPingTimeoutMs.set(0L)

            if (loopExit == "nudge_epoch" || loopExit == "nudge_epoch_before_ping") {
                // nudge 已或即将关闭，不再二次 close，避免与正常重连竟态
                ws = null
                if (!running.get()) break
                NotificationTrace.log("ws_reconnect", "after=$loopExit delay=300ms")
                awaitBackoffOrWake(300L)
                delayMs = 1_000L
                continue
            }

            if (loopExit == "stop_running") {
                ws = null
                break
            }

            try {
                ws?.cancel()
            } catch (_: Exception) { }
            ws = null
            if (!running.get()) break
            if (
                loopExit == "ping_timeout" ||
                loopExit == "ping_send_failed" ||
                loopExit == "rx_idle" ||
                loopExit == "socket_closed"
            ) {
                delayMs = 500L
            }
            NotificationTrace.log("ws_reconnect", "after=${loopExit ?: "unknown"} backoff=${delayMs}ms")
            Log.i(TAG, "reconnect backoff ${delayMs}ms exit=$loopExit")
            awaitBackoffOrWake(delayMs)
            delayMs = nextBackoffMs(delayMs)
        }
        isSocketOpen.set(false)
        Log.i(TAG, "connectLoop exited")
        NotificationTrace.log("ws_connect_loop_end", "running=${running.get()}")
    }

    /**
     * 智能探活或重连：
     * - 若当前未建立连接（或在退避等待中），立即唤醒重连循环；
     * - 若已建立连接且 [forceReconnect] 为 false，优先发送即时 `"ping"` 并在短超时内校验回包，避免误杀健康连接；
     * - 若 [forceReconnect] 为 true（例如网络切换/网卡变化），直接断开旧 socket 立即重连。
     */
    fun probeOrReconnect(reason: String = "probe", forceReconnect: Boolean = false) {
        if (!running.get()) return
        if (forceReconnect) {
            nudgeReconnect()
            return
        }
        val socket = ws
        if (!isSocketOpen.get() || socket == null) {
            NotificationTrace.log("ws_probe", "reason=$reason not_open -> wake_backoff")
            signalReconnectWake()
            return
        }
        val cfg = heartbeatConfig
        if (pendingPingSentAt.get() > 0L) {
            // 已有在途 ping，收紧其超时到 probeResponseTimeoutMs 以加快断线感知
            val curTimeout = pendingPingTimeoutMs.get()
            if (curTimeout == 0L || curTimeout > cfg.probeResponseTimeoutMs) {
                pendingPingTimeoutMs.set(cfg.probeResponseTimeoutMs)
            }
            NotificationTrace.log("ws_probe", "reason=$reason ping_already_inflight tighten=${cfg.probeResponseTimeoutMs}ms")
            return
        }
        val now = SystemClock.elapsedRealtime()
        pendingPingSentAt.set(now)
        pendingPingTimeoutMs.set(cfg.probeResponseTimeoutMs)
        val sent = runCatching { socket.send("ping") }.getOrDefault(false)
        if (!sent) {
            pendingPingSentAt.set(0L)
            NotificationTrace.log("ws_probe", "reason=$reason send_failed -> nudge")
            nudgeReconnect()
        } else {
            NotificationTrace.log("ws_probe", "reason=$reason fast_ping_sent timeoutMs=${cfg.probeResponseTimeoutMs}")
        }
    }

    /** 确保 WebSocket 已启动，并在已运行时立即做一次探活或唤醒退避重连。 */
    fun ensureConnectedAndProbe(
        prefs: AppPreferences,
        context: Context? = null,
        reason: String = "ensure",
        forceReconnect: Boolean = false,
    ) {
        if (!prefs.isLoggedIn()) return
        if (context != null) appContext = context.applicationContext
        val alreadyRunning = running.get() &&
            scope?.isActive == true &&
            currentPrefs?.username == prefs.username &&
            currentPrefs?.effectiveApiBase() == prefs.effectiveApiBase()
        if (!alreadyRunning) {
            start(prefs, context)
            return
        }
        probeOrReconnect(reason = reason, forceReconnect = forceReconnect)
    }

    /** 网络切换或明确需要重建连接时调用：唤醒退避等待并断开旧套接字尽快重连。 */
    fun nudgeReconnect() {
        val s = scope ?: return
        if (!running.get()) return
        // 如果当前正处于退避睡眠（ws == null），直接唤醒即可，不走防抖
        if (!isSocketOpen.get() || ws == null) {
            NotificationTrace.log("ws_nudge", "wake_backoff_only")
            signalReconnectWake()
            return
        }
        val now = System.currentTimeMillis()
        val ep = synchronized(nudgeLock) {
            if (now - lastNudgeWallMs < NUDGE_MIN_INTERVAL_MS) {
                NotificationTrace.log("ws_nudge", "debounced ageMs=${now - lastNudgeWallMs} min=$NUDGE_MIN_INTERVAL_MS")
                return
            }
            lastNudgeWallMs = now
            nudgeEpoch.incrementAndGet()
        }
        signalReconnectWake()
        NotificationTrace.log("ws_nudge", "epoch=$ep close_pending")
        s.launch(Dispatchers.IO) {
            try {
                ws?.close(1001, "nudge")
            } catch (e: Exception) {
                NotificationTrace.log("ws_nudge", "close_err=${e.message}")
            }
        }
    }

    /** 处理服务端推送的 JSON 消息 */
    private fun handleServerMessage(text: String, receivingSocket: WebSocket) {
        try {
            val json = JSONObject(text)
            val t = json.optString("type", "?")
            NotificationTrace.log("ws_frame", "type=$t len=${text.length}")
            when (t) {
                "provider_notice" -> {
                    if (receivingSocket !== ws) return
                    ProviderServiceNotice.receive(appContext, json.optString("incident_id"),
                        json.optString("state"), json.optLong("timestamp"), json.optString("message"))
                    json.optString("outbox_id").takeIf { it.isNotBlank() }?.let { sendWsAck(it) }
                }
                "history_image_request" -> {
                    if (receivingSocket !== ws) return
                    val context = appContext ?: return
                    val username = currentPrefs?.username ?: return
                    scope?.launch(Dispatchers.IO) {
                        if (receivingSocket === ws) HistoryImageResponder.respond(context, json, receivingSocket, username)
                    }
                }
                "force_logout" -> {
                    val reason = json.optString("reason", "logged_in_elsewhere")
                    // Stale-socket 守卫：nudge 重连时，服务端会对旧连接推送 force_logout。
                    // 此时 connectLoop 已将 ws 更新为新 socket（或 null），旧 socket 的回调
                    // 不应触发真实登出，否则就是「同一设备重进 App 被误判重复登录」。
                    // 只有当消息来自当前活跃 socket 时，才视为真实的新登录踢出。
                    if (receivingSocket !== ws) {
                        NotificationTrace.log("ws_force_logout_stale", "reason=$reason stale_socket=true")
                        Log.d(TAG, "忽略旧连接上的 force_logout（stale socket），不触发登出: reason=$reason")
                        return
                    }
                    Log.w(TAG, "收到强制登出指令: reason=$reason")
                    val prefs = currentPrefs
                    if (prefs != null) {
                        prefs.logout()
                    }
                    // 停止 WS 重连循环
                    running.set(false)
                    ws?.cancel()
                    ws = null
                    scope?.cancel()
                    scope = null
                    // 通知 UI 跳转到登录页
                    AuthEventBus.emitForceLogout(reason)
                }
                "chat_complete" -> {
                    val prefs = currentPrefs ?: return
                    val outboxId = json.optString("outbox_id", "")
                    if (outboxId.isNotBlank() && !tryConsumeOutbox(outboxId)) {
                        NotificationTrace.log("ws_dup", "chat_complete outbox=$outboxId already_seen")
                        sendWsAck(outboxId)
                        return
                    }
                    NotificationTrace.log("ws_chat_done", "char=${json.optString("character_id")} mode=${json.optString("mode")} outbox=$outboxId")
                    val previewRaw = json.optString("preview", "")
                    val characterId = json.optString("character_id", "")
                    val mode = json.optString("mode", "normal").ifBlank { "normal" }
                    val scoreReason = json.optString("score_delta_reason", "").trim().ifBlank { null }
                    val preview = GalgameNotificationPreview.resolveForChatCompleteJson(
                        mode,
                        previewRaw,
                        json.optJSONObject("scene"),
                        scoreReason,
                    )
                    val messageId = json.optString("message_id", "").trim()
                    val ts = chatCompleteTsFromJson(json)
                    val conversationId = conversationIdFromJson(json)
                    emitVoiceUpdateFromChatCompleteJson(json)
                    val messageCount = if (mode.startsWith("galgame")) 1 else chatCompleteMessageCount(json)
                    if (characterId.isNotBlank()) {
                        if (!MessageNotifyDeduper.markIfFirst(
                                "ws",
                                "chat_complete",
                                outboxId.ifBlank { null },
                                messageId.ifBlank { null },
                            )
                        ) {
                            NotificationTrace.log("ws_dup", "chat_complete deduped (cross-channel or replay)")
                            if (outboxId.isNotBlank()) sendWsAck(outboxId)
                            return
                        }
                    }
                    recordChatCompleteListPreview(prefs, characterId, mode, preview, ts, messageId, conversationId)
                    ChatEventBus.notifyCompleted(
                        characterId,
                        mode,
                        ts,
                        ChatCompletionSource.WS,
                        messageId.ifBlank { outboxId }.ifBlank { null },
                        messageCount = messageCount,
                        messageId = messageId.ifBlank { null },
                        conversationId = conversationId,
                    )
                    showChatCompleteNotification(
                        appContext?.let { notificationTitleFromJson(it, json, characterId) }
                            ?: characterId.ifBlank { "角色" },
                        preview,
                        characterId,
                        mode,
                        messageId.ifBlank { null },
                        outboxId.ifBlank { null },
                        conversationId = conversationId,
                        notificationCount = messageCount,
                    )
                    if (outboxId.isNotBlank()) sendWsAck(outboxId)
                }
                "message_updated" -> {
                    val update = gson.fromJson(text, MessageVoiceUpdate::class.java)
                    if (!update.messageId.isNullOrBlank()) {
                        _messageUpdateFlow.tryEmit(update)
                    }
                }
            }
        } catch (e: Exception) {
            Log.d(TAG, "handleServerMessage failed: ${e.message}")
        }
    }

    /** 与角色列表第二行一致的去 MD/HTML，再截断为 10 字 + 省略号（系统通知栏宽度有限）。 */
    private fun stripNotificationPreview(text: String): String {
        val clean = GalgameNotificationPreview.stripMarkdownForListPreview(text)
        return if (clean.length > 10) "${clean.take(10)}…" else clean
    }

    /** AI 回复已写入会话后的提醒（后台/锁屏时可见） */
    private fun showChatCompleteNotification(
        title: String,
        preview: String,
        characterId: String,
        mode: String = "normal",
        messageId: String? = null,
        outboxId: String? = null,
        conversationId: String? = null,
        notificationCount: Int = 1,
    ) {
        val ctx = appContext ?: run {
            NotificationTrace.log("notify_skip", "chat_complete no_appContext char=$characterId")
            return
        }
        postChatCompleteNotificationWithContext(
            ctx,
            title,
            preview,
            characterId,
            mode,
            "ws_or_pull",
            messageId,
            outboxId,
            conversationId,
            notificationCount
        )
    }

    /**
     * 游戏/锁分 SSE 在后台完成时，WS `chat_complete` 可能未触发通知；
     * 与 WS 路径共用同一 notificationId，避免重复响铃。
     */
    fun postChatCompleteFallbackFromGalgame(
        context: Context,
        characterId: String,
        mode: String,
        preview: String,
    ) {
        if (characterId.isBlank()) return
        val ctx = context.applicationContext
        postChatCompleteNotificationWithContext(
            ctx,
            resolveCharacterNotificationTitle(ctx, characterId),
            preview,
            characterId,
            mode.ifBlank { "normal" },
            "galgame_sse_bg",
            null,
            null,
            null,
            1,
        )
    }

    private fun postChatCompleteNotificationWithContext(
        ctx: Context,
        title: String,
        preview: String,
        characterId: String,
        mode: String,
        traceSource: String,
        messageId: String? = null,
        outboxId: String? = null,
        conversationId: String? = null,
        notificationCount: Int = 1,
    ) {
        val key = messageId?.takeIf { it.isNotBlank() }
            ?: outboxId?.takeIf { it.isNotBlank() }
            ?: "${preview.hashCode()}_${System.currentTimeMillis()}"
        val nid = ("cc_${characterId}_${mode}_$key").hashCode()
        NotificationTrace.log("notify_show", "chat_complete char=$characterId mode=$mode mid=${messageId.orEmpty()} oid=${outboxId.orEmpty()} nid=$nid src=$traceSource")
        deliverRoleMessageNotification(
            ctx = ctx,
            pendingIntentRequestCode = nid,
            notificationId = nid,
            title = title,
            rawBody = preview,
            characterId = characterId,
            mode = mode,
            conversationId = conversationId,
            notificationCount = notificationCount,
        )
    }

    private fun deliverRoleMessageNotification(
        ctx: Context,
        pendingIntentRequestCode: Int,
        notificationId: Int,
        title: String,
        rawBody: String,
        characterId: String,
        mode: String,
        conversationId: String? = null,
        notificationCount: Int = 1,
    ) {
        val prefs = currentPrefs ?: AppPreferences(ctx.applicationContext)
        if (
            ChatEventBus.shouldSuppressRoleNotification(characterId, mode) ||
            isCurrentActiveChat(characterId, mode, conversationId)
        ) {
            MessageVibrationHelper.vibrateForMessage(ctx, prefs)
            NotificationTrace.log("notify_skip", "foreground_same_chat_vibrate char=$characterId mode=$mode nid=$notificationId")
            return
        }
        RoleNotificationHelper.ensureRoleNotificationChannels(ctx)
        val channelId = RoleNotificationHelper.activeRoleChannelId(prefs)
        if (!RoleNotificationHelper.canPostRoleNotifications(ctx, channelId)) {
            val why = RoleNotificationHelper.roleNotificationBlockHint(ctx, prefs) ?: "canPost=false"
            NotificationTrace.log("notify_blocked", "nid=$notificationId title=$title channel=$channelId reason=$why")
            Log.w(TAG, "role notification skipped: $why")
            return
        }
        val wakeLock = acquireShortWakeLock(ctx, "notify", NOTIFY_WAKE_LOCK_MS)
        try {
            val intent = Intent(ctx, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("open_character_id", characterId)
                putExtra("open_mode", mode.ifBlank { "normal" })
            }
            val pi = PendingIntent.getActivity(
                ctx, pendingIntentRequestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val text = stripNotificationPreview(rawBody).ifBlank { "点击查看" }
            val builder = NotificationCompat.Builder(ctx, channelId)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(text)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setWhen(System.currentTimeMillis())
                .setShowWhen(true)
                .setNumber(notificationCount.coerceAtLeast(1))
                .setAutoCancel(true)
                .setContentIntent(pi)
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                builder.setVibrate(
                    if (prefs.messageVibrationEnabled) MessageVibrationHelper.DOUBLE_SHORT_PATTERN
                    else longArrayOf(0L)
                )
            }
            NotificationManagerCompat.from(ctx).notify(notificationId, builder.build())
            val channelVibrates = RoleNotificationHelper.channelShouldVibrate(ctx, channelId)
            if (
                MessageVibrationHelper.shouldTriggerManualFallbackVibration(
                    messageVibrationEnabled = prefs.messageVibrationEnabled,
                    sdkInt = Build.VERSION.SDK_INT,
                    channelShouldVibrate = channelVibrates,
                )
            ) {
                MessageVibrationHelper.vibrateForMessage(ctx, prefs)
            }
            NotificationTrace.log(
                "notify_posted",
                "nid=$notificationId title=$title char=$characterId mode=$mode ch=$channelId chVib=$channelVibrates",
            )
        } finally {
            if (wakeLock != null) {
                ioScope.launch {
                    delay(400L)
                    releaseShortWakeLock(wakeLock)
                }
            }
        }
    }

    /**
     * 将 http(s)://host:port 转换为 ws(s)://host:port/ws/{username}
     */
    private fun buildWsUrl(prefs: AppPreferences, username: String): String? {
        val base = prefs.effectiveApiBase().trimEnd('/')
        if (base.isBlank()) return null
        val wsBase = when {
            base.startsWith("https://") -> base.replace("https://", "wss://")
            base.startsWith("http://")  -> base.replace("http://", "ws://")
            else -> return null
        }
        return "$wsBase/ws/$username?client_id=android"
    }
}
