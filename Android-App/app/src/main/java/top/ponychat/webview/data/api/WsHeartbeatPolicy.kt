package top.ponychat.webview.data.api

enum class WsHeartbeatAction {
    NONE,
    SEND_PING,
    DISCONNECT_PING_TIMEOUT,
    DISCONNECT_RX_IDLE,
}

data class WsHeartbeatConfig(
    val pingEveryMs: Long = 25_000L,
    val pingResponseTimeoutMs: Long = 7_500L,
    val probeResponseTimeoutMs: Long = 3_500L,
    val rxIdleDisconnectMs: Long = 60_000L,
)

/**
 * Pure elapsed-realtime heartbeat policy for [SyncWebSocketManager].
 *
 * Uses monotonic elapsed time (which advances during CPU sleep/Doze) rather than coroutine loop
 * counters (which pause during CPU sleep), and adds a short ping-to-pong timeout so half-open TCP
 * connections are detected in seconds instead of waiting for the full 60s idle ceiling.
 */
object WsHeartbeatPolicy {

    fun evaluate(
        nowElapsedMs: Long,
        lastRxElapsedMs: Long,
        pendingPingSentAtMs: Long,
        pendingPingTimeoutMs: Long,
        config: WsHeartbeatConfig = WsHeartbeatConfig(),
    ): WsHeartbeatAction {
        val idleMs = (nowElapsedMs - lastRxElapsedMs).coerceAtLeast(0L)
        if (pendingPingSentAtMs > 0L) {
            if (lastRxElapsedMs >= pendingPingSentAtMs) {
                return if (idleMs >= config.pingEveryMs) WsHeartbeatAction.SEND_PING else WsHeartbeatAction.NONE
            }
            val waitMs = (nowElapsedMs - pendingPingSentAtMs).coerceAtLeast(0L)
            val effectiveTimeout = pendingPingTimeoutMs.coerceAtLeast(500L)
            if (waitMs >= effectiveTimeout) {
                return WsHeartbeatAction.DISCONNECT_PING_TIMEOUT
            }
            return WsHeartbeatAction.NONE
        }
        if (idleMs > config.rxIdleDisconnectMs) {
            return WsHeartbeatAction.DISCONNECT_RX_IDLE
        }
        if (idleMs >= config.pingEveryMs) {
            return WsHeartbeatAction.SEND_PING
        }
        return WsHeartbeatAction.NONE
    }
}
