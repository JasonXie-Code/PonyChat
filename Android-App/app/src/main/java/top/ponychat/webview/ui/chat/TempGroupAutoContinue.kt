package top.ponychat.webview.ui.chat

import android.app.KeyguardManager
import android.content.Context
import android.os.PowerManager
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import top.ponychat.webview.data.model.Character
import top.ponychat.webview.data.model.ChatMessage
import top.ponychat.webview.data.model.GroupContinueRequest
import top.ponychat.webview.data.model.Message
import top.ponychat.webview.data.model.TempGroupState
import top.ponychat.webview.data.repo.ChatDelta
import top.ponychat.webview.util.DebugLog
import java.util.UUID
import kotlin.coroutines.coroutineContext

internal const val TEMP_GROUP_TITLE_SUFFIX = "（群聊）"

internal fun shouldShowTempGroupTitleSuffix(
    mode: String,
    tempGroupState: TempGroupState,
): Boolean = mode == "normal" && tempGroupState.active

internal fun shouldNotifyStopTempGroupOnExit(
    mode: String,
    tempGroupActive: Boolean,
    isStreaming: Boolean,
    isNormalGenerationStarted: Boolean,
): Boolean = tempGroupActive || (mode == "normal" && (isStreaming || isNormalGenerationStarted))

internal data class TempGroupForegroundEnvironment(
    val isActivityResumed: Boolean = false,
    val isScreenInteractiveAndUnlocked: Boolean = true,
    val isOnChatPage: Boolean = true,
    val isDisplaySettingsOpen: Boolean = false,
)

internal data class TempGroupAutoContinueGateInput(
    val mode: String,
    val tempGroupState: TempGroupState,
    val reenteredPending: Boolean,
    val isActivityResumed: Boolean,
    val isScreenInteractiveAndUnlocked: Boolean,
    val isOnChatPage: Boolean,
    val isDisplaySettingsOpen: Boolean,
    val isExportMode: Boolean,
    val isStreaming: Boolean,
    val isNormalGenerationStarted: Boolean,
    val isLoadingHistory: Boolean,
    val hasPendingNormalLocalUsers: Boolean,
    val inputText: String,
    val isGroupContinueInFlight: Boolean = false,
    val hasActiveConversation: Boolean = true,
    val isErrorSuppressed: Boolean = false,
)

internal fun isTempGroupAutoContinueEligible(input: TempGroupAutoContinueGateInput): Boolean {
    if (input.mode != "normal") return false
    if (!input.hasActiveConversation) return false
    if (input.isErrorSuppressed) return false
    val groupCanContinue = input.tempGroupState.active &&
        (input.tempGroupState.shouldAutoContinue || input.reenteredPending)
    if (!groupCanContinue) return false
    if (!input.isActivityResumed || !input.isScreenInteractiveAndUnlocked) return false
    if (!input.isOnChatPage || input.isDisplaySettingsOpen || input.isExportMode) return false
    if (
        input.isStreaming ||
        input.isNormalGenerationStarted ||
        input.isLoadingHistory ||
        input.hasPendingNormalLocalUsers ||
        input.isGroupContinueInFlight
    ) {
        return false
    }
    return true
}

internal class TempGroupAutoContinueController {
    var environment: TempGroupForegroundEnvironment = TempGroupForegroundEnvironment()
        private set
    var reenteredPending: Boolean = false
    var errorSuppressed: Boolean = false
    var terminatedForExit: Boolean = false
    var activeJob: Job? = null

    fun isInFlight(): Boolean = activeJob?.isActive == true

    fun cancel(reason: String, clearErrorSuppression: Boolean = false) {
        activeJob?.cancel(CancellationException(reason))
        activeJob = null
        if (clearErrorSuppression) {
            errorSuppressed = false
        }
        if (reason == "user_send") {
            terminatedForExit = false
        }
    }

