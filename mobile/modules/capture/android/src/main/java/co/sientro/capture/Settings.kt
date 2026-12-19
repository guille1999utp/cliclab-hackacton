package co.sientro.capture

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings as AndroidSettings
import android.util.Log
import java.util.Locale

object Settings {
  private const val TAG = "SientroCapture"
  private const val ENABLED_LISTENERS = "enabled_notification_listeners"

  private val autostartBrands = setOf(
    "xiaomi", "redmi", "poco", "huawei", "honor", "oppo", "realme", "oneplus", "vivo", "samsung", "tecno", "infinix"
  )

  private val autostartScreens = listOf(
    ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
    ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
    ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"),
    ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity"),
    ComponentName("com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
    ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
    ComponentName("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
    ComponentName("com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"),
    ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
    ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"),
    ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"),
    ComponentName("com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"),
    ComponentName("com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"),
    ComponentName("com.samsung.android.sm_cn", "com.samsung.android.sm.ui.battery.BatteryActivity"),
    ComponentName("com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity")
  )

  fun hasNotificationAccess(context: Context): Boolean {
    val enabled = AndroidSettings.Secure.getString(context.contentResolver, ENABLED_LISTENERS) ?: return false
    val component = BankAlertsService.component(context)
    return enabled.split(":").any { entry ->
      ComponentName.unflattenFromString(entry) == component
    }
  }

  fun openNotificationAccessSettings(context: Context, activity: Activity?): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val detail = Intent(AndroidSettings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
        .putExtra(AndroidSettings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, BankAlertsService.component(context).flattenToString())
      if (start(context, activity, detail)) return true
    }
    return start(context, activity, Intent(AndroidSettings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
  }

  fun keepAliveStatus(context: Context): Map<String, Any> {
    val manufacturer = Build.MANUFACTURER.orEmpty()
    val brand = Build.BRAND.orEmpty()
    val needsAutostart = listOf(manufacturer, brand).any { it.lowercase(Locale.ROOT) in autostartBrands }
    return mapOf(
      "manufacturer" to manufacturer,
      "brand" to brand,
      "ignoringBatteryOptimizations" to isIgnoringBatteryOptimizations(context),
      "needsAutostart" to needsAutostart,
      "hasAutostartScreen" to (firstAutostartScreen(context) != null)
    )
  }

  fun openBatterySettings(context: Context, activity: Activity?): Boolean =
    start(context, activity, Intent(AndroidSettings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))

  fun openAutostartSettings(context: Context, activity: Activity?): Boolean {
    for (screen in autostartScreens) {
      if (start(context, activity, Intent().setComponent(screen))) return true
    }
    return openAppSettings(context, activity)
  }

  fun openAppSettings(context: Context, activity: Activity?): Boolean =
    start(
      context,
      activity,
      Intent(AndroidSettings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
    )

  private fun isIgnoringBatteryOptimizations(context: Context): Boolean =
    try {
      val power = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      power?.isIgnoringBatteryOptimizations(context.packageName) ?: false
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
      false
    }

  private fun firstAutostartScreen(context: Context): ComponentName? =
    autostartScreens.firstOrNull { screen ->
      try {
        context.packageManager.resolveActivity(Intent().setComponent(screen), PackageManager.MATCH_DEFAULT_ONLY) != null
      } catch (e: Exception) {
        false
      }
    }

  private fun start(context: Context, activity: Activity?, intent: Intent): Boolean =
    try {
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
      true
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
      false
    }
}
