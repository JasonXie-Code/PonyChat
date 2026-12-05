package top.ponychat.webview.ui.games

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import top.ponychat.webview.BuildConfig
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.ui.theme.PonyChatTheme
import java.io.ByteArrayInputStream
import kotlin.math.ceil

/**
 * In-app host for the web version of Ponyville, its creator and character gallery.
 */
class PixelPonyActivity : ComponentActivity() {

    companion object {
        const val EXTRA_START_PAGE = "start_page"
        const val EXTRA_CHAR_ID = "char_id"

        const val PAGE_MAP = "ponyville-map.html"
        const val PAGE_CREATOR = "pony-creator.html"
        const val PAGE_CHARACTERS = "certified-characters.html"

        private const val GAME_HOST = "pt.ponychat.org"
        private const val GAME_ORIGIN = "https://$GAME_HOST"
        private const val WEB_MESSAGE_BRIDGE = "PonyChatNative"

        private val ALLOWED_PAGES = setOf(PAGE_MAP, PAGE_CREATOR, PAGE_CHARACTERS)

        fun createIntent(
            context: Context,
            startPage: String = PAGE_MAP,
            charId: String? = null,
        ): Intent = Intent(context, PixelPonyActivity::class.java).apply {
            putExtra(EXTRA_START_PAGE, startPage)
            if (!charId.isNullOrBlank()) {
                putExtra(EXTRA_CHAR_ID, charId.trim())
            }
        }
    }

    private var webView: WebView? = null
    private val ponyFiles = PixelPonyFiles(this)
    private val ponyStorage by lazy { PixelPonyWebStorage(this) }
    private var lastGameUrl: String? = null
    private var currentPage by mutableStateOf(PAGE_MAP)
    private var isInitialLoading by mutableStateOf(true)
    private var failedUrl by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        configureWindow()

        val startPage = intent.getStringExtra(EXTRA_START_PAGE)
            ?.trim()
            ?.takeIf { it in ALLOWED_PAGES }
            ?: PAGE_MAP
        val charId = intent.getStringExtra(EXTRA_CHAR_ID)
            ?.trim()
            ?.takeIf { it.isNotEmpty() }

        applyPagePresentation(startPage)