    fun reset(reason: String) {
        cancel(reason, clearErrorSuppression = true)
        reenteredPending = false
        terminatedForExit = false
    }

    /**
     * Terminates the temporary group session when leaving chat back to Character List
     * (or switching characters/modes). Immediately cancels any in-flight SSE job,
     * clears local state and [reenteredPending], and fires [onStopRemote] once if active/in-flight.
     */
    fun terminateForExit(
        reason: String,
        wasActive: Boolean,
        onStopRemote: () -> Unit,
    ): TempGroupState {
        val shouldNotifyRemote = wasActive || isInFlight()
        reset(reason)
        terminatedForExit = true
        if (shouldNotifyRemote) {
            onStopRemote()
        }
        return TempGroupState()
    }

    fun updateLifecycleAndScreen(
        isResumed: Boolean,
        isScreenInteractiveAndUnlocked: Boolean,
        resumedFromPause: Boolean = false,
        tempGroupActive: Boolean = false,
    ): Boolean {
        val prev = environment
        environment = prev.copy(
            isActivityResumed = isResumed,
            isScreenInteractiveAndUnlocked = isScreenInteractiveAndUnlocked,
        )
        val allowedNow = isResumed && isScreenInteractiveAndUnlocked
        if (!allowedNow) {
            cancel("lifecycle_or_screen_blocked")
            return false
        }
        val returningFromBlocked = resumedFromPause ||
            !prev.isActivityResumed ||
            !prev.isScreenInteractiveAndUnlocked
        if (returningFromBlocked) {
            errorSuppressed = false
            if (tempGroupActive) {
                reenteredPending = true
            }
        }
        return true
    }

    fun updateOnChatPage(isOnChatPage: Boolean): Boolean {
        environment = environment.copy(isOnChatPage = isOnChatPage)
        if (!isOnChatPage) {
            cancel("left_chat_page")
            return false
        }
        return true
    }

    fun updateDisplaySettingsOpen(isOpen: Boolean): Boolean {
        environment = environment.copy(isDisplaySettingsOpen = isOpen)
        if (isOpen) {
            cancel("display_settings_open")
            return false
        }
        return true
    }

    fun shouldIgnoreServerState(state: TempGroupState): Boolean =
        state.active && terminatedForExit

    fun onTempGroupStateFromServer(
        state: TempGroupState,
        fromReenteredFetch: Boolean = false,
        cancelIfInactive: Boolean = true,
    ) {
        if (!state.active) {
            reenteredPending = false
            errorSuppressed = false
            if (cancelIfInactive) {
                cancel("temp_group_inactive")
            }
        } else if (fromReenteredFetch) {
            reenteredPending = true
            errorSuppressed = false
        } else {
            reenteredPending = false
        }
    }

    fun onStreamError() {
        errorSuppressed = true
        reenteredPending = false
    }

    fun shouldStartNow(input: TempGroupAutoContinueGateInput): Boolean =
        isTempGroupAutoContinueEligible(
            input.copy(
                reenteredPending = reenteredPending,
                isActivityResumed = environment.isActivityResumed,
                isScreenInteractiveAndUnlocked = environment.isScreenInteractiveAndUnlocked,
                isOnChatPage = environment.isOnChatPage,
                isDisplaySettingsOpen = environment.isDisplaySettingsOpen,
                isGroupContinueInFlight = isInFlight(),
                isErrorSuppressed = errorSuppressed,
            )
        )

    fun consumeReenteredFlag(): Boolean {
        val was = reenteredPending
        reenteredPending = false
        return was
    }
}

internal fun isDeviceScreenInteractiveAndUnlocked(context: Context): Boolean {
    val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
    val keyguardManager = context.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
    val isInteractive = powerManager?.isInteractive ?: true
    val isLocked = keyguardManager?.isKeyguardLocked ?: false
    return isInteractive && !isLocked
}

