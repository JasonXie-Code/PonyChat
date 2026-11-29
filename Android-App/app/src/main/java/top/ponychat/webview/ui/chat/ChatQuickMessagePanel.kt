package top.ponychat.webview.ui.chat
import top.ponychat.webview.ui.common.dismissInputFocusOnTap
import top.ponychat.webview.ui.common.*

import androidx.compose.animation.animateContentSize
import android.Manifest
import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings as AndroidSettings
import android.provider.MediaStore
import android.view.View
import android.view.ViewTreeObserver
import android.view.WindowManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.util.Base64
import android.text.method.LinkMovementMethod
import android.util.TypedValue
import android.widget.TextView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.Velocity
import kotlinx.coroutines.withTimeoutOrNull
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.automirrored.filled.Subject
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.Textsms
import androidx.compose.material3.*
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.changedToDown
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.draw.BlurredEdgeTreatment
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.foundation.Canvas
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogWindowProvider
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.zIndex
import androidx.core.content.ContextCompat
import androidx.core.graphics.drawable.toBitmap
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat as ViewWindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import coil.compose.AsyncImage
import coil.imageLoader
import coil.request.ImageRequest
import io.noties.markwon.Markwon
import io.noties.markwon.ext.strikethrough.StrikethroughPlugin
import io.noties.markwon.ext.tables.TablePlugin
import io.noties.markwon.linkify.LinkifyPlugin
import kotlin.math.max
import kotlin.math.roundToInt
import kotlinx.coroutines.delay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import top.ponychat.webview.BackendStreamingVoiceBridge
import top.ponychat.webview.CompanionService
import top.ponychat.webview.CustomToast
import top.ponychat.webview.data.model.Character
import top.ponychat.webview.data.model.GalgameOptionItem
import top.ponychat.webview.data.model.ModelInfo
import top.ponychat.webview.data.model.Message
import top.ponychat.webview.data.model.QuickMessage
import top.ponychat.webview.data.model.QuotedMessage
import top.ponychat.webview.data.model.StickerAsset
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.ui.character.CharacterAvatar
import top.ponychat.webview.ui.common.PonyAvatar
import top.ponychat.webview.ui.common.PonyButton
import top.ponychat.webview.ui.common.PonyButtonStyle
import top.ponychat.webview.ui.common.PonyPromptBubble
import top.ponychat.webview.ui.common.WheelStringColumn
import top.ponychat.webview.ui.common.resolveAvatarUrlForApi
import top.ponychat.webview.ui.settings.CrisisHotlineDialog
import top.ponychat.webview.ui.theme.*
import top.ponychat.webview.util.ChatEventBus
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.input.KeyboardType
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale


private data class SystemInstructionCard(
    val kind: String,
    val title: String,
    val content: String,
    val icon: ImageVector,
)

private val defaultQuickMessages = listOf(
    SystemInstructionCard("thought", "心理活动", "请详细写出当前你的心理活动", Icons.Outlined.Textsms),
    SystemInstructionCard("body_state", "身体状态", "请详细写出当前你的身体状态", Icons.Filled.FavoriteBorder),
    SystemInstructionCard("visual", "环境描写", "请详细写出当前你看到的画面", Icons.Filled.LocalFlorist),
    SystemInstructionCard("story", "推进剧情", "请推进剧情发展", Icons.Filled.AutoStories),
)

