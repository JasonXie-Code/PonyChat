package top.ponychat.webview.util

import org.junit.Assert.assertEquals
import org.junit.Test
import top.ponychat.webview.data.model.ChatMessage
import top.ponychat.webview.data.model.MessageAttachment

class GalgameNotificationPreviewTest {
    @Test
    fun stickerOnlyReplyAfterTextUsesTheStickerPreview() {
        val messages = listOf(
            ChatMessage("assistant", "看我得意的样子。", sequenceNumber = 1, timestamp = 100),
            ChatMessage(
                "assistant",
                "",
                sequenceNumber = 2,
                timestamp = 101,
                attachments = listOf(MessageAttachment(type = "sticker")),
            ),
        )

        assertEquals("（表情）", GalgameNotificationPreview.listRowSnippetFromLastAssistant(messages, "normal"))
    }

    @Test
    fun imageOnlyReplyUsesTheImagePreview() {
        val messages = listOf(
            ChatMessage("assistant", "", attachments = listOf(MessageAttachment(type = "image"))),
        )
        assertEquals("（图片）", GalgameNotificationPreview.listRowSnippetFromLastAssistant(messages, "normal"))
    }

    @Test
    fun visibleTextAfterTheImageUsesTheLatestText() {
        val messages = listOf(
            ChatMessage("assistant", "看看这张。", sequenceNumber = 3, timestamp = 102),
            ChatMessage("assistant", "", sequenceNumber = 2, timestamp = 101,
                attachments = listOf(MessageAttachment(type = "image"))),
            ChatMessage("assistant", "隐藏", sequenceNumber = 4, timestamp = 103, isHidden = true),
            ChatMessage("user", "好", sequenceNumber = 5, timestamp = 104),
        )
        assertEquals("看看这张。", GalgameNotificationPreview.listRowSnippetFromLastAssistant(messages, "normal"))
    }

    @Test
    fun legacyMediaAndWebStickersUseCanonicalLabels() {
        val webSticker = MessageAttachment(type = "image", metadata = mapOf("purpose" to "sticker"))
        val samples = listOf(
            ChatMessage("assistant", "![](/chat_images/a.png)") to "（图片）",
            ChatMessage("assistant", "![照片](https://example.test/a.png)") to "（图片）",
            ChatMessage("assistant", "/chat_images/a.png") to "（图片）",
            ChatMessage("assistant", "[表情]") to "（表情）",
            ChatMessage("assistant", "", attachments = listOf(webSticker)) to "（表情）",
            ChatMessage("assistant", "给你看\n\n![照片](https://example.test/a.png)") to "给你看",
        )
        samples.forEach { (message, expected) ->
            assertEquals(expected, GalgameNotificationPreview.listRowSnippetFromLastAssistant(listOf(message), "normal"))
        }
    }

    @Test
    fun reconcileTheCachedConversationAndBackgroundPreviewByTheirMessageTimestamps() {
        val localSticker = ChatMessage(
            "assistant", "", messageId = "sticker", timestamp = 101,
            attachments = listOf(MessageAttachment(type = "sticker")),
        )
        val olderText = NormalChatPreview("旧消息", 100, "old", "conversation")
        val newerImage = NormalChatPreview("（图片）", 102, "image", "conversation")
        val listOfSticker = listOf(localSticker)

        assertEquals("（表情）", GalgameNotificationPreview.resolveNormalListPreview(listOfSticker, olderText, "旧摘要"))
        assertEquals("（表情）", GalgameNotificationPreview.resolveNormalListPreview(listOfSticker, null, "旧摘要"))
        assertEquals("（图片）", GalgameNotificationPreview.resolveNormalListPreview(listOfSticker, newerImage, "旧摘要"))
        assertEquals("（图片）", GalgameNotificationPreview.resolveNormalListPreview(emptyList(), newerImage, ""))
        assertEquals("", GalgameNotificationPreview.resolveNormalListPreview(emptyList(), null, ""))
    }
}