internal fun ChatViewModel.buildTempGroupGateInput(): TempGroupAutoContinueGateInput {
    val s = _state.value
    val hasActiveConversation = !s.character?.id.isNullOrBlank() && !s.conversationId.isNullOrBlank()
    return TempGroupAutoContinueGateInput(
        mode = s.mode,
        tempGroupState = s.tempGroupState,
        reenteredPending = tempGroupController.reenteredPending,
        isActivityResumed = tempGroupController.environment.isActivityResumed,
        isScreenInteractiveAndUnlocked = tempGroupController.environment.isScreenInteractiveAndUnlocked,
        isOnChatPage = tempGroupController.environment.isOnChatPage,
        isDisplaySettingsOpen = tempGroupController.environment.isDisplaySettingsOpen,
        isExportMode = s.isExportMode,
        isStreaming = s.isStreaming,
        isNormalGenerationStarted = normalGenerationStarted,
        isLoadingHistory = s.isLoadingHistory,
        hasPendingNormalLocalUsers = pendingNormalLocalUserKeys().isNotEmpty(),
        inputText = s.inputText,
        isGroupContinueInFlight = tempGroupController.isInFlight(),
        hasActiveConversation = hasActiveConversation,
        isErrorSuppressed = tempGroupController.errorSuppressed,
    )
}

internal fun ChatViewModel.applyTempGroupState(
    next: TempGroupState,
    fromReenteredFetch: Boolean = false,
    cancelIfInactive: Boolean = true,
) {
    if (_state.value.mode != "normal") return
    if (tempGroupController.shouldIgnoreServerState(next)) return
    tempGroupController.onTempGroupStateFromServer(
        next,
        fromReenteredFetch = fromReenteredFetch,
        cancelIfInactive = cancelIfInactive,
    )
    if (_state.value.tempGroupState != next) {
        _state.value = _state.value.copy(tempGroupState = next)
    }
}

internal fun ChatViewModel.appendUiOnlySystemNotice(
    noticeKind: String?,
    noticeText: String?,
) {
    val currentState = _state.value
    if (currentState.mode != "normal") return
    val notice = buildUiOnlySystemNoticeMessage(
        noticeKind = noticeKind,
        noticeText = noticeText,
        existingMessages = currentState.messages,
    ) ?: return
    _state.value = currentState.copy(
        messages = orderedUiMessages(currentState.messages + notice)
    )
}

internal fun ChatViewModel.cancelTempGroupAutoContinue(
    reason: String,
    clearErrorSuppression: Boolean = false,
) {
    tempGroupController.cancel(reason, clearErrorSuppression = clearErrorSuppression)
}

internal fun ChatViewModel.resetTempGroupState(reason: String) {
    tempGroupRefreshJob?.cancel()
    tempGroupRefreshJob = null
    tempGroupController.reset(reason)
    if (_state.value.tempGroupState != TempGroupState()) {
        _state.value = _state.value.copy(tempGroupState = TempGroupState())
    }
}

fun ChatViewModel.terminateTempGroupForExit(reason: String = "exit_to_character_list") {
    val snapshot = _state.value
    val characterId = snapshot.character?.id?.takeIf { it.isNotBlank() }
    val conversationId = snapshot.conversationId?.takeIf { it.isNotBlank() }
    val wasActive = shouldNotifyStopTempGroupOnExit(
        mode = snapshot.mode,
        tempGroupActive = snapshot.tempGroupState.active,
        isStreaming = snapshot.isStreaming,
        isNormalGenerationStarted = normalGenerationStarted,
    )
    tempGroupRefreshJob?.cancel()
    tempGroupRefreshJob = null
    val cleared = tempGroupController.terminateForExit(
        reason = reason,
        wasActive = wasActive,
    ) {
        if (characterId != null && conversationId != null) {
            CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
                chatRepo.stopTempGroupSession(characterId, conversationId)
            }
        }
    }
    if (snapshot.tempGroupState != cleared) {
        _state.value = snapshot.copy(tempGroupState = cleared)
    }
}

