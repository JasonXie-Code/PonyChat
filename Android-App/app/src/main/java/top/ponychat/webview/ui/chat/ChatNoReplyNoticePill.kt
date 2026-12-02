package top.ponychat.webview.ui.chat

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import top.ponychat.webview.data.model.Message
import top.ponychat.webview.ui.theme.PonyChatTheme
import java.util.UUID

internal const val NO_REPLY_KIND_CHARACTER_SILENCE = "character_silence"
internal const val NO_REPLY_KIND_USER_STOP = "user_stop"
internal const val NO_REPLY_KIND_CHARACTER_DEAD = "character_dead"
internal const val NO_REPLY_KIND_SYSTEM_SKIP = "system_skip"
internal const val SYSTEM_NOTICE_KIND_TEMP_GROUP_LEAVE = "temp_group_leave"
internal const val SYSTEM_NOTICE_KIND_TEMP_GROUP_DISSOLVED = "temp_group_dissolved"

private val GENERIC_CHARACTER_NAMES = setOf("角色", "主角色", "未命名角色", "未知角色", "unknown")

internal fun normalizeNoReplyKind(kind: String?): String = when (kind?.trim()?.lowercase()) {
    NO_REPLY_KIND_CHARACTER_SILENCE -> NO_REPLY_KIND_CHARACTER_SILENCE
    NO_REPLY_KIND_USER_STOP -> NO_REPLY_KIND_USER_STOP
    NO_REPLY_KIND_CHARACTER_DEAD -> NO_REPLY_KIND_CHARACTER_DEAD
    NO_REPLY_KIND_SYSTEM_SKIP -> NO_REPLY_KIND_SYSTEM_SKIP
    SYSTEM_NOTICE_KIND_TEMP_GROUP_LEAVE -> SYSTEM_NOTICE_KIND_TEMP_GROUP_LEAVE
    SYSTEM_NOTICE_KIND_TEMP_GROUP_DISSOLVED -> SYSTEM_NOTICE_KIND_TEMP_GROUP_DISSOLVED
    else -> NO_REPLY_KIND_SYSTEM_SKIP
}

/**
 * 解析面向用户的中文无回复提示文案：
 * - 优先使用后端已脱敏的 `no_reply_hint`
 * - 缺失时按 `no_reply_kind` 回退到标准中文文案，绝不透出内部英文/推理 `reason`
 */
internal fun resolveNoReplyNoticeText(
    noReplyKind: String?,
    noReplyHint: String?,
    characterName: String? = null,
): String {
    val cleanHint = noReplyHint?.trim()?.takeIf { it.isNotBlank() }
    if (cleanHint != null) return cleanHint

    val safeName = characterName
        ?.trim()
        ?.takeIf { it.isNotBlank() && it !in GENERIC_CHARACTER_NAMES }
    return when (normalizeNoReplyKind(noReplyKind)) {
        NO_REPLY_KIND_CHARACTER_SILENCE ->
            if (safeName != null) "${safeName}看到了消息，但暂时没有回复" else "对方看到了消息，但暂时没有回复"
        NO_REPLY_KIND_USER_STOP -> "已按你的要求暂不回复"
        NO_REPLY_KIND_CHARACTER_DEAD ->
            if (safeName != null) "${safeName}已无法回应（@${safeName} 可唤起残响）" else "对方已无法回应（@名字 可唤起残响）"
        else -> "本轮无角色回应"
    }
}

internal fun buildUiOnlyNoReplyNoticeMessage(
    noReplyKind: String?,
    noReplyHint: String?,
    characterName: String?,
    existingMessages: List<Message>,
    nowMs: Long = System.currentTimeMillis(),
    isDebug: Boolean = false,
): Message {
    val normalizedKind = normalizeNoReplyKind(noReplyKind)
    val hintText = resolveNoReplyNoticeText(
        noReplyKind = normalizedKind,
        noReplyHint = noReplyHint,
        characterName = characterName,
    )
    val lastTimestamp = existingMessages.maxOfOrNull { it.timestamp } ?: 0L
    val noticeTimestamp = maxOf(nowMs, lastTimestamp + 1L)
    val prefix = if (isDebug) "debug_no_reply_notice_" else "no_reply_notice_"
    val noticeId = "${prefix}${noticeTimestamp}_${UUID.randomUUID().toString().take(8)}"
    return Message(
        id = noticeId,
        role = Message.ROLE_NO_REPLY_NOTICE,
        content = hintText,
        timestamp = noticeTimestamp,
        isStreaming = false,
        isError = false,
        messageId = noticeId,
        sequenceNumber = null,
        allowRealtimeAnimation = true,
        noReplyKind = normalizedKind,
    )
}