        val initialUrl = buildInitialUrl(startPage, charId)
        val createdWebView = createGameWebView()
        webView = createdWebView
        val bridgeReady = installGameBridge(createdWebView)
        if (bridgeReady && ponyStorage.needsMigration) {
            ponyStorage.readLegacy { saved ->
                if (!isFinishing && !isDestroyed) {
                    if (saved != null) ponyStorage.prepareImport(createdWebView, GAME_ORIGIN, saved)
                    createdWebView.loadUrl(initialUrl)
                }
            }
        } else {
            createdWebView.loadUrl(initialUrl)
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val wv = webView
                if (wv != null && wv.canGoBack()) {
                    wv.goBack()
                } else {
                    finish()
                }
            }
        })

        val prefs = AppPreferences(this)
        setContent {
            PonyChatTheme(darkTheme = prefs.isDarkTheme, fontScale = prefs.fontScale) {
                val isMapPage = currentPage == PAGE_MAP
                val backdropColor = if (isMapPage) Color(0xFF16221A) else Color(0xFF222428)

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(backdropColor)
                ) {
                    AndroidView(
                        factory = { createdWebView },
                        modifier = Modifier
                            .fillMaxSize()
                            .then(if (isMapPage) Modifier else Modifier.systemBarsPadding())
                            .imePadding(),
                    )

                    AnimatedVisibility(
                        visible = isInitialLoading,
                        enter = fadeIn(tween(120)),
                        exit = fadeOut(tween(280)),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        PixelPonyLoadingOverlay()
                    }
                    failedUrl?.let { url ->
                        PixelPonyErrorOverlay(
                            onRetry = { createdWebView.loadUrl(url) },
                            onBack = { onBackPressedDispatcher.onBackPressed() },
                        )
                    }
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        if (currentPage == PAGE_MAP) {
            enterImmersiveMode()
        }
    }

    override fun onPause() {
        webView?.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        ponyStorage.closeLegacyView()
        webView?.let { wv ->
            wv.stopLoading()
            (wv.parent as? ViewGroup)?.removeView(wv)
            wv.destroy()
        }
        webView = null
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (currentPage == PAGE_MAP) {
            enterImmersiveMode()
        } else {
            exitImmersiveMode()
        }
        window.decorView.post { syncSafeAreaInsetsToWebView() }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && currentPage == PAGE_MAP) {
            enterImmersiveMode()
        }
    }

    private fun configureWindow() {
        enableEdgeToEdge()
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = android.graphics.Color.TRANSPARENT
        window.navigationBarColor = android.graphics.Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
    }

    private fun applyPagePresentation(pageName: String) {
        currentPage = pageName
        val isMap = pageName == PAGE_MAP
        // Support seamless portrait & landscape adaptation across all screens!
        if (requestedOrientation == ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED) {
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_FULL_USER
        }
        if (isMap) {
            enterImmersiveMode()
        } else {
            exitImmersiveMode()
        }
        window.decorView.post { syncSafeAreaInsetsToWebView() }
    }

    private fun syncSafeAreaInsetsToWebView() {
        if (currentPage != PAGE_MAP) return
        val wv = webView ?: return
        val rootInsets = ViewCompat.getRootWindowInsets(wv) ?: return
        val hudInsets = rootInsets.getInsetsIgnoringVisibility(
            WindowInsetsCompat.Type.statusBars() or
                WindowInsetsCompat.Type.captionBar() or
                WindowInsetsCompat.Type.displayCutout(),
        )
        val density = resources.displayMetrics.density.coerceAtLeast(1f)
        val top = ceil(hudInsets.top / density).toInt()
        val left = ceil(hudInsets.left / density).toInt()
        val right = ceil(hudInsets.right / density).toInt()
        val js = """
            (() => {
                const root = document.documentElement;
                if (root) {
                    root.style.setProperty('--safe-top', '${top}px');
                    root.style.setProperty('--safe-left', '${left}px');
                    root.style.setProperty('--safe-right', '${right}px');
                }
            })();
        """.trimIndent()
        wv.evaluateJavascript(js, null)
    }

    private fun enterImmersiveMode() {
        WindowCompat.getInsetsController(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }

    private fun exitImmersiveMode() {
        WindowCompat.getInsetsController(window, window.decorView).apply {
            show(WindowInsetsCompat.Type.systemBars())
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
    }

    private fun buildInitialUrl(startPage: String, charId: String?): String =
        if (charId != null) {
            "$GAME_ORIGIN/$startPage?char=${Uri.encode(charId)}"
        } else {
            "$GAME_ORIGIN/$startPage"
        }

    @SuppressLint("SetJavaScriptEnabled")
    @Suppress("DEPRECATION")
    private fun createGameWebView(): WebView {
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
        return WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
            setBackgroundColor(android.graphics.Color.parseColor("#16221A"))
            overScrollMode = View.OVER_SCROLL_NEVER
            ViewCompat.setOnApplyWindowInsetsListener(this) { view, insets ->
                syncSafeAreaInsetsToWebView()
                ViewCompat.onApplyWindowInsets(view, insets)
            }

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                allowFileAccess = false
                allowContentAccess = false
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                useWideViewPort = true
                loadWithOverviewMode = true
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView,
                    filePathCallback: ValueCallback<Array<Uri>>,
                    fileChooserParams: FileChooserParams,
                ): Boolean = if (extractAllowedPage(webView.url?.let(Uri::parse)) == PAGE_CREATOR) {
                    ponyFiles.chooseMark(filePathCallback)
                } else {
                    false
                }
            }
            webViewClient = PixelPonyWebViewClient()
        }
    }

    private fun installGameBridge(view: WebView): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) ||
            !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        ) return false

        val origin = setOf(GAME_ORIGIN)
        WebViewCompat.addWebMessageListener(view, WEB_MESSAGE_BRIDGE, origin) { _, message, source, isMainFrame, _ ->
            if (isMainFrame && isGameOrigin(source) && message.type == WebMessageCompat.TYPE_STRING) {
                handleGameMessage(message.data)
            }
        }
        val nativeAuthTokenJson = JSONObject.quote(AppPreferences(this).authToken.orEmpty())
        WebViewCompat.addDocumentStartJavaScript(
            view,
            """
            if (window === window.top) {
                const send = (action, fields) => PonyChatNative.postMessage(JSON.stringify({ action, ...fields }));
                const nativeAuthToken = $nativeAuthTokenJson;
                window.PonyChatAndroid = {
                    isAndroidApp: () => true,
                    supportsGifExport: true,
                    getAuthToken: () => nativeAuthToken,
                    close: () => send("close"),
                    toggleOrientation: () => send("toggleOrientation"),
                    saveBase64Image: (filename, dataUrl) => send("saveImage", { filename, dataUrl })
                };
            }
            """.trimIndent(),
            origin,
        )
        return true
    }

    private fun handleGameMessage(payload: String?) {
        if (payload == null || payload.length > 10 * 1024 * 1024 + 256 ||
            isFinishing || isDestroyed
        ) return

        val data = runCatching { JSONObject(payload) }.getOrNull() ?: return
        when (data.optString("action")) {
            "close" -> finish()
            "toggleOrientation" -> {
                requestedOrientation = if (resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE) {
                    ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                } else {
                    ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                }
            }
            "saveImage" -> ponyFiles.saveBase64Image(data.optString("filename"), data.optString("dataUrl"))
            "storageImported" -> ponyStorage.markImported()
        }
    }

    private inner class PixelPonyWebViewClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
            !request.isForMainFrame || extractAllowedPage(request.url) == null

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            if (isGameOrigin(request.url)) null else blockedResponse(403, "Forbidden")

        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
            val page = extractAllowedPage(url?.let(Uri::parse)) ?: return
            lastGameUrl = url
            failedUrl = null
            isInitialLoading = true
            applyPagePresentation(page)
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
            extractAllowedPage(url?.let(Uri::parse))?.let(::applyPagePresentation)
        }

        override fun onPageFinished(view: WebView, url: String?) {
            val page = extractAllowedPage(url?.let(Uri::parse)) ?: return
            if (url != lastGameUrl) return
            applyPagePresentation(page)
            syncSafeAreaInsetsToWebView()
            isInitialLoading = false
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) showLoadError(request.url)
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame) showLoadError(request.url)
        }

        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            handler.cancel()
            if (error.url == lastGameUrl) showLoadError(Uri.parse(error.url))
        }
    }

    private fun showLoadError(url: Uri) {
        if (extractAllowedPage(url) != null) {
            failedUrl = url.toString()
            isInitialLoading = false
        }
    }

    private fun isGameOrigin(uri: Uri): Boolean =
        uri.scheme == "https" && uri.host == GAME_HOST && uri.userInfo == null && (uri.port == -1 || uri.port == 443)

    private fun extractAllowedPage(uri: Uri?): String? {
        if (uri == null || !isGameOrigin(uri)) return null
        val path = uri.encodedPath.orEmpty()
        if (path.isEmpty() || path == "/") return PAGE_MAP
        return path.removePrefix("/").takeIf { it in ALLOWED_PAGES }
    }

    private fun blockedResponse(statusCode: Int, reason: String): WebResourceResponse =
        WebResourceResponse(
            "text/plain",
            "UTF-8",
            statusCode,
            reason,
            mapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(ByteArray(0)),
        )
}

@Composable
private fun PixelPonyLoadingOverlay() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF16221A)),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            CircularProgressIndicator(
                modifier = Modifier.size(40.dp),
                color = Color(0xFF8BE28B),
                trackColor = Color(0xFF284231),
                strokeWidth = 3.dp,
            )
            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = "正在进入像素小马谷...",
                color = Color(0xFFEAF7EC),
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "正在连接游戏站点",
                color = Color(0xFF9AC2A3),
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}

@Composable
private fun PixelPonyErrorOverlay(onRetry: () -> Unit, onBack: () -> Unit) {
    Box(
        modifier = Modifier.fillMaxSize().background(Color(0xFF16221A)),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("暂时无法连接像素小马谷", color = Color(0xFFEAF7EC))
            Row {
                TextButton(onClick = onRetry) { Text("重试", color = Color(0xFF8BE28B)) }
                TextButton(onClick = onBack) { Text("返回", color = Color(0xFFEAF7EC)) }
            }
        }
    }
}