internal val systemInstructionPanelHeight = 336.dp

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun QuickMessagePanel(
    quickMessages: List<QuickMessage>,
    isLoading: Boolean,
    randomEventRoll: RandomEventRoll?,
    canRollRandomEvent: Boolean,
    onRandomEventClick: () -> Unit,
    onSend: (String, String) -> Unit,
    onFill: (String) -> Unit,
    onAdd: (String, String) -> Unit,
    onUpdate: (QuickMessage) -> Unit,
    onDelete: (Int) -> Unit
) {
    var editingMessage by remember { mutableStateOf<QuickMessage?>(null) }
    var showEditor by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }
    var content by remember { mutableStateOf("") }
    val quickIconColors = ponyTintContainerColors(Primary)
    val quickFieldColors = ponyNeutralContainerColors(strong = true)

    fun openEditor(message: QuickMessage?) {
        editingMessage = message
        title = message?.title ?: ""
        content = message?.content ?: ""
        showEditor = true
    }

    if (showEditor) {
        Dialog(
            onDismissRequest = { showEditor = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                modifier = Modifier
                    .width(320.dp)
                    .wrapContentHeight().dismissInputFocusOnTap(),
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                tonalElevation = 4.dp
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 24.dp, vertical = 24.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .background(quickIconColors.container, shape = CircleShape)
                                .border(1.dp, quickIconColors.border, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Bolt,
                                contentDescription = null,
                                tint = quickIconColors.content,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Spacer(Modifier.width(12.dp))
                        Text(
                            text = if (editingMessage == null) "添加系统指令" else "编辑系统指令",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onBackground
                        )
                    }

                    Spacer(Modifier.height(20.dp))

                    Text(
                        "标题（可选）",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontWeight = FontWeight.Medium
                    )
                    Spacer(Modifier.height(8.dp))
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        color = quickFieldColors.container,
                        border = BorderStroke(1.dp, quickFieldColors.border)
                    ) {
                        Box(modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
                            androidx.compose.foundation.text.BasicTextField(
                                value = title,
                                onValueChange = { title = it.take(80) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                textStyle = MaterialTheme.typography.bodyMedium.copy(
                                    color = MaterialTheme.colorScheme.onBackground
                                ),
                                cursorBrush = SolidColor(Primary),
                                decorationBox = { inner ->
                                    if (title.isEmpty()) {
                                        Text(
                                            "不填则自动使用内容前几字",
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(0.45f)
                                        )
                                    }
                                    inner()
                                }
                            )
                        }
                    }

                    Spacer(Modifier.height(16.dp))

                    Text(
                        "指令内容",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontWeight = FontWeight.Medium
                    )
                    Spacer(Modifier.height(8.dp))
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        color = quickFieldColors.container,
                        border = BorderStroke(1.dp, quickFieldColors.border)
                    ) {
                        Box(modifier = Modifier.padding(14.dp)) {
                            androidx.compose.foundation.text.BasicTextField(
                                value = content,
                                onValueChange = { content = it.take(2000) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 88.dp),
                                textStyle = MaterialTheme.typography.bodyMedium.copy(
                                    color = MaterialTheme.colorScheme.onBackground
                                ),
                                cursorBrush = SolidColor(Primary),
                                decorationBox = { inner ->
                                    if (content.isEmpty()) {
                                        Text(
                                            "输入要发送的指令内容…",
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(0.45f)
                                        )
                                    }
                                    inner()
                                }
                            )
                        }
                    }

                    Spacer(Modifier.height(24.dp))

                    PonyButton(
                        text = "保存",
                        onClick = {
                            val existing = editingMessage
                            if (existing == null) {
                                onAdd(title.trim(), content.trim())
                            } else {
                                onUpdate(existing.copy(title = title.trim(), content = content.trim()))
                            }
                            showEditor = false
                        },
                        enabled = content.trim().isNotBlank(),
                        style = PonyButtonStyle.Primary,
                        height = 48.dp
                    )

                    if (editingMessage != null) {
                        Spacer(Modifier.height(8.dp))
                        PonyButton(
                            text = "删除这条指令",
                            onClick = {
                                editingMessage?.let { onDelete(it.id) }
                                showEditor = false
                            },
                            style = PonyButtonStyle.Danger,
                            height = 44.dp
                        )
                    }

                    Spacer(Modifier.height(2.dp))
                    TextButton(
                        onClick = { showEditor = false },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            "取消",
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }

    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant.copy(0.4f),
        modifier = Modifier.fillMaxWidth().animateContentSize()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = systemInstructionPanelHeight)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("系统指令", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            RandomEventCard(randomEventRoll, canRollRandomEvent, onRandomEventClick)

            defaultQuickMessages.chunked(2).forEach { cards ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    cards.forEach { card ->
                        Surface(
                            modifier = Modifier.weight(1f),
                            color = MaterialTheme.colorScheme.surface,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .combinedClickable(
                                        role = Role.Button,
                                        onClick = { onSend(card.content, card.kind) },
                                        onLongClick = { onFill(card.content) },
                                    )
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(card.icon, contentDescription = null, modifier = Modifier.size(18.dp))
                                Text(card.title, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "我的指令",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f)
                )
                TextButton(onClick = { openEditor(null) }) {
                    Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("添加")
                }
            }

            quickMessages.forEach { message ->
                QuickMessageRow(
                    title = message.title.ifBlank { message.content.take(24) },
                    content = message.content,
                    onSend = { onSend(message.content, "custom") },
                    onFill = { onFill(message.content) },
                    onEdit = { openEditor(message) }
                )
            }

            if (isLoading && quickMessages.isEmpty()) {
                top.ponychat.webview.ui.common.SkeletonCard(lines = 1)
            }
        }
    }
}