internal fun buildUiOnlySystemNoticeMessage(
    noticeKind: String?,
    noticeText: String?,
    existingMessages: List<Message>,
    nowMs: Long = System.currentTimeMillis(),
): Message? {
    val cleanText = noticeText?.trim()?.takeIf { it.isNotBlank() } ?: return null
    return buildUiOnlyNoReplyNoticeMessage(
        noReplyKind = noticeKind,
        noReplyHint = cleanText,
        characterName = null,
        existingMessages = existingMessages,
        nowMs = nowMs,
        isDebug = false,
    )
}

internal fun preserveUiOnlyNoReplyNotices(
    serverUiMessages: List<Message>,
    currentUiMessages: List<Message>,
): List<Message> {
    if (serverUiMessages.isEmpty()) return serverUiMessages
    val localNotices = currentUiMessages.filter { it.isNoReplyNotice() }
    if (localNotices.isEmpty()) return serverUiMessages
    val existingKeys = serverUiMessages.map { uiMessageKey(it) }.toSet()
    val toKeep = localNotices.filter { uiMessageKey(it) !in existingKeys }
    if (toKeep.isEmpty()) return serverUiMessages
    return orderedUiMessages(serverUiMessages + toKeep)
}

/**
 * 普通对话统一居中浅灰「无回复」提示胶囊（UI-only，不参与消息持久化与 LLM 上下文）。
 */
@Composable
internal fun ChatNoReplyNoticePill(
    text: String,
    modifier: Modifier = Modifier,
) {
    val isLightTheme = MaterialTheme.colorScheme.background.luminance() > 0.5f
    val pillContainerColor = if (isLightTheme) {
        MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = 0.85f)
    } else {
        MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f)
    }
    val pillBorderColor = MaterialTheme.colorScheme.outlineVariant.copy(
        alpha = if (isLightTheme) 0.75f else 0.6f
    )
    val pillTextColor = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.84f)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 6.dp)
            .semantics(mergeDescendants = true) {
                contentDescription = "无回复提示：$text"
            },
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            shape = RoundedCornerShape(999.dp),
            color = pillContainerColor,
            border = BorderStroke(0.5.dp, pillBorderColor),
            tonalElevation = 0.dp,
            shadowElevation = 0.dp,
        ) {
            Text(
                text = text,
                style = MaterialTheme.typography.bodySmall.copy(
                    fontSize = 12.sp,
                    lineHeight = 16.sp,
                ),
                color = pillTextColor,
                textAlign = TextAlign.Center,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp),
            )
        }
    }
}

@Preview(name = "NoReply Pills - Light", showBackground = true)
@Composable
private fun ChatNoReplyNoticePillLightPreview() {
    PonyChatTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.background) {
            Column(modifier = Modifier.padding(vertical = 8.dp)) {
                ChatNoReplyNoticePill("紫悦看到了消息，但暂时没有回复")
                ChatNoReplyNoticePill("已按你的要求暂不回复")
                ChatNoReplyNoticePill("云宝已无法回应（@云宝 可唤起残响）")
                ChatNoReplyNoticePill("本轮无角色回应")
            }
        }
    }
}

@Preview(name = "NoReply Pills - Dark", showBackground = true)
@Composable
private fun ChatNoReplyNoticePillDarkPreview() {
    PonyChatTheme(darkTheme = true) {
        Surface(color = MaterialTheme.colorScheme.background) {
            Column(modifier = Modifier.padding(vertical = 8.dp)) {
                ChatNoReplyNoticePill("紫悦看到了消息，但暂时没有回复")
                ChatNoReplyNoticePill("已按你的要求暂不回复")
                ChatNoReplyNoticePill("云宝已无法回应（@云宝 可唤起残响）")
                ChatNoReplyNoticePill("本轮无角色回应")
            }
        }
    }
}