fun ChatViewModel.updateTempGroupLifecycleAndScreen(
    isResumed: Boolean,
    isScreenInteractiveAndUnlocked: Boolean,
    resumedFromPause: Boolean = false,
) {
    val allowed = tempGroupController.updateLifecycleAndScreen(
        isResumed = isResumed,
        isScreenInteractiveAndUnlocked = isScreenInteractiveAndUnlocked,
        resumedFromPause = resumedFromPause,
        tempGroupActive = _state.value.tempGroupState.active,
    )
    if (allowed) {
        maybeStartTempGroupAutoContinue("lifecycle_or_screen_ready")
    }
}

fun ChatViewModel.updateTempGroupOnChatPage(isOnChatPage: Boolean) {
    val allowed = tempGroupController.updateOnChatPage(isOnChatPage)
    if (allowed) {
        maybeStartTempGroupAutoContinue("returned_to_chat_page")
    }
}

fun ChatViewModel.updateTempGroupDisplaySettingsOpen(isOpen: Boolean) {
    val allowed = tempGroupController.updateDisplaySettingsOpen(isOpen)
    if (allowed) {
        maybeStartTempGroupAutoContinue("display_settings_closed")
    }
}

fun ChatViewModel.refreshTempGroupState(reentered: Boolean = false) {
    val snapshot = _state.value
    if (snapshot.mode != "normal") return
    val characterId = snapshot.character?.id?.takeIf { it.isNotBlank() } ?: return
    val conversationId = snapshot.conversationId?.takeIf { it.isNotBlank() } ?: return
    tempGroupRefreshJob?.cancel()
    tempGroupRefreshJob = viewModelScope.launch {
        val fetched = chatRepo.getTempGroupState(characterId, conversationId) ?: return@launch
        val latest = _state.value
        if (
            latest.mode != "normal" ||
            latest.character?.id != characterId ||
            latest.conversationId != conversationId
        ) {
            return@launch
        }
        applyTempGroupState(fetched, fromReenteredFetch = reentered && fetched.active)
        if (fetched.active) {
            maybeStartTempGroupAutoContinue("temp_group_state_fetched")
        }
    }
}

internal fun ChatViewModel.latestNonNoticeMessageId(): String? {
    val fromUi = _state.value.messages
        .lastOrNull { !it.isNoReplyNotice() }
        ?.let { msg ->
            msg.messageId?.takeIf { it.isNotBlank() } ?: msg.id.takeIf { it.isNotBlank() }
        }
    if (fromUi != null) return fromUi
    return sentMessages
        .lastOrNull { it.isHidden != true }
        ?.messageId
        ?.takeIf { it.isNotBlank() }
}

internal fun ChatViewModel.maybeStartTempGroupAutoContinue(reason: String) {
    val gateInput = buildTempGroupGateInput()
    if (!tempGroupController.shouldStartNow(gateInput)) return
    val snapshot = _state.value
    val character = snapshot.character ?: return
    val characterId = character.id?.takeIf { it.isNotBlank() } ?: return
    val conversationId = snapshot.conversationId?.takeIf { it.isNotBlank() } ?: return
    val reentered = tempGroupController.consumeReenteredFlag()
    DebugLog.d(
        TAG,
        "[TempGroup] Starting auto-continue reason=$reason char=${characterId.take(12)} conv=${conversationId.take(12)} reentered=$reentered"
    )
    startTempGroupContinueStream(
        character = character,
        characterId = characterId,
        conversationId = conversationId,
        reentered = reentered,
    )
}

