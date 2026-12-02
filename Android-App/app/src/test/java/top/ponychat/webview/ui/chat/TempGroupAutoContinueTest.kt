package top.ponychat.webview.ui.chat

import kotlinx.coroutines.Job
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import top.ponychat.webview.data.model.Message
import top.ponychat.webview.data.model.TempGroupParticipant
import top.ponychat.webview.data.model.TempGroupState
import top.ponychat.webview.data.repo.ChatDelta
import top.ponychat.webview.data.repo.parseTempGroupSseDelta

class TempGroupAutoContinueTest {

    private fun activeGroupState(
        active: Boolean = true,
        shouldAutoContinue: Boolean = true,
        autoContinueCount: Int = 1,
        maxAutoContinue: Int = 10,
    ) = TempGroupState(
        active = active,
        shouldAutoContinue = shouldAutoContinue,
        participants = listOf(
            TempGroupParticipant("pinkie_pie__u_1", "碧琪", isPrimary = true),
            TempGroupParticipant("marble_pie__u_1", "玉琪派", isPrimary = false),
        ),
        autoContinueCount = autoContinueCount,
        maxAutoContinue = maxAutoContinue,
    )

    private fun baseEligibleInput() = TempGroupAutoContinueGateInput(
        mode = "normal",
        tempGroupState = activeGroupState(),
        reenteredPending = false,
        isActivityResumed = true,
        isScreenInteractiveAndUnlocked = true,
        isOnChatPage = true,
        isDisplaySettingsOpen = false,
        isExportMode = false,
        isStreaming = false,
        isNormalGenerationStarted = false,
        isLoadingHistory = false,
        hasPendingNormalLocalUsers = false,
        inputText = "",
        isGroupContinueInFlight = false,
        hasActiveConversation = true,
        isErrorSuppressed = false,
    )

