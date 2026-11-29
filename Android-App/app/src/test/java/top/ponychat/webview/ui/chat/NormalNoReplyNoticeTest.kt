package top.ponychat.webview.ui.chat

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import top.ponychat.webview.data.model.Message

class NormalNoReplyNoticeTest {

    @Test
    fun resolveNoReplyNoticeText_prefersSanitizedServerHint() {
        val text = resolveNoReplyNoticeText(
            noReplyKind = NO_REPLY_KIND_CHARACTER_SILENCE,
            noReplyHint = "紫悦看到了消息，但暂时没有回复",
            characterName = "其他名字",
        )
        assertEquals("紫悦看到了消息，但暂时没有回复", text)
    }

    @Test
    fun resolveNoReplyNoticeText_fallsBackCleanlyForAllFourKinds() {
        assertEquals(
            "碧琪看到了消息，但暂时没有回复",
            resolveNoReplyNoticeText(NO_REPLY_KIND_CHARACTER_SILENCE, null, "碧琪"),
        )
        assertEquals(
            "对方看到了消息，但暂时没有回复",
            resolveNoReplyNoticeText(NO_REPLY_KIND_CHARACTER_SILENCE, "", null),
        )
        assertEquals(
            "已按你的要求暂不回复",
            resolveNoReplyNoticeText(NO_REPLY_KIND_USER_STOP, null, "碧琪"),
        )
        assertEquals(
            "云宝已无法回应（@云宝 可唤起残响）",
            resolveNoReplyNoticeText(NO_REPLY_KIND_CHARACTER_DEAD, null, "云宝"),
        )
        assertEquals(
            "对方已无法回应（@名字 可唤起残响）",
            resolveNoReplyNoticeText(NO_REPLY_KIND_CHARACTER_DEAD, null, "未命名角色"),
        )
        assertEquals(
            "本轮无角色回应",
            resolveNoReplyNoticeText(NO_REPLY_KIND_SYSTEM_SKIP, null, "碧琪"),
        )
        assertEquals(
            "本轮无角色回应",
            resolveNoReplyNoticeText("unknown_internal_kind", null, "碧琪"),
        )
    }

    @Test
    fun uiOnlyNoticeMessage_isNotUserOrAssistant_andSortsAfterLatestMessage() {
        val userMsg = Message(
            id = "u1",
            role = "user",
            content = "先别回我了",
            timestamp = 1_700_000_000_000L,
            messageId = "u1",
            sequenceNumber = 5,
        )
        val notice = buildUiOnlyNoReplyNoticeMessage(
            noReplyKind = NO_REPLY_KIND_USER_STOP,
            noReplyHint = "已按你的要求暂不回复",
            characterName = "碧琪",
            existingMessages = listOf(userMsg),
            nowMs = 1_699_999_999_000L, // clock skew earlier than userMsg
        )

        assertTrue(notice.isNoReplyNotice())
        assertFalse(notice.isUser())
        assertFalse(notice.isAssistant())
        assertFalse(notice.isError)
        assertFalse(notice.isStreaming)
        assertNull(notice.sequenceNumber)
        assertEquals(NO_REPLY_KIND_USER_STOP, notice.noReplyKind)
        assertEquals("已按你的要求暂不回复", notice.content)
        assertEquals(1_700_000_000_001L, notice.timestamp)

        val ordered = orderedUiMessages(listOf(notice, userMsg))
        assertEquals(listOf("u1", notice.id), ordered.map { it.id })
    }

    @Test
    fun preserveUiOnlyNoReplyNotices_keepsNoticeOnRefreshAndDropsOnEmptyReset() {
        val userMsg = Message(
            id = "u1",
            role = "user",
            content = "你好",
            timestamp = 1000L,
            messageId = "u1",
            sequenceNumber = 1,
        )
        val notice = buildUiOnlyNoReplyNoticeMessage(
            noReplyKind = NO_REPLY_KIND_CHARACTER_SILENCE,
            noReplyHint = "紫悦看到了消息，但暂时没有回复",
            characterName = "紫悦",
            existingMessages = listOf(userMsg),
            nowMs = 1001L,
        )
        val merged = preserveUiOnlyNoReplyNotices(
            serverUiMessages = listOf(userMsg),
            currentUiMessages = listOf(userMsg, notice),
        )
        assertEquals(2, merged.size)
        assertEquals("u1", merged[0].id)
        assertTrue(merged[1].isNoReplyNotice())

        val afterReset = preserveUiOnlyNoReplyNotices(
            serverUiMessages = emptyList(),
            currentUiMessages = listOf(userMsg, notice),
        )
        assertTrue(afterReset.isEmpty())
    }
}