private fun ChatViewModel.startTempGroupContinueStream(
    character: Character,
    characterId: String,
    conversationId: String,
    reentered: Boolean,
) {
    val request = GroupContinueRequest(
        characterId = characterId,
        conversationId = conversationId,
        clientId = "android",
        lastMessageId = latestNonNoticeMessageId(),
        mode = "normal",
        reentered = reentered,
    )
    val job = viewModelScope.launch(start = CoroutineStart.LAZY) {
        var accumulatedContent = ""
        var serverAssistantMessageId: String? = null
        var serverAssistantMessageIds: List<String> = emptyList()
        var receivedParagraphCount = 0
        var lastParagraphId: String? = null
        var receivedTempGroupStateEvent = false
        var errorOccurred = false
        var cancelledByServer = false
        var quotaExceeded = false
        var noReplyReceived = false
        var shouldChainNextTurn = false

        try {
            chatRepo.streamTempGroupContinue(request).collect { delta ->
                val cur = _state.value
                if (
                    cur.mode != "normal" ||
                    cur.character?.id != characterId ||
                    cur.conversationId != conversationId
                ) {
                    throw CancellationException("temp_group_scope_changed")
                }
                when (delta) {
                    is ChatDelta.TempGroupStateEvent -> {
                        receivedTempGroupStateEvent = true
                        applyTempGroupState(
                            delta.state,
                            fromReenteredFetch = false,
                            cancelIfInactive = false,
                        )
                    }
                    is ChatDelta.SystemNotice -> {
                        appendUiOnlySystemNotice(delta.noticeKind, delta.noticeText)
                    }
                    is ChatDelta.ServerAssistantId -> {
                        serverAssistantMessageId = delta.messageId
                    }
                    is ChatDelta.ServerAssistantIds -> {
                        serverAssistantMessageIds = delta.messageIds
                        serverAssistantMessageId = delta.messageIds.lastOrNull()
                    }
                    is ChatDelta.AssistantParagraph -> {
                        val paraId = delta.id ?: UUID.randomUUID().toString()
                        val isFirstPara = receivedParagraphCount == 0
                        upsertRealtimeAssistantParagraph(delta, paraId, isFirstPara, characterId)
                        receivedParagraphCount++
                        lastParagraphId = paraId
                    }
                    is ChatDelta.AssistantAsset -> {
                        val assetId = delta.messageId ?: UUID.randomUUID().toString()
                        val newMsg = Message(
                            id = assetId,
                            role = "assistant",
                            content = "",
                            timestamp = delta.timestamp ?: System.currentTimeMillis(),
                            isStreaming = false,
                            messageId = assetId,
                            sequenceNumber = delta.sequenceNumber,
                            attachments = listOf(delta.attachment),
                            speakerCharacterId = delta.speakerCharacterId,
                            speakerName = delta.speakerName,
                            speakerAvatar = delta.speakerAvatar,
                            autoScrollBatchIndex = delta.index,
                            autoScrollBatchTotal = delta.total,
                            allowRealtimeAnimation = !delta.displayOverdue,
                        )
                        upsertRealtimeAssistantMessage(
                            newMsg,
                            ChatMessage(
                                role = "assistant",
                                content = "",
                                messageId = assetId,
                                timestamp = newMsg.timestamp,
                                sequenceNumber = delta.sequenceNumber,
                                attachments = listOf(delta.attachment),
                                speakerCharacterId = delta.speakerCharacterId,
                                speakerName = delta.speakerName,
                                speakerAvatar = delta.speakerAvatar,
                            )
                        )
                        receivedParagraphCount++
                        lastParagraphId = assetId
                    }
                    is ChatDelta.Token -> {
                        accumulatedContent += delta.text
                    }
                    is ChatDelta.NoReply -> {
                        noReplyReceived = true
                        val curState = _state.value
                        if (curState.tempGroupState.shouldAutoContinue) {
                            _state.value = curState.copy(
                                tempGroupState = curState.tempGroupState.copy(shouldAutoContinue = false)
                            )
                        }
                        delta.noReplyHint?.takeIf { it.isNotBlank() }?.let { hint ->
                            appendUiOnlySystemNotice(delta.noReplyKind, hint)
                        }
                    }
                    is ChatDelta.Cancelled -> {
                        cancelledByServer = true
                    }
                    is ChatDelta.QuotaExceeded -> {
                        quotaExceeded = true
                        tempGroupController.onStreamError()
                        val curState = _state.value
                        _state.value = curState.copy(
                            quotaExceeded = true,
                            quotaExceededMessage = delta.message,
                            tempGroupState = curState.tempGroupState.copy(shouldAutoContinue = false),
                        )
                    }
                    is ChatDelta.Error -> {
                        errorOccurred = true
                        tempGroupController.onStreamError()
                        val curState = _state.value
                        _state.value = curState.copy(
                            tempGroupState = curState.tempGroupState.copy(shouldAutoContinue = false)
                        )
                        DebugLog.w(TAG, "[TempGroup] group-continue error (suppressed): ${delta.message}")
                    }
                    is ChatDelta.Usage -> {
                        _state.value = _state.value.copy(
                            contextUsedTokens = delta.totalTokens,
                            contextLimitTokens = delta.limitTokens,
                        )
                        checkAndAutoSummarize()
                    }
                    is ChatDelta.CrisisTriggered -> {
                        if (prefs.crisisHotlineEnabled) _showCrisisHotlineDialog.value = true
                    }
                    is ChatDelta.Done -> {
                        if (errorOccurred || cancelledByServer || quotaExceeded) {
                            return@collect
                        }
                        if (receivedParagraphCount == 0 && accumulatedContent.isNotBlank()) {
                            insertFinalNormalModeMessages(accumulatedContent, serverAssistantMessageIds)
                        }
                        if (receivedParagraphCount > 0 || accumulatedContent.isNotBlank()) {
                            val immediateMsgTs = sentMessages.lastOrNull { it.isHidden != true }?.timestamp?.takeIf { it > 0L }
                                ?: System.currentTimeMillis()
                            prefs.setModeLastChatTime(characterId, "normal", immediateMsgTs)
                            emitForegroundChatCompleted(
                                characterId = characterId,
                                mode = "normal",
                                timestamp = immediateMsgTs,
                                correlationId = lastParagraphId
                                    ?: serverAssistantMessageId
                                    ?: sentMessages.lastOrNull { it.role == "assistant" }?.messageId,
                                messageCount = serverAssistantMessageIds.size.takeIf { it > 0 }
                                    ?: receivedParagraphCount.takeIf { it > 0 }
                                    ?: 1,
                            )
                            triggerAutoSave(character)
                        }
                        if (!receivedTempGroupStateEvent) {
                            // Guard against busy-loop if server finishes without emitting updated temp_group_state.
                            val curState = _state.value
                            if (curState.tempGroupState.shouldAutoContinue) {
                                _state.value = curState.copy(
                                    tempGroupState = curState.tempGroupState.copy(shouldAutoContinue = false)
                                )
                            }
                        } else if (!noReplyReceived) {
                            shouldChainNextTurn = true
                        }
                    }
                    else -> Unit
                }
            }
        } catch (cancelled: CancellationException) {
            if (reentered && !receivedTempGroupStateEvent) {
                tempGroupController.reenteredPending = true
            }
            throw cancelled
        } catch (err: Throwable) {
            DebugLog.w(TAG, "[TempGroup] group-continue exception: ${err.message}", err)
            tempGroupController.onStreamError()
            val curState = _state.value
            _state.value = curState.copy(
                tempGroupState = curState.tempGroupState.copy(shouldAutoContinue = false)
            )
        } finally {
            if (tempGroupController.activeJob === coroutineContext[Job]) {
                tempGroupController.activeJob = null
            }
        }

        if (shouldChainNextTurn) {
            maybeStartTempGroupAutoContinue("group_continue_done")
        }
    }
    tempGroupController.activeJob = job
    job.start()
}