    @Test
    fun eligibilityGate_passesWhenEligibleAndEvenWhileTyping_andFailsWhenAnyBlockingGateIsFalse() {
        val base = baseEligibleInput()
        assertTrue(isTempGroupAutoContinueEligible(base))

        // Typing / non-blank input MUST NOT block auto-continue in a real group chat
        assertTrue(isTempGroupAutoContinueEligible(base.copy(inputText = "   ")))
        assertTrue(isTempGroupAutoContinueEligible(base.copy(inputText = "等一下，我也说一句")))

        // 1. Mode & active conversation
        assertFalse(isTempGroupAutoContinueEligible(base.copy(mode = "galgame")))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(mode = "galgame_lock")))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(hasActiveConversation = false)))

        // 2. Temp group state (active & shouldAutoContinue or reenteredPending)
        assertFalse(isTempGroupAutoContinueEligible(base.copy(tempGroupState = activeGroupState(active = false))))
        assertFalse(
            isTempGroupAutoContinueEligible(
                base.copy(
                    tempGroupState = activeGroupState(active = true, shouldAutoContinue = false),
                    reenteredPending = false,
                )
            )
        )
        assertTrue(
            isTempGroupAutoContinueEligible(
                base.copy(
                    tempGroupState = activeGroupState(active = true, shouldAutoContinue = false),
                    reenteredPending = true,
                )
            )
        )
        assertFalse(
            isTempGroupAutoContinueEligible(
                base.copy(
                    tempGroupState = activeGroupState(active = false, shouldAutoContinue = false),
                    reenteredPending = true,
                )
            )
        )

        // 3. Foreground lifecycle + screen interactive & unlocked
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isActivityResumed = false)))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isScreenInteractiveAndUnlocked = false)))

        // 4. On CHAT_PAGE, display settings closed, export mode inactive
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isOnChatPage = false)))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isDisplaySettingsOpen = true)))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isExportMode = true)))

        // 5. Idle (no streaming / normal generation / history loading / pending users / in-flight continue)
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isStreaming = true)))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isNormalGenerationStarted = true)))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isLoadingHistory = true)))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(hasPendingNormalLocalUsers = true)))
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isGroupContinueInFlight = true)))

        // Error suppression guard
        assertFalse(isTempGroupAutoContinueEligible(base.copy(isErrorSuppressed = true)))
    }

    @Test
    fun systemNotice_buildsUiOnlyPillMessage_preservedAcrossRefresh_withoutSettingNoReply() {
        val prevMsg = Message(
            id = "m1",
            role = "assistant",
            content = "我先回蛋糕店忙啦！",
            timestamp = 1_700_000_000_000L,
            messageId = "m1",
            sequenceNumber = 10,
            speakerCharacterId = "marble_pie__u_1",
            speakerName = "玉琪派",
        )
        val leaveNotice = buildUiOnlySystemNoticeMessage(
            noticeKind = SYSTEM_NOTICE_KIND_TEMP_GROUP_LEAVE,
            noticeText = "玉琪派离开了现场",
            existingMessages = listOf(prevMsg),
            nowMs = 1_699_999_999_000L,
        )
        assertNotNull(leaveNotice)
        val notice = leaveNotice!!
        assertTrue(notice.isNoReplyNotice())
        assertFalse(notice.isUser())
        assertFalse(notice.isAssistant())
        assertEquals(Message.ROLE_NO_REPLY_NOTICE, notice.role)
        assertEquals(SYSTEM_NOTICE_KIND_TEMP_GROUP_LEAVE, notice.noReplyKind)
        assertEquals("玉琪派离开了现场", notice.content)
        assertEquals(1_700_000_000_001L, notice.timestamp)
        assertNull(notice.sequenceNumber)

        assertNull(buildUiOnlySystemNoticeMessage(SYSTEM_NOTICE_KIND_TEMP_GROUP_DISSOLVED, "   ", listOf(prevMsg)))

        val refreshed = preserveUiOnlyNoReplyNotices(
            serverUiMessages = listOf(prevMsg),
            currentUiMessages = listOf(prevMsg, notice),
        )
        assertEquals(2, refreshed.size)
        assertEquals("m1", refreshed[0].id)
        assertTrue(refreshed[1].isNoReplyNotice())
        assertEquals("玉琪派离开了现场", refreshed[1].content)

        // Non-terminating stream simulation: system_notice does not flip noReplyReceived or stop following bubbles
        var noReplyReceived = false
        val collected = mutableListOf<String>()
        val events = listOf(
            ChatDelta.SystemNotice(SYSTEM_NOTICE_KIND_TEMP_GROUP_LEAVE, "玉琪派离开了现场"),
            ChatDelta.AssistantParagraph(
                id = "m2",
                content = "她走啦，就剩我们俩了！",
                index = 0,
                total = 1,
                sequenceNumber = 11,
                timestamp = 1_700_000_000_500L,
                speakerCharacterId = "pinkie_pie__u_1",
                speakerName = "碧琪",
            ),
            ChatDelta.Done(jobId = null),
        )
        for (delta in events) {
            when (delta) {
                is ChatDelta.SystemNotice -> {
                    val pill = buildUiOnlySystemNoticeMessage(delta.noticeKind, delta.noticeText, listOf(prevMsg))
                    if (pill != null) collected.add("pill:${pill.content}")
                }
                is ChatDelta.NoReply -> noReplyReceived = true
                is ChatDelta.AssistantParagraph -> collected.add("msg:${delta.content}")
                is ChatDelta.Done -> collected.add("done")
                else -> Unit
            }
        }
        assertFalse(noReplyReceived)
        assertEquals(
            listOf("pill:玉琪派离开了现场", "msg:她走啦，就剩我们俩了！", "done"),
            collected,
        )
    }

    @Test
    fun parseTempGroupSseDelta_parsesTempGroupStateAndSystemNoticePayloads() {
        val stateJson = """
            {
              "type": "temp_group_state",
              "active": true,
              "should_auto_continue": true,
              "participants": [
                {"character_id": "pinkie_pie__u_1", "name": "碧琪", "is_primary": true},
                {"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": false}
              ],
              "auto_continue_count": 3,
              "max_auto_continue": 10
            }
        """.trimIndent()

        val parsedState = parseTempGroupSseDelta(stateJson) as? ChatDelta.TempGroupStateEvent
        assertNotNull(parsedState)
        assertTrue(parsedState!!.state.active)
        assertTrue(parsedState.state.shouldAutoContinue)
        assertEquals(3, parsedState.state.autoContinueCount)
        assertEquals(10, parsedState.state.maxAutoContinue)
        assertEquals(2, parsedState.state.participants.size)
        assertEquals("pinkie_pie__u_1", parsedState.state.participants[0].characterId)
        assertEquals("碧琪", parsedState.state.participants[0].name)
        assertTrue(parsedState.state.participants[0].isPrimary)
        assertEquals("marble_pie__u_1", parsedState.state.participants[1].characterId)
        assertFalse(parsedState.state.participants[1].isPrimary)

        val leaveJson = """
            {"type": "system_notice", "notice_kind": "temp_group_leave", "notice_text": "玉琪派离开了现场"}
        """.trimIndent()
        val parsedLeave = parseTempGroupSseDelta(leaveJson) as? ChatDelta.SystemNotice
        assertNotNull(parsedLeave)
        assertEquals("temp_group_leave", parsedLeave!!.noticeKind)
        assertEquals("玉琪派离开了现场", parsedLeave.noticeText)

        val dissolvedJson = """
            {"type": "system_notice", "notice_kind": "temp_group_dissolved", "notice_text": "场景已切换，临时群聊已解散"}
        """.trimIndent()
        val parsedDissolved = parseTempGroupSseDelta(dissolvedJson) as? ChatDelta.SystemNotice
        assertNotNull(parsedDissolved)
        assertEquals("temp_group_dissolved", parsedDissolved!!.noticeKind)
        assertEquals("场景已切换，临时群聊已解散", parsedDissolved.noticeText)

        assertNull(parseTempGroupSseDelta("""{"type": "system_notice", "notice_kind": "temp_group_leave", "notice_text": "  "}"""))
        assertNull(parseTempGroupSseDelta("""{"type": "done"}"""))
        assertNull(parseTempGroupSseDelta("[DONE]"))
    }

    @Test
    fun controller_inChatPausesCancelAndAutoResume_whileTypingDoesNotCancel_andOnlySendCancels() {
        val controller = TempGroupAutoContinueController()
        controller.updateLifecycleAndScreen(isResumed = true, isScreenInteractiveAndUnlocked = true)
        controller.updateOnChatPage(true)
        controller.updateDisplaySettingsOpen(false)

        val gate = baseEligibleInput()
        assertTrue(controller.shouldStartNow(gate))

        // Lockscreen (ACTION_SCREEN_OFF -> ACTION_USER_PRESENT): cancels immediately and auto-resumes on unlock
        val jobLock = Job()
        controller.activeJob = jobLock
        assertFalse(
            controller.updateLifecycleAndScreen(
                isResumed = true,
                isScreenInteractiveAndUnlocked = false,
                tempGroupActive = true,
            )
        )
        assertTrue(jobLock.isCancelled)
        assertFalse(controller.shouldStartNow(gate))
        assertTrue(
            controller.updateLifecycleAndScreen(
                isResumed = true,
                isScreenInteractiveAndUnlocked = true,
                resumedFromPause = true,
                tempGroupActive = true,
            )
        )
        assertTrue(controller.shouldStartNow(gate))
        assertTrue(controller.consumeReenteredFlag())

        // App background (ON_PAUSE -> ON_RESUME): cancels immediately and auto-resumes on foreground return
        val jobBg = Job()
        controller.activeJob = jobBg
        assertFalse(
            controller.updateLifecycleAndScreen(
                isResumed = false,
                isScreenInteractiveAndUnlocked = true,
                tempGroupActive = true,
            )
        )
        assertTrue(jobBg.isCancelled)
        assertFalse(controller.shouldStartNow(gate))
        assertTrue(
            controller.updateLifecycleAndScreen(
                isResumed = true,
                isScreenInteractiveAndUnlocked = true,
                resumedFromPause = true,
                tempGroupActive = true,
            )
        )
        assertTrue(controller.shouldStartNow(gate))
        assertTrue(controller.consumeReenteredFlag())

        // Side pager (swipe away from CHAT_PAGE -> swipe back): cancels and auto-resumes immediately
        val jobPager = Job()
        controller.activeJob = jobPager
        assertFalse(controller.updateOnChatPage(false))
        assertTrue(jobPager.isCancelled)
        assertFalse(controller.shouldStartNow(gate))
        assertTrue(controller.updateOnChatPage(true))
        assertTrue(controller.shouldStartNow(gate))

        // Display settings (open -> close): cancels and auto-resumes immediately
        val jobSettings = Job()
        controller.activeJob = jobSettings
        assertFalse(controller.updateDisplaySettingsOpen(true))
        assertTrue(jobSettings.isCancelled)
        assertFalse(controller.shouldStartNow(gate))
        assertTrue(controller.updateDisplaySettingsOpen(false))
        assertTrue(controller.shouldStartNow(gate))

        // Export mode (enter -> exit): blocks while active and auto-resumes on exit
        assertFalse(controller.shouldStartNow(gate.copy(isExportMode = true)))
        assertTrue(controller.shouldStartNow(gate.copy(isExportMode = false)))

        // Typing into input box MUST NOT block eligibility or cancel auto-continue
        assertTrue(controller.shouldStartNow(gate.copy(inputText = "我也来说一句")))

        // Actually sending a message cancels in-flight job immediately and clears prior error suppression
        val jobSend = Job()
        controller.activeJob = jobSend
        controller.onStreamError()
        assertFalse(controller.shouldStartNow(gate))
        controller.cancel("user_send", clearErrorSuppression = true)
        assertTrue(jobSend.isCancelled)
        assertTrue(controller.shouldStartNow(gate))
    }

    @Test
    fun exitToCharacterList_terminatesActiveTempGroup_callsStopOnce_andNeverAutoResumesOnReentry() {
        val controller = TempGroupAutoContinueController()
        controller.updateLifecycleAndScreen(isResumed = true, isScreenInteractiveAndUnlocked = true)
        controller.updateOnChatPage(true)
        controller.updateDisplaySettingsOpen(false)

        var currentGroupState = activeGroupState(active = true, shouldAutoContinue = true)
        val inFlightJob = Job()
        controller.activeJob = inFlightJob
        controller.reenteredPending = true

        var stopCalls = 0
        currentGroupState = controller.terminateForExit(
            reason = "navigate_back_to_list",
            wasActive = currentGroupState.active,
        ) {
            stopCalls += 1
        }

        // Immediately cancels SSE, clears local state + reenteredPending, and fires stop endpoint once
        assertTrue(inFlightJob.isCancelled)
        assertFalse(controller.isInFlight())
        assertFalse(controller.reenteredPending)
        assertFalse(currentGroupState.active)
        assertFalse(currentGroupState.shouldAutoContinue)
        assertTrue(currentGroupState.participants.isEmpty())
        assertEquals(1, stopCalls)

        // Duplicate exit callback (e.g. ON_DESTROY right after onNavigateBack) is idempotent
        currentGroupState = controller.terminateForExit(
            reason = "chat_route_destroyed",
            wasActive = currentGroupState.active,
        ) {
            stopCalls += 1
        }
        assertEquals(1, stopCalls)

        // Re-entering the conversation from Character List NEVER auto-resumes
        controller.updateLifecycleAndScreen(
            isResumed = false,
            isScreenInteractiveAndUnlocked = false,
            tempGroupActive = currentGroupState.active,
        )
        assertTrue(
            controller.updateLifecycleAndScreen(
                isResumed = true,
                isScreenInteractiveAndUnlocked = true,
                resumedFromPause = false,
                tempGroupActive = currentGroupState.active,
            )
        )
        assertFalse(controller.reenteredPending)
        assertFalse(
            controller.shouldStartNow(
                baseEligibleInput().copy(
                    tempGroupState = currentGroupState,
                    reenteredPending = false,
                )
            )
        )
    }

    @Test
    fun titleSuffix_showsOnlyWhenNormalModeAndTempGroupActive() {
        assertEquals("（群聊）", TEMP_GROUP_TITLE_SUFFIX)

        // Active in normal mode -> show suffix (even if auto-continue is paused at cap)
        assertTrue(shouldShowTempGroupTitleSuffix("normal", activeGroupState(active = true, shouldAutoContinue = true)))
        assertTrue(shouldShowTempGroupTitleSuffix("normal", activeGroupState(active = true, shouldAutoContinue = false)))

        // Dissolved / inactive / default state -> hide suffix
        assertFalse(shouldShowTempGroupTitleSuffix("normal", activeGroupState(active = false, shouldAutoContinue = false)))
        assertFalse(shouldShowTempGroupTitleSuffix("normal", TempGroupState()))

        // Non-normal modes -> never show suffix
        assertFalse(shouldShowTempGroupTitleSuffix("galgame", activeGroupState(active = true)))
        assertFalse(shouldShowTempGroupTitleSuffix("galgame_lock", activeGroupState(active = true)))
        assertFalse(shouldShowTempGroupTitleSuffix("creation", activeGroupState(active = true)))
    }
}
