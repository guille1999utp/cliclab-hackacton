package co.sientro.capture

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.content.pm.ApplicationInfo
import android.os.Build
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import java.util.concurrent.Executors

class BankAlertsService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    try {
      sbn?.let { handle(it) }
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
    }
  }

  override fun onListenerConnected() {
    try {
      val since = System.currentTimeMillis() - CATCH_UP_WINDOW_MS
      activeNotifications.orEmpty()
        .filter { it.postTime >= since }
        .sortedBy { it.postTime }
        .forEach { sbn ->
          try {
            handle(sbn)
          } catch (e: Exception) {
            Log.w(TAG, e.javaClass.simpleName)
          }
        }
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
    }
  }

  private fun handle(sbn: StatusBarNotification) {
    val notice = buildNotice(sbn) ?: return
    executor.execute {
      try {
        Sender.sendOrQueue(applicationContext, notice)
      } catch (e: Exception) {
        Log.w(TAG, e.javaClass.simpleName)
      }
    }
  }

  override fun onListenerDisconnected() {
    try {
      requestRebind(component(this))
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
    }
  }

  private fun buildNotice(sbn: StatusBarNotification): Notice? {
    val packageName = sbn.packageName ?: return null
    if (packageName == this.packageName) return null
    val notification = sbn.notification ?: return null
    if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return null
    if (sbn.isOngoing) return null
    val config = CaptureConfig.load(this) ?: return null

    val extras = notification.extras ?: Bundle.EMPTY
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
    val body = bodyOf(extras)
    val label = appLabel(packageName, extras)
    val listedPackage = config.packages.contains(packageName)

    val sender: String
    val text: String
    if (packageName == SHELL_PACKAGE && listedPackage) {
      if (config.bankNames.none { TextRules.containsWholeWord(title, it) }) return null
      sender = title
      text = compose(sender, "", body)
    } else {
      val isBank = listedPackage || (label != null && config.bankNames.any { TextRules.containsWholeWord(label, it) })
      if (!isBank) return null
      sender = label ?: packageName
      text = compose(sender, title, body)
    }

    if (!text.any { it.isDigit() }) return null
    if (!RecentNotices.claim(this, "$packageName|${text.hashCode()}")) return null

    val now = System.currentTimeMillis()
    val postTime = sbn.postTime
    val receivedAt = if (postTime > 0 && postTime <= now + MAX_FUTURE_MS) postTime else now
    return Notice.create("push", sender, packageName, text, receivedAt)
  }

  private fun bodyOf(extras: Bundle): String {
    val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim()
    if (!bigText.isNullOrEmpty()) return bigText
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim()
    if (!text.isNullOrEmpty()) return text
    val lines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
    return lines?.mapNotNull { it?.toString()?.trim() }?.filter { it.isNotEmpty() }?.joinToString("\n").orEmpty()
  }

  private fun compose(appName: String, title: String, body: String): String {
    val showTitle = title.isNotEmpty() && TextRules.normalize(title) != TextRules.normalize(appName)
    val content = when {
      showTitle && body.isNotEmpty() -> "$title. $body"
      showTitle -> title
      else -> body
    }
    return "$appName: $content".take(MAX_TEXT)
  }

  private fun appLabel(packageName: String, extras: Bundle): String? {
    val pm = packageManager
    try {
      val label = pm.getApplicationLabel(pm.getApplicationInfo(packageName, 0)).toString().trim()
      if (label.isNotEmpty()) return label
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
    }
    return try {
      val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        extras.getParcelable(EXTRA_APP_INFO, ApplicationInfo::class.java)
      } else {
        @Suppress("DEPRECATION")
        extras.getParcelable(EXTRA_APP_INFO)
      }
      info?.loadLabel(pm)?.toString()?.trim()?.ifEmpty { null }
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
      null
    }
  }

  companion object {
    private const val TAG = "SientroCapture"
    private const val SHELL_PACKAGE = "com.android.shell"
    private const val EXTRA_APP_INFO = "android.appInfo"
    private const val MAX_TEXT = 1_800
    private const val MAX_FUTURE_MS = 5 * 60 * 1000L
    private const val CATCH_UP_WINDOW_MS = 10 * 60 * 1000L
    private val executor = Executors.newSingleThreadExecutor()

    fun component(context: Context) = ComponentName(context, BankAlertsService::class.java)
  }
}
