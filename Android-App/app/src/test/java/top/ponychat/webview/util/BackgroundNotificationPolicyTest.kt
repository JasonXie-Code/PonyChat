package top.ponychat.webview.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import top.ponychat.webview.data.api.WsHeartbeatAction
import top.ponychat.webview.data.api.WsHeartbeatConfig
import top.ponychat.webview.data.api.WsHeartbeatPolicy

class BackgroundNotificationPolicyTest {

    private val config = WsHeartbeatConfig(
        pingEveryMs = 25_000L,
        pingResponseTimeoutMs = 7_500L,
        probeResponseTimeoutMs = 3_500L,
        rxIdleDisconnectMs = 60_000L,
    )

    @Test
    fun heartbeatSendsPingImmediatelyAfterIntervalOrCpuSleep() {
        assertEquals(
            WsHeartbeatAction.NONE,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 24_999L,
                lastRxElapsedMs = 0L,
                pendingPingSentAtMs = 0L,
                pendingPingTimeoutMs = 0L,
                config = config,
            ),
        )
        assertEquals(
            WsHeartbeatAction.SEND_PING,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 25_000L,
                lastRxElapsedMs = 0L,
                pendingPingSentAtMs = 0L,
                pendingPingTimeoutMs = 0L,
                config = config,
            ),
        )
        // Even if CPU slept 40s in Doze and missed coroutine ticks, elapsedRealtime triggers ping immediately.
        assertEquals(
            WsHeartbeatAction.SEND_PING,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 40_000L,
                lastRxElapsedMs = 0L,
                pendingPingSentAtMs = 0L,
                pendingPingTimeoutMs = 0L,
                config = config,
            ),
        )
    }

    @Test
    fun heartbeatDisconnectsQuicklyWhenPingGetsNoPong() {
        // Ping sent at 25_000ms; still within 7_500ms wait window.
        assertEquals(
            WsHeartbeatAction.NONE,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 32_400L,
                lastRxElapsedMs = 0L,
                pendingPingSentAtMs = 25_000L,
                pendingPingTimeoutMs = config.pingResponseTimeoutMs,
                config = config,
            ),
        )
        // Reaches 7_500ms with no pong -> fast dead-socket disconnect instead of waiting 60s.
        assertEquals(
            WsHeartbeatAction.DISCONNECT_PING_TIMEOUT,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 32_500L,
                lastRxElapsedMs = 0L,
                pendingPingSentAtMs = 25_000L,
                pendingPingTimeoutMs = config.pingResponseTimeoutMs,
                config = config,
            ),
        )
    }

    @Test
    fun probeUsesShorterResponseTimeoutAndRecoversWhenDownlinkArrives() {
        assertEquals(
            WsHeartbeatAction.DISCONNECT_PING_TIMEOUT,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 13_500L,
                lastRxElapsedMs = 5_000L,
                pendingPingSentAtMs = 10_000L,
                pendingPingTimeoutMs = config.probeResponseTimeoutMs,
                config = config,
            ),
        )
        // Downlink arrived after ping -> connection is healthy.
        assertEquals(
            WsHeartbeatAction.NONE,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 13_600L,
                lastRxElapsedMs = 10_200L,
                pendingPingSentAtMs = 10_000L,
                pendingPingTimeoutMs = config.probeResponseTimeoutMs,
                config = config,
            ),
        )
    }

    @Test
    fun rxIdleCeilingTriggersDisconnect() {
        assertEquals(
            WsHeartbeatAction.DISCONNECT_RX_IDLE,
            WsHeartbeatPolicy.evaluate(
                nowElapsedMs = 60_001L,
                lastRxElapsedMs = 0L,
                pendingPingSentAtMs = 0L,
                pendingPingTimeoutMs = 0L,
                config = config,
            ),
        )
    }

    @Test
    fun manualVibrationFallbackAvoidsDoubleVibrationOnApi26Plus() {
        // Disabled in app -> never vibrate
        assertFalse(MessageVibrationHelper.shouldTriggerManualFallbackVibration(false, 34, false))
        assertFalse(MessageVibrationHelper.shouldTriggerManualFallbackVibration(false, 34, true))
        // Pre-Oreo -> NotificationCompat.Builder handles vibration directly
        assertFalse(MessageVibrationHelper.shouldTriggerManualFallbackVibration(true, 25, false))
        // API 26+ with channel vibration enabled -> let system notification channel vibrate cleanly
        assertFalse(MessageVibrationHelper.shouldTriggerManualFallbackVibration(true, 34, true))
        // API 26+ when ROM/user disabled channel vibration -> fall back to USAGE_NOTIFICATION vibrator
        assertTrue(MessageVibrationHelper.shouldTriggerManualFallbackVibration(true, 34, false))
    }

    @Test
    fun activeRoleChannelMatchesVibrationSetting() {
        assertEquals(
            RoleNotificationHelper.CHANNEL_ID_VIBRATE,
            RoleNotificationHelper.activeRoleChannelId(true),
        )
        assertEquals(
            RoleNotificationHelper.CHANNEL_ID_NO_VIBRATE,
            RoleNotificationHelper.activeRoleChannelId(false),
        )
    }

    @Test
    fun oemKeepAliveHintsRecognizeMajorVendors() {
        assertTrue(BatteryOptimizationHelper.oemKeepAliveHint("Xiaomi").contains("澎湃OS"))
        assertTrue(BatteryOptimizationHelper.oemKeepAliveHint("OPPO").contains("ColorOS"))
        assertTrue(BatteryOptimizationHelper.oemKeepAliveHint("vivo").contains("OriginOS"))
        assertTrue(BatteryOptimizationHelper.oemKeepAliveHint("HUAWEI").contains("允许后台活动"))
        assertTrue(BatteryOptimizationHelper.oemKeepAliveHint("Google").contains("无限制"))
    }
}
