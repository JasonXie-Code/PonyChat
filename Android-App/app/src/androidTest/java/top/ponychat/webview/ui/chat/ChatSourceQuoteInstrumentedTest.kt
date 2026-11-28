package top.ponychat.webview.ui.chat

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Rect
import android.os.SystemClock
import android.view.MotionEvent
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test
import org.junit.runner.RunWith
import top.ponychat.webview.debug.DialogPreviewActivity
import top.ponychat.webview.debug.PreviewSourceQuote
import top.ponychat.webview.debug.SourceQuotePreviewLayout

@RunWith(AndroidJUnit4::class)
class ChatSourceQuoteInstrumentedTest {
    @Test fun precedingBubbleHidesTheQuoteAvatar() {
        verifyPreview(SourceQuotePreviewLayout.AfterBubble)
        verifyPreview(SourceQuotePreviewLayout.BetweenBubbles)
    }

    @Test fun leadingQuoteAvatarAlignsWithTheFollowingBubble() {
        val bounds = verifyPreview(SourceQuotePreviewLayout.BeforeBubble)
        assertEquals(bounds.bubbleLeft, bounds.quoteLeft)
    }

    @Test fun standaloneQuoteHasAnAvatar() {
        val standalone = verifyPreview(SourceQuotePreviewLayout.Only)
        val withFollowup = verifyPreview(SourceQuotePreviewLayout.BeforeBubble)
        assertEquals(withFollowup.bubbleLeft, standalone.quoteLeft)
    }

    private data class AvatarBounds(val quoteLeft: Int?, val bubbleLeft: Int?)

    private fun verifyPreview(layout: SourceQuotePreviewLayout): AvatarBounds {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val intent = Intent(instrumentation.targetContext, DialogPreviewActivity::class.java)
            .putExtra("source_quote", true)
            .putExtra("source_quote_layout", layout.name)
        return ActivityScenario.launch<DialogPreviewActivity>(intent).use { scenario ->
            val automation = instrumentation.uiAutomation
            val deadline = SystemClock.uptimeMillis() + 8_000
            var root: AccessibilityNodeInfo? = null
            var copy: AccessibilityNodeInfo? = null
            while (copy == null && SystemClock.uptimeMillis() < deadline) {
                root = automation.rootInActiveWindow
                copy = root?.find { it.contentDescription?.toString() == "复制 Markdown" }
                if (copy == null) SystemClock.sleep(100)
            }
            val rendered = root?.find {
                it.text?.toString()?.contains("晨光落在纸鹤的翅膀上。\n折痕") == true
            }
            assertNotNull("Markdown soft line breaks must be visible", rendered)
            assertEquals(layout.hasIntro, root?.find { it.text?.toString()?.contains("单独发给你") == true } != null)
            assertEquals(layout.hasFollowup, root?.find { it.text?.toString()?.contains("等下我们也可以去看看") == true } != null)
            val quoteAvatar = root?.find { it.contentDescription?.toString() == "消息角色主页" }
            assertEquals(!layout.hasIntro, quoteAvatar != null)
            val quoteBounds = quoteAvatar?.let { Rect().also(it::getBoundsInScreen) }
            // Both avatars use the same 40 dp component. Compare their centered
            // initials so minimum touch target padding does not affect the measurement.
            val quoteGlyph = root?.find {
                it.text?.toString() == "紫" && quoteBounds?.contains(it.screenBounds()) == true
            }
            val bubbleGlyph = root?.find {
                it.text?.toString() == "紫" && quoteBounds?.contains(it.screenBounds()) != true
            }
            if (!layout.hasIntro) assertNotNull("The standalone or leading quote must render an avatar", quoteGlyph)
            if (layout.hasFollowup) assertNotNull("The following bubble must keep its avatar", bubbleGlyph)
            assertNotNull("The Markdown copy button must be visible", copy)
            val bounds = Rect()
            copy!!.getBoundsInScreen(bounds)
            val touchStart = SystemClock.uptimeMillis()
            for (action in listOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
                val event = MotionEvent.obtain(
                    touchStart, SystemClock.uptimeMillis(), action,
                    bounds.exactCenterX(), bounds.exactCenterY(), 0,
                )
                try {
                    instrumentation.sendPointerSync(event)
                } finally {
                    event.recycle()
                }
            }
            instrumentation.waitForIdleSync()
            scenario.onActivity { activity ->
                val clipboard = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                assertEquals(PreviewSourceQuote, clipboard.primaryClip?.getItemAt(0)?.text?.toString())
            }
            AvatarBounds(quoteGlyph?.screenBounds()?.left, bubbleGlyph?.screenBounds()?.left)
        }
    }

    private fun AccessibilityNodeInfo.screenBounds(): Rect = Rect().also(::getBoundsInScreen)

    private fun AccessibilityNodeInfo.find(matches: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo? {
        if (matches(this)) return this
        for (index in 0 until childCount) {
            getChild(index)?.find(matches)?.let { return it }
        }
        return null
    }
}
