package top.ponychat.webview.debug

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import top.ponychat.webview.data.model.Message
import top.ponychat.webview.ui.chat.MessageBubble
import top.ponychat.webview.ui.chat.SourceQuoteFormat

internal val PreviewSourceQuote = """
    ## 窗边观察笔记

    晨光落在纸鹤的翅膀上。
    折痕细细的，像一片叶子的叶脉。

    > 原样保留这句观察。

    - **时间**：早上九点
    - **地点**：图书馆窗边
""".trimIndent()

internal enum class SourceQuotePreviewLayout(val hasIntro: Boolean, val hasFollowup: Boolean) {
    Only(false, false),
    AfterBubble(true, false),
    BetweenBubbles(true, true),
    BeforeBubble(false, true),
}

@Composable
internal fun ChatSourceQuotePreview(layout: SourceQuotePreviewLayout) {
    val messages = remember(layout) {
        buildList {
            if (layout != SourceQuotePreviewLayout.Only) {
                add(Message(role = "user", content = "把窗边的观察笔记原样发给我，我想复制。"))
            }
            if (layout.hasIntro) {
                add(Message(role = "assistant", content = "好呀，我把那篇观察笔记单独发给你。"))
            }
            add(Message(
                role = "assistant", content = PreviewSourceQuote, contentFormat = SourceQuoteFormat,
                sourceQuoteHasIntro = layout.hasIntro,
            ))
            if (layout.hasFollowup) {
                add(Message(role = "assistant", content = "这张纸鹤还在窗边，等下我们也可以去看看。"))
            }
        }
    }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        Text("紫悦", style = MaterialTheme.typography.titleLarge)
        messages.forEach { message ->
            MessageBubble(
                message = message,
                characterName = "紫悦",
                characterAvatarUrl = "",
                userAvatarUrl = "",
                apiBase = "",
                onCopy = {},
                onDelete = {},
            )
        }
    }
}