@Composable
private fun RandomEventCard(roll: RandomEventRoll?, enabled: Boolean, onClick: () -> Unit) {
    val score = roll?.score
    val rolling = roll?.isGenerating == true && score == null
    var animatedFace by remember { mutableIntStateOf(5) }
    LaunchedEffect(rolling) {
        if (rolling) {
            repeat(8) {
                animatedFace = animatedFace % 6 + 1
                delay(RANDOM_EVENT_ANIMATION_MS / 8)
            }
        }
    }
    val rotation by animateFloatAsState(
        targetValue = if (!rolling) 0f else if (animatedFace % 2 == 0) 22f else -22f,
        animationSpec = tween(80),
        label = "随机事件骰子",
    )
    val face = if (rolling) animatedFace else score ?: 5
    val pips = when (face) {
        1 -> listOf(4)
        2 -> listOf(2, 6)
        3 -> listOf(2, 4, 6)
        4 -> listOf(0, 2, 6, 8)
        5 -> listOf(0, 2, 4, 6, 8)
        else -> listOf(0, 2, 3, 5, 6, 8)
    }
    val accent = ponyTintContainerColors(Primary)
    Surface(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth(),
        color = accent.container,
        contentColor = accent.content,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, accent.border),
    ) {
        Row(
            modifier = Modifier.heightIn(min = 60.dp).padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Canvas(
                Modifier.size(34.dp)
                    .graphicsLayer { rotationZ = rotation }
                    .background(MaterialTheme.colorScheme.surface, RoundedCornerShape(8.dp))
                    .border(1.dp, accent.border, RoundedCornerShape(8.dp))
            ) {
                pips.forEach { pip ->
                    drawCircle(
                        color = accent.content,
                        radius = size.width * 0.063f,
                        center = Offset(
                            x = size.width * (0.25f + (pip % 3) * 0.25f),
                            y = size.height * (0.25f + (pip / 3) * 0.25f),
                        ),
                    )
                }
            }
            Column(modifier = Modifier.weight(1f)) {
                Text("随机事件", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                Text(
                    text = when {
                        rolling -> "掷骰中…"
                        roll?.isGenerating == true -> "生成中 · $score 点"
                        score != null -> "再掷一次 · 上次 $score 点"
                        else -> "掷骰改变当前剧情"
                    },
                    modifier = Modifier.padding(top = 1.dp),
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            Icon(Icons.Filled.ChevronRight, contentDescription = null, modifier = Modifier.size(18.dp))
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun QuickMessageRow(
    title: String,
    content: String,
    onSend: () -> Unit,
    onFill: () -> Unit,
    onEdit: () -> Unit
) {
    val rowContainerColor = MaterialTheme.colorScheme.surface
    val rowBorderColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.72f)
    val rowContentColor = MaterialTheme.colorScheme.onSurface
    val rowSecondaryColor = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.62f)
    Surface(
        color = rowContainerColor,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, rowBorderColor),
        shadowElevation = 1.dp,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .combinedClickable(onClick = onSend, onLongClick = onFill)
                .padding(start = 12.dp, end = 4.dp, top = 9.dp, bottom = 9.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.bodyMedium,
                    color = rowContentColor,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                if (content != title) {
                    Text(
                        text = content,
                        style = MaterialTheme.typography.bodySmall,
                        color = rowSecondaryColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            IconButton(onClick = onEdit, modifier = Modifier.size(36.dp)) {
                Icon(
                    imageVector = Icons.Filled.MoreVert,
                    contentDescription = "编辑系统指令",
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}

