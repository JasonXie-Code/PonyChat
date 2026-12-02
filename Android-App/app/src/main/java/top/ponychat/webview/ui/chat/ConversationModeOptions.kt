package top.ponychat.webview.ui.chat

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp

private const val LockModeHoldMillis = 3_000L

@Composable
internal fun ConversationModeOptions(
    currentMode: String,
    canUseLockMode: Boolean,
    onModeSelected: (String) -> Unit,
) {
    val selectMode by rememberUpdatedState(onModeSelected)
    val lockModeActive = currentMode == "galgame_lock"
    SingleChoiceSegmentedButtonRow(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        SegmentedButton(
            selected = currentMode == "normal",
            onClick = { onModeSelected("normal") },
            shape = SegmentedButtonDefaults.itemShape(0, 3),
        ) { Text("普通", style = MaterialTheme.typography.labelMedium) }
        SegmentedButton(
            selected = currentMode == "creation",
            onClick = { onModeSelected("creation") },
            shape = SegmentedButtonDefaults.itemShape(1, 3),
        ) { Text("创造", style = MaterialTheme.typography.labelMedium) }
        SegmentedButton(
            selected = currentMode == "galgame" || lockModeActive,
            onClick = { onModeSelected("galgame") },
            shape = SegmentedButtonDefaults.itemShape(2, 3),
            modifier = if (canUseLockMode) Modifier.holdForLockMode { selectMode("galgame_lock") } else Modifier,
        ) { Text(if (lockModeActive) "锁分" else "游戏", style = MaterialTheme.typography.labelMedium) }
    }
}

private fun Modifier.holdForLockMode(onHold: () -> Unit): Modifier = pointerInput(Unit) {
    awaitEachGesture {
        awaitFirstDown(pass = PointerEventPass.Initial)
        val endedBeforeTimeout = withTimeoutOrNull(LockModeHoldMillis) {
            waitForUpOrCancellation(pass = PointerEventPass.Initial)
            true
        } ?: false
        if (!endedBeforeTimeout) {
            onHold()
            // Once the hold fires, swallow the release before SegmentedButton handles it as a click.
            do {
                val event = awaitPointerEvent(PointerEventPass.Initial)
                event.changes.forEach { it.consume() }
            } while (event.changes.any { it.pressed })
        }
    }
}
