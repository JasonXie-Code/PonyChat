package top.ponychat.webview.util

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import java.util.Locale

/**
 * 电池优化白名单（后台无限制）检查与一键跳转引导。
 *
 * 切后台或息屏后，未加入电池优化白名单的应用会受 Doze 与国产 ROM 后台冻结限制，
 * 导致 WebSocket 心跳中断、通知延迟。引导用户设为「无限制」可显著改善后台即时性。
 */
object BatteryOptimizationHelper {

    fun isIgnoringBatteryOptimizations(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
        val app = context.applicationContext
        val pm = app.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return false
        return runCatching { pm.isIgnoringBatteryOptimizations(app.packageName) }.getOrDefault(false)
    }

    @SuppressLint("BatteryLife")
    fun requestIgnoreBatteryOptimizations(context: Context) {
        val app = context.applicationContext
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val directIntent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:${app.packageName}")
            }
            if (tryStartActivity(context, app, directIntent)) return

            val listIntent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            if (tryStartActivity(context, app, listIntent)) return
        }
        val detailsIntent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", app.packageName, null)
        }
        tryStartActivity(context, app, detailsIntent)
    }

    fun oemKeepAliveHint(manufacturer: String = Build.MANUFACTURER.orEmpty()): String {
        val m = manufacturer.trim().lowercase(Locale.ROOT)
        return when {
            m.contains("xiaomi") || m.contains("redmi") || m.contains("poco") ->
                "澎湃OS / MIUI 建议同时在应用信息中开启「无限制」省电策略与「自启动」"
            m.contains("oppo") || m.contains("oneplus") || m.contains("realme") ->
                "ColorOS 建议开启「允许完全后台行为」与「允许自启动」"
            m.contains("vivo") || m.contains("iqoo") ->
                "OriginOS 建议开启「允许后台高耗电」与「自启动」"
            m.contains("huawei") || m.contains("honor") ->
                "建议在应用启动管理中改为手动管理，开启「允许后台活动」"
            else ->
                "允许后台无限制运行，减少息屏或切后台时消息延迟"
        }
    }

    private fun tryStartActivity(context: Context, app: Context, intent: Intent): Boolean {
        return try {
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            try {
                app.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                true
            } catch (_: Exception) {
                false
            }
        }
    }
}
