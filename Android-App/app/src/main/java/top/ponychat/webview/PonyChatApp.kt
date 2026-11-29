package top.ponychat.webview

import android.app.Application
import android.os.Build
import android.os.Handler
import android.os.Looper
import coil.ImageLoader
import coil.ImageLoaderFactory
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import coil.disk.DiskCache
import coil.memory.MemoryCache
import top.ponychat.webview.data.api.NetworkClient
import top.ponychat.webview.data.api.SyncWebSocketManager
import top.ponychat.webview.data.api.NetworkQualityCenter
import top.ponychat.webview.data.prefs.AppPreferences
import top.ponychat.webview.util.ChatEventBus
import top.ponychat.webview.util.DebugLog
import top.ponychat.webview.util.NotificationTrace
import top.ponychat.webview.util.RoleNotificationHelper

class PonyChatApp : Application(), ImageLoaderFactory {

    lateinit var prefs: AppPreferences
        private set

    override fun onCreate() {
        super.onCreate()
        val previousExceptionHandler = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            DebugLog.e("Uncaught", "thread=${thread.name} ${throwable.message}", throwable)
            @Suppress("DEPRECATION")
            previousExceptionHandler?.uncaughtException(thread, throwable)
        }
        prefs = AppPreferences(this)
        ChatEventBus.attach(prefs)
        NetworkClient.bindPreferences(prefs)
        NetworkQualityCenter.start(prefs)
        createNotificationChannels()
        if (prefs.isLoggedIn()) {
            NotificationTrace.log("app_onCreate", "cold_logged_in bind+conn_svc")
            SyncWebSocketManager.bindNotificationContext(this)
            Handler(Looper.getMainLooper()).post {
                ConnectionService.start(this)
            }
        }
    }

    override fun newImageLoader(): ImageLoader {
        // 图片也使用平台证书校验，禁止 HTTPS 重定向降级到 HTTP。
        val coilHttpClient = okhttp3.OkHttpClient.Builder()
            .followSslRedirects(false)
            .addInterceptor(NetworkClient.upgradeLegacyBackendInterceptor)
            .build()

        return ImageLoader.Builder(this)
            .okHttpClient(coilHttpClient)
            .components {
                if (Build.VERSION.SDK_INT >= 28) {
                    add(ImageDecoderDecoder.Factory())
                } else {
                    add(GifDecoder.Factory())
                }
            }
            .memoryCache {
                MemoryCache.Builder(this)
                    .maxSizePercent(0.25)
                    .build()
            }
            .diskCache {
                DiskCache.Builder()
                    .directory(cacheDir.resolve("coil_image_cache"))
                    .maxSizeBytes(100L * 1024 * 1024)
                    .build()
            }
            .crossfade(false)
            .build()
    }

    private fun createNotificationChannels() {
        RoleNotificationHelper.ensureRoleNotificationChannels(this)
    }
}
