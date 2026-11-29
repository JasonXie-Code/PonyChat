package top.ponychat.webview.ui.chat

import com.google.gson.Gson
import org.junit.Assert.*
import org.junit.Test
import top.ponychat.webview.data.model.Character
import top.ponychat.webview.data.model.ChatMessage
import top.ponychat.webview.data.model.Message
import top.ponychat.webview.data.model.ResetCharacterChatResponse

class NormalHistoryStateTest {
    @Test
    fun emptyHistoryKeepsServerDiscoveryOpenUntilGreetingCreatesConversation() {
        val emptyId = normalHistoryConversationId(null, null)
        assertNull(emptyId)
        assertEquals("greeting-conversation", normalHistoryConversationId("greeting-conversation", emptyId))
    }

    @Test
    fun resetResponseReplacesStaleIdAndPagingState() {
        val response = Gson().fromJson(
            """{"status":"success","success":true,"conversation_id":"canonical"}""",
            ResetCharacterChatResponse::class.java,
        )
        val old = ChatUiState(conversationId = "stale", minLoadedSeq = 85,
            hasMoreHistory = true, isLoadingMoreHistory = true, isBackgroundRefreshing = true)
        val reset = old.afterNormalReset(response.conversationId)
        assertEquals("canonical", reset.conversationId)
        assertEquals(Int.MAX_VALUE, reset.minLoadedSeq)
        assertFalse(reset.hasMoreHistory)
        assertFalse(reset.isLoadingMoreHistory)
        assertFalse(reset.isBackgroundRefreshing)
    }

    @Test
    fun resetWithoutServerConversationDiscardsLocalProvisionalId() {
        val reset = ChatUiState(conversationId = "client-only").afterNormalReset(null)
        assertNull(reset.conversationId)
        assertNull(normalHistoryConversationId(null, reset.conversationId))
    }

    @Test
    fun historyRefreshKeepsIdAssignedToPendingUserMessage() {
        assertEquals("pending-user", normalHistoryConversationId(null, "pending-user"))
        assertEquals("server", normalHistoryConversationId("server", "pending-user"))
        assertNull(normalHistoryConversationId(" ", ""))
    }

    @Test
    fun canRollDuringReplyButNotWhileAnotherEventIsGenerating() {
        val replying = ChatUiState(character = Character("test", "玉琪派"), isStreaming = true)
        assertTrue(replying.canRollRandomEvent)
        assertFalse(replying.copy(randomEventRoll = RandomEventRoll("test")).canRollRandomEvent)
        assertFalse(replying.copy(isLoadingHistory = true).canRollRandomEvent)
        assertFalse(replying.copy(quotaExceeded = true).canRollRandomEvent)
        assertFalse(replying.copy(mode = "galgame").canRollRandomEvent)
    }

    @Test
    fun instructionAndTextRetainTheirPositionsWhenAnOlderSequenceArrivesLater() {
        val first = Message(id = "first", role = "assistant", content = "好呀", timestamp = 100, sequenceNumber = 5)
        val instruction = Message(id = "instruction", role = "user", content = "请描述心理活动",
            timestamp = 200, sequenceNumber = 7, systemInstruction = "thought")
        val text = Message(id = "text", role = "user", content = "在这里等一会", timestamp = 201, sequenceNumber = 8)
        val later = Message(id = "later", role = "assistant", content = "树下很安静", timestamp = 300, sequenceNumber = 6)
        assertEquals(listOf(first, instruction, text, later), orderedUiMessages(listOf(first, later, instruction, text)))
    }

    @Test
    fun pendingInputsAreSentInTapOrderAcrossAnInterleavedAssistantBubble() {
        val instruction = ChatMessage("user", "请描述心理活动", messageId = "instruction", timestamp = 100,
            systemInstruction = "thought")
        val later = ChatMessage("assistant", "树下很安静", messageId = "later", timestamp = 300)
        val text = ChatMessage("user", "在这里等一会", messageId = "text", timestamp = 301)
        assertEquals(listOf(instruction, text), pendingNormalUserInputs(listOf(text, instruction, later),
            setOf("text", "instruction")))
    }
}
