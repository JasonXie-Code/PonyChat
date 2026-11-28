package top.ponychat.webview.ui.chat

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.FormatQuote
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import top.ponychat.webview.ui.common.PonyIconButton
import top.ponychat.webview.ui.creation.CreationMarkdown
import top.ponychat.webview.ui.creation.CreationReplyCopyButton
import top.ponychat.webview.ui.creation.CreationReplyHeader
import top.ponychat.webview.ui.creation.creationHapticAction

internal const val SourceQuoteFormat = "source_quote"
internal const val ChatMessageWidthFraction = 0.94f

@Composable
internal fun ChatSourceQuote(
    content: String,
    characterName: String,
    characterAvatar: String,
    apiBase: String,
    timestamp: Long,
    showTimestamp: Boolean,
    showAvatar: Boolean,
    onProfile: () -> Unit,
    onQuote: (() -> Unit)?,
    onDelete: () -> Unit,
    onAction: () -> Unit,
) {
    val feedback = creationHapticAction()
    val actionTint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = .75f)
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        Column(Modifier.fillMaxWidth(ChatMessageWidthFraction).padding(vertical = 4.dp)) {
            CreationReplyHeader(characterName, characterAvatar, apiBase, timestamp, showTimestamp, onProfile,
                showAvatar = showAvatar)
            Spacer(Modifier.height(18.dp))
            CreationMarkdown(content, Modifier.fillMaxWidth(), sourceQuote = true)
            Row(Modifier.padding(top = 8.dp)) {
                CreationReplyCopyButton(content, onCopied = onAction)
                PonyIconButton(
                    onClick = { feedback { onAction(); onDelete() } },
                    icon = Icons.Default.DeleteOutline, contentDescription = "删除回复", iconSize = 18.dp,
                    tint = actionTint,
                )
                if (onQuote != null) {
                    PonyIconButton(
                        onClick = { feedback { onAction(); onQuote() } },
                        icon = Icons.Default.FormatQuote, contentDescription = "引用", iconSize = 18.dp,
                        tint = actionTint,
                    )
                }
            }
        }
    }
}
