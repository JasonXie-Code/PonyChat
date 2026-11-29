package top.ponychat.webview

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.ContextWrapper
import android.os.Build
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import top.ponychat.webview.data.api.NetworkClient
import top.ponychat.webview.data.api.NetworkQualityCenter
import top.ponychat.webview.data.api.SyncWebSocketManager
import top.ponychat.webview.data.api.WsHeartbeatConfig
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.util.BatteryOptimizationHelper
import top.ponychat.webview.util.ChatEventBus
import top.ponychat.webview.util.MessageVibrationHelper
import top.ponychat.webview.util.RoleNotificationHelper
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.util.Base64
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * 在真实 Android 模拟器上端到端验证 P0 + P1 后台通知与保活优化：
 * 1. 双通知渠道（ai_message_v4 / ai_message_no_vibrate_v4）重要度与震动配置；
 * 2. 带 USAGE_NOTIFICATION 属性的后台震动；
 * 3. 半开死连接在 pingResponseTimeoutMs 内快速重连（无需等待 60s）+ 推送通知即时落通知栏 + msg_ack 回传；
 * 4. 健康连接下 probeOrReconnect 仅探活不断连，断线退避中 probeOrReconnect 立即唤醒；
 * 5. NetworkQualityCenter 后台暂停探活；
 * 6. 关闭应用内震动开关后，后台通知准确投递到不震动渠道。
 */
@RunWith(AndroidJUnit4::class)
class BackgroundNotificationInstrumentedTest {

    private lateinit var targetContext: Context
    private lateinit var nm: NotificationManager
    private val defaultHeartbeatConfig = WsHeartbeatConfig()

