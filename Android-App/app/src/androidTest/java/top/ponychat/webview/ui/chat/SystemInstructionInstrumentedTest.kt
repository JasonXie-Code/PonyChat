package top.ponychat.webview.ui.chat

import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.mutableStateOf
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import top.ponychat.webview.data.model.Character
import top.ponychat.webview.data.model.Message
import top.ponychat.webview.data.model.QuickMessage
import top.ponychat.webview.debug.DialogPreviewActivity

@RunWith(AndroidJUnit4::class)
class SystemInstructionInstrumentedTest {
    @Test
    fun cardsSendDuringAnAssistantReplyAndKeepDiceScoreOnTheButton() {
        val message = mutableStateOf<Message?>(null)
        val roll = mutableStateOf<RandomEventRoll?>(null)
        ActivityScenario.launch(DialogPreviewActivity::class.java).use { scenario ->
            scenario.onActivity { activity ->
                activity.setContent {
                    MaterialTheme {
                        Column {
                            message.value?.let { instruction ->
                                MessageBubble(
                                    message = instruction,
                                    characterName = "玉琪派",
                                    characterAvatarUrl = "",
                                    userAvatarUrl = "",
                                    apiBase = "",
                                    showTimestamp = false,
                                    onCopy = {},
                                    onDelete = {},
                                )
                            }
                            QuickMessagePanel(
                                quickMessages = listOf(QuickMessage(1, "放慢节奏", "请等一会儿")),
                                isLoading = false,
                                randomEventRoll = roll.value,
                                canRollRandomEvent = ChatUiState(
                                    character = Character("test", "玉琪派"),
                                    isStreaming = true,
                                    randomEventRoll = roll.value,
                                ).canRollRandomEvent,
                                onRandomEventClick = {
                                    roll.value = RandomEventRoll("test", score = 4, isGenerating = false)
                                    message.value = Message(
                                        role = "user", content = "门廊外的风停了", systemInstruction = "random_event",
                                    )
                                },
                                onSend = { text, kind ->
                                    message.value = Message(role = "user", content = text, systemInstruction = kind)
                                },
                                onFill = {},
                                onAdd = { _, _ -> },
                                onUpdate = {},
                                onDelete = {},
                            )
                        }
                    }
                }
            }
            click("心理活动")
            assertEquals("thought", message.value?.systemInstruction)
            val instruction = awaitText("请详细写出当前你的心理活动")
            assertTrue(instruction.text.toString().contains("请详细写出当前你的心理活动"))
            awaitText("我的指令")

            for ((label, kind) in listOf(
                "身体状态" to "body_state",
                "环境描写" to "visual",
                "推进剧情" to "story",
                "放慢节奏" to "custom",
            )) {
                click(label)
                assertEquals(kind, message.value?.systemInstruction)
            }

            click("随机事件")
            assertEquals("random_event", message.value?.systemInstruction)
            assertEquals("门廊外的风停了", message.value?.content)
            awaitText("门廊外的风停了")
            awaitText("再掷一次 · 上次 4 点")
        }
    }

    private fun click(text: String) {
        var node: AccessibilityNodeInfo? = awaitText(text)
        while (node != null && !node.isClickable) node = node.parent
        check(node?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true) { "Cannot click $text" }
        InstrumentationRegistry.getInstrumentation().waitForIdleSync()
    }

    private fun awaitText(text: String): AccessibilityNodeInfo {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        val deadline = SystemClock.uptimeMillis() + 8_000
        while (SystemClock.uptimeMillis() < deadline) {
            automation.rootInActiveWindow?.findText(text)?.let { return it }
            SystemClock.sleep(100)
        }
        error("Could not find $text")
    }

    private fun AccessibilityNodeInfo.findText(expected: String): AccessibilityNodeInfo? {
        if (text?.toString()?.contains(expected) == true) return this
        for (index in 0 until childCount) {
            getChild(index)?.findText(expected)?.let { return it }
        }
        return null
    }
}
