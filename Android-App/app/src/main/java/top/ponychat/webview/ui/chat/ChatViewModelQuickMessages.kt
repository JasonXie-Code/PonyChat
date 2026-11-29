package top.ponychat.webview.ui.chat

import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import top.ponychat.webview.data.model.QuickMessage
import top.ponychat.webview.data.model.RandomEventContextMessage
import top.ponychat.webview.data.model.RandomEventRequest
import top.ponychat.webview.util.DebugLog
import top.ponychat.webview.util.toUserMessage
import kotlin.random.Random

internal const val RANDOM_EVENT_ANIMATION_MS = 700L

internal val ChatUiState.canRollRandomEvent: Boolean
    get() = mode == "normal" && character != null && !isLoadingHistory &&
        !quotaExceeded && randomEventRoll?.isGenerating != true

internal fun ChatViewModel.rollRandomEvent() {
    val snapshot = _state.value
    if (!snapshot.canRollRandomEvent) return
    val character = snapshot.character ?: return
    val username = prefs.username.takeIf { it.isNotBlank() } ?: return

    val sentAtMs = nextNormalUserSendTimestamp()
    val conversationId = ensureConversationId()
    val score = Random.nextInt(1, 7)
    val visibleMessages = snapshot.messages.filter {
        (it.isUser() || it.isAssistant()) && !it.isStreaming && !it.isError && !it.isRetracted
    }
    val request = RandomEventRequest(
        score = score,
        characterName = character.displayName().take(120),
        characterId = character.id,
        conversationId = conversationId,
        throughMessageId = visibleMessages.lastOrNull {
            !it.isPendingServerAccept && !it.messageId.isNullOrBlank()
        }?.messageId,
        messages = visibleMessages.takeLast(16).mapNotNull { message ->
            val content = splitMessageMedia(message.content).text.trim().takeLast(1000)
            if (content.isBlank()) null else RandomEventContextMessage(
                role = message.role,
                content = content,
                messageId = message.messageId,
                pending = message.isPendingServerAccept,
            )
        },
    )
    val pending = RandomEventRoll(conversationId)
    val rolled = pending.copy(score = score)
    _state.value = _state.value.copy(randomEventRoll = pending)
    viewModelScope.launch {
        fun isCurrentConversation(): Boolean {
            val current = _state.value
            return prefs.username == username && current.mode == "normal" &&
                current.character?.id == character.id && current.conversationId == conversationId
        }

        try {
            val content = coroutineScope {
                val event = async {
                    try {
                        Result.success(chatRepo.generateRandomEvent(request))
                    } catch (cancelled: CancellationException) {
                        throw cancelled
                    } catch (error: Exception) {
                        Result.failure(error)
                    }
                }
                delay(RANDOM_EVENT_ANIMATION_MS)
                if (_state.value.randomEventRoll === pending) {
                    _state.value = _state.value.copy(randomEventRoll = rolled)
                }
                event.await().getOrThrow()
            }
            if (isCurrentConversation()) sendQuickMessage(content, "random_event", sentAtMs)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            if (isCurrentConversation()) _snackbarMessages.emit(error.toUserMessage("随机事件生成失败，请重试"))
        } finally {
            val active = _state.value.randomEventRoll
            if (active === pending || active === rolled) {
                _state.value = _state.value.copy(randomEventRoll = rolled.copy(isGenerating = false))
            }
        }
    }
}

internal fun ChatViewModel.addQuickMessageImpl(title: String, content: String) {
    val username = prefs.username.takeIf { it.isNotBlank() } ?: return
    val body = content.trim()
    if (body.isBlank()) return
    viewModelScope.launch {
        chatRepo.addQuickMessage(username, title.trim(), body)
            .onSuccess { added ->
                val next = (_state.value.quickMessages + added).sortedWith(
                    compareBy<QuickMessage> { it.sortOrder }.thenBy { it.id }
                )
                localCache.saveQuickMessages(username, next)
                _state.value = _state.value.copy(quickMessages = next)
            }
            .onFailure { error ->
                DebugLog.w(TAG, "addQuickMessage failed: ${error.message}", error)
                _state.value = _state.value.copy(error = error.message ?: "添加系统指令失败")
            }
    }
}

internal fun ChatViewModel.updateQuickMessageImpl(message: QuickMessage) {
    val username = prefs.username.takeIf { it.isNotBlank() } ?: return
    if (message.content.isBlank() || message.id <= 0) return
    viewModelScope.launch {
        chatRepo.updateQuickMessage(message, username)
            .onSuccess {
                val next = _state.value.quickMessages.map {
                    if (it.id == message.id) message else it
                }.sortedWith(compareBy<QuickMessage> { it.sortOrder }.thenBy { it.id })
                localCache.saveQuickMessages(username, next)
                _state.value = _state.value.copy(quickMessages = next)
            }
            .onFailure { error ->
                DebugLog.w(TAG, "updateQuickMessage failed: ${error.message}", error)
                _state.value = _state.value.copy(error = error.message ?: "更新系统指令失败")
            }
    }
}

internal fun ChatViewModel.deleteQuickMessageImpl(messageId: Int) {
    val username = prefs.username.takeIf { it.isNotBlank() } ?: return
    if (messageId <= 0) return
    viewModelScope.launch {
        chatRepo.deleteQuickMessage(username, messageId)
            .onSuccess {
                val next = _state.value.quickMessages.filterNot { it.id == messageId }
                localCache.saveQuickMessages(username, next)
                _state.value = _state.value.copy(quickMessages = next)
            }
            .onFailure { error ->
                DebugLog.w(TAG, "deleteQuickMessage failed: ${error.message}", error)
                _state.value = _state.value.copy(error = error.message ?: "删除系统指令失败")
            }
    }
}