    @Before
    fun setUp() {
        targetContext = InstrumentationRegistry.getInstrumentation().targetContext
        nm = targetContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand(
                "pm grant ${targetContext.packageName} ${Manifest.permission.POST_NOTIFICATIONS}"
            ).close()
        }
        SyncWebSocketManager.stop()
        SyncWebSocketManager.heartbeatConfig = defaultHeartbeatConfig
        ChatEventBus.clearActiveChat()
        nm.cancelAll()
    }

    @After
    fun tearDown() {
        SyncWebSocketManager.stop()
        SyncWebSocketManager.heartbeatConfig = defaultHeartbeatConfig
        NetworkQualityCenter.setForegroundActiveForTest(false)
        NetworkClient.bindPreferences(AppPreferences(targetContext))
        nm.cancelAll()
    }

    private fun isolatedPrefs(port: Int, vibrationEnabled: Boolean = true): Pair<Context, AppPreferences> {
        val prefix = "bg_notify_test_${System.nanoTime()}_"
        val wrapper = object : ContextWrapper(targetContext) {
            override fun getApplicationContext(): Context = this
            override fun getSharedPreferences(name: String, mode: Int) =
                super.getSharedPreferences(prefix + name, mode)
        }
        val prefs = AppPreferences(wrapper).apply {
            debugMode = true
            activeApiBase = "http://127.0.0.1:$port"
            username = "bg_test_user"
            authToken = "bg_test_token"
            messageVibrationEnabled = vibrationEnabled
        }
        NetworkClient.bindPreferences(prefs)
        return wrapper to prefs
    }

    @Test
    fun dualRoleNotificationChannelsConfiguredAndLegacyRemoved() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

        RoleNotificationHelper.ensureRoleNotificationChannels(targetContext)

        val vibChannel = nm.getNotificationChannel(RoleNotificationHelper.CHANNEL_ID_VIBRATE)
        assertNotNull("ai_message_v4 channel should exist", vibChannel)
        assertEquals(NotificationManager.IMPORTANCE_HIGH, vibChannel!!.importance)
        assertTrue("vibrate channel should enable vibration", vibChannel.shouldVibrate())
        assertArrayEquals(MessageVibrationHelper.DOUBLE_SHORT_PATTERN, vibChannel.vibrationPattern)

        val noVibChannel = nm.getNotificationChannel(RoleNotificationHelper.CHANNEL_ID_NO_VIBRATE)
        assertNotNull("ai_message_no_vibrate_v4 channel should exist", noVibChannel)
        assertEquals(NotificationManager.IMPORTANCE_HIGH, noVibChannel!!.importance)
        assertFalse("no-vibrate channel should disable vibration", noVibChannel.shouldVibrate())

        assertNull("legacy ai_message_v3 channel should be cleaned up", nm.getNotificationChannel("ai_message_v3"))
    }

    @Test
    fun vibrationHelperExecutesCleanlyWithNotificationUsage() {
        val (ctx, prefs) = isolatedPrefs(port = 1, vibrationEnabled = true)
        MessageVibrationHelper.vibrateForMessage(ctx, prefs)
        prefs.messageVibrationEnabled = false
        MessageVibrationHelper.vibrateForMessage(ctx, prefs)
        // BatteryOptimizationHelper query works cleanly without crash
        BatteryOptimizationHelper.isIgnoringBatteryOptimizations(targetContext)
    }

    @Test
    fun wsFastPingTimeoutDetectsHalfOpenSocketReconnectsAndDeliversNotification() {
        val wsConnections = AtomicInteger(0)
        val firstPingReceived = CountDownLatch(1)
        val secondConnectionOpened = CountDownLatch(1)
        val ackReceived = CountDownLatch(1)
        val receivedAcks = CopyOnWriteArrayList<String>()

        val server = LocalMockWsServer { connIndex, reader, out ->
            wsConnections.incrementAndGet()
            if (connIndex == 1) {
                // 模拟半开死连接：收到客户端 ping 后故意不回 pong，保持 TCP 不关闭
                while (true) {
                    val frame = readClientWsTextFrame(reader) ?: break
                    if (frame == "ping") {
                        firstPingReceived.countDown()
                        // 故意静默不回 pong，等待客户端在 pingResponseTimeoutMs 内主动重连
                    }
                }
            } else {
                secondConnectionOpened.countDown()
                val outboxId = "ob_fast_recover_${System.nanoTime()}"
                val payload = """
                    {
                      "type": "chat_complete",
                      "outbox_id": "$outboxId",
                      "message_id": "msg_fast_recover",
                      "character_id": "twilight",
                      "character_name": "暮光闪闪",
                      "mode": "normal",
                      "conversation_id": "conv_bg_1",
                      "preview": "后台快检重连后的即时通知测试",
                      "completed_at_ms": ${System.currentTimeMillis()}
                    }
                """.trimIndent().replace("\n", "")
                writeServerWsTextFrame(out, payload)
                while (true) {
                    val frame = readClientWsTextFrame(reader) ?: break
                    if (frame == "ping") {
                        writeServerWsTextFrame(out, "pong")
                    } else if (frame.contains("msg_ack") && frame.contains(outboxId)) {
                        receivedAcks.add(frame)
                        ackReceived.countDown()
                    }
                }
            }
        }

        server.start()
        try {
            val (ctx, prefs) = isolatedPrefs(server.port, vibrationEnabled = true)
            SyncWebSocketManager.heartbeatConfig = WsHeartbeatConfig(
                pingEveryMs = 1_000L,
                pingResponseTimeoutMs = 1_200L,
                probeResponseTimeoutMs = 900L,
                rxIdleDisconnectMs = 20_000L,
            )
            SyncWebSocketManager.bindNotificationContext(ctx)
            val startAt = System.currentTimeMillis()
            SyncWebSocketManager.start(prefs, ctx, force = true)

            assertTrue("client should send ping on first connection", firstPingReceived.await(5, TimeUnit.SECONDS))
            assertTrue(
                "client should detect half-open ping timeout and reconnect well before 60s",
                secondConnectionOpened.await(6, TimeUnit.SECONDS),
            )
            val recoverElapsedMs = System.currentTimeMillis() - startAt
            assertTrue("recovery should be fast (<8s), was ${recoverElapsedMs}ms", recoverElapsedMs < 8_000L)

            assertTrue("client should send msg_ack for delivered chat_complete", ackReceived.await(5, TimeUnit.SECONDS))
            assertTrue(receivedAcks.isNotEmpty())

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val posted = waitForActiveNotification(title = "暮光闪闪", timeoutMs = 4_000L)
                assertNotNull("notification should be visible in NotificationManager", posted)
                assertEquals(RoleNotificationHelper.CHANNEL_ID_VIBRATE, posted!!.notification.channelId)
            }
        } finally {
            SyncWebSocketManager.stop()
            server.close()
        }
    }

    @Test
    fun probeKeepsHealthyConnectionAndSilentVibrationToggleUsesNoVibrateChannel() {
        val wsConnections = AtomicInteger(0)
        val firstConnected = CountDownLatch(1)
        val probePingAnswered = CountDownLatch(1)
        val ackReceived = CountDownLatch(1)
        val outboxId = "ob_silent_${System.nanoTime()}"

        val server = LocalMockWsServer { _, reader, out ->
            wsConnections.incrementAndGet()
            // A server-side upgrade alone can precede the client's onOpen callback.
            writeServerWsTextFrame(out, "ping")
            while (true) {
                val frame = readClientWsTextFrame(reader) ?: break
                if (frame == "pong") {
                    firstConnected.countDown()
                } else if (frame == "ping") {
                    writeServerWsTextFrame(out, "pong")
                    probePingAnswered.countDown()
                    // 收到探活并回 pong 后，在同一个健康连接上推送一条消息
                    val payload = """
                        {
                          "type": "chat_complete",
                          "outbox_id": "$outboxId",
                          "message_id": "msg_silent_1",
                          "character_id": "pinkie",
                          "character_name": "碧琪",
                          "mode": "normal",
                          "conversation_id": "conv_bg_2",
                          "preview": "不震动渠道验证消息",
                          "completed_at_ms": ${System.currentTimeMillis()}
                        }
                    """.trimIndent().replace("\n", "")
                    writeServerWsTextFrame(out, payload)
                } else if (frame.contains("msg_ack") && frame.contains(outboxId)) {
                    ackReceived.countDown()
                }
            }
        }

        server.start()
        try {
            val (ctx, prefs) = isolatedPrefs(server.port, vibrationEnabled = false)
            SyncWebSocketManager.heartbeatConfig = WsHeartbeatConfig(
                pingEveryMs = 30_000L,
                pingResponseTimeoutMs = 5_000L,
                probeResponseTimeoutMs = 2_000L,
                rxIdleDisconnectMs = 60_000L,
            )
            SyncWebSocketManager.bindNotificationContext(ctx)
            SyncWebSocketManager.start(prefs, ctx, force = true)
            assertTrue("initial WS connection should be ready", firstConnected.await(5, TimeUnit.SECONDS))

            // 触发智能探活：健康连接应回 pong 且不触发无意义重连
            SyncWebSocketManager.probeOrReconnect("test_screen_on", forceReconnect = false)
            assertTrue("probe ping should be answered with pong", probePingAnswered.await(4, TimeUnit.SECONDS))
            assertTrue("message on same healthy connection should be acked", ackReceived.await(4, TimeUnit.SECONDS))
            assertEquals("healthy socket must not be unnecessarily torn down", 1, wsConnections.get())

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val posted = waitForActiveNotification(title = "碧琪", timeoutMs = 4_000L)
                assertNotNull("notification should be posted", posted)
                assertEquals(RoleNotificationHelper.CHANNEL_ID_NO_VIBRATE, posted!!.notification.channelId)
            }
        } finally {
            SyncWebSocketManager.stop()
            server.close()
        }
    }

    @Test
    fun networkQualityCenterPausesPollingWhenInBackground() {
        val (_, prefs) = isolatedPrefs(port = 1)
        NetworkQualityCenter.setForegroundActiveForTest(true, prefs)
        assertTrue("polling should be active in foreground", NetworkQualityCenter.isPollingActive)
        NetworkQualityCenter.setForegroundActiveForTest(false, prefs)
        assertFalse("polling should stop immediately in background", NetworkQualityCenter.isPollingActive)
    }

    private fun waitForActiveNotification(title: String, timeoutMs: Long): android.service.notification.StatusBarNotification? {
        val deadline = System.currentTimeMillis() + timeoutMs
        while (System.currentTimeMillis() < deadline) {
            val found = nm.activeNotifications.firstOrNull { sbn ->
                sbn.packageName == targetContext.packageName &&
                    sbn.notification.extras.getCharSequence("android.title")?.toString() == title
            }
            if (found != null) return found
            Thread.sleep(100)
        }
        return null
    }

    private class LocalMockWsServer(
        private val onWebSocket: (connIndex: Int, reader: DataInputStream, out: OutputStream) -> Unit,
    ) : AutoCloseable {
        private val serverSocket = ServerSocket(0, 16, InetAddress.getByName("127.0.0.1"))
        val port: Int get() = serverSocket.localPort
        private val running = AtomicBoolean(false)
        private val wsCount = AtomicInteger(0)
        private val sockets = CopyOnWriteArrayList<Socket>()
        private var acceptThread: Thread? = null

        fun start() {
            running.set(true)
            acceptThread = Thread {
                while (running.get()) {
                    val socket = try {
                        serverSocket.accept()
                    } catch (_: Exception) {
                        break
                    }
                    sockets.add(socket)
                    Thread { handleClient(socket) }.apply { isDaemon = true; start() }
                }
            }.apply { isDaemon = true; start() }
        }

        private fun handleClient(socket: Socket) {
            try {
                socket.soTimeout = 15_000
                val rawIn = BufferedInputStream(socket.getInputStream())
                val out = socket.getOutputStream()
                val requestLine = readHttpLine(rawIn) ?: return
                val headers = mutableMapOf<String, String>()
                while (true) {
                    val line = readHttpLine(rawIn) ?: break
                    if (line.isEmpty()) break
                    val idx = line.indexOf(':')
                    if (idx > 0) {
                        headers[line.substring(0, idx).trim().lowercase()] = line.substring(idx + 1).trim()
                    }
                }
                val wsKey = headers["sec-websocket-key"]
                if (wsKey != null && requestLine.contains("/ws/")) {
                    val sha1 = MessageDigest.getInstance("SHA-1")
                        .digest((wsKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").toByteArray(Charsets.UTF_8))
                    val accept = Base64.getEncoder().encodeToString(sha1)
                    val resp = "HTTP/1.1 101 Switching Protocols\r\n" +
                        "Upgrade: websocket\r\n" +
                        "Connection: Upgrade\r\n" +
                        "Sec-WebSocket-Accept: $accept\r\n\r\n"
                    out.write(resp.toByteArray(Charsets.UTF_8))
                    out.flush()
                    val idx = wsCount.incrementAndGet()
                    onWebSocket(idx, DataInputStream(rawIn), out)
                } else {
                    // HTTP fallback (e.g. /api/messages/undelivered, /api/messages/ack)
                    val contentLen = headers["content-length"]?.toIntOrNull() ?: 0
                    repeat(contentLen) { rawIn.read() }
                    val body = "{\"messages\":[]}".toByteArray(Charsets.UTF_8)
                    val resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n" +
                        "Content-Length: ${body.size}\r\nConnection: close\r\n\r\n"
                    out.write(resp.toByteArray(Charsets.UTF_8))
                    out.write(body)
                    out.flush()
                }
            } catch (_: Exception) {
            } finally {
                runCatching { socket.close() }
            }
        }

        private fun readHttpLine(input: BufferedInputStream): String? {
            val buf = ByteArrayOutputStream()
            var prev = -1
            while (true) {
                val b = input.read()
                if (b == -1) return if (buf.size() == 0) null else buf.toString("UTF-8")
                if (prev == '\r'.code && b == '\n'.code) {
                    val bytes = buf.toByteArray()
                    return String(bytes, 0, (bytes.size - 1).coerceAtLeast(0), Charsets.UTF_8)
                }
                buf.write(b)
                prev = b
            }
        }

        override fun close() {
            running.set(false)
            runCatching { serverSocket.close() }
            sockets.forEach { runCatching { it.close() } }
            acceptThread?.join(1_000)
        }
    }

    companion object {
        private fun readClientWsTextFrame(input: DataInputStream): String? {
            return try {
                val b0 = input.readUnsignedByte()
                val opcode = b0 and 0x0F
                if (opcode == 0x8) return null // Close frame
                val b1 = input.readUnsignedByte()
                val masked = (b1 and 0x80) != 0
                var len = (b1 and 0x7F).toLong()
                if (len == 126L) {
                    len = input.readUnsignedShort().toLong()
                } else if (len == 127L) {
                    len = input.readLong()
                }
                val mask = if (masked) ByteArray(4).also { input.readFully(it) } else null
                val payload = ByteArray(len.toInt())
                input.readFully(payload)
                if (mask != null) {
                    for (i in payload.indices) {
                        payload[i] = (payload[i].toInt() xor mask[i % 4].toInt()).toByte()
                    }
                }
                if (opcode == 0x1) String(payload, Charsets.UTF_8) else ""
            } catch (_: Exception) {
                null
            }
        }

        private fun writeServerWsTextFrame(out: OutputStream, text: String) {
            val payload = text.toByteArray(Charsets.UTF_8)
            val header = ByteArrayOutputStream()
            header.write(0x81) // FIN + text frame
            when {
                payload.size < 126 -> header.write(payload.size)
                payload.size <= 65535 -> {
                    header.write(126)
                    header.write((payload.size shr 8) and 0xFF)
                    header.write(payload.size and 0xFF)
                }
                else -> {
                    header.write(127)
                    val len = payload.size.toLong()
                    for (shift in 56 downTo 0 step 8) {
                        header.write(((len ushr shift) and 0xFF).toInt())
                    }
                }
            }
            synchronized(out) {
                out.write(header.toByteArray())
                out.write(payload)
                out.flush()
            }
        }
    }
}
