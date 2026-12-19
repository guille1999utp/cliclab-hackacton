package co.sientro.capture

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.provider.Telephony
import android.util.Log
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class SmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    try {
      if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
      val config = CaptureConfig.load(context) ?: return
      val receivedAt = System.currentTimeMillis()
      val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)?.filterNotNull().orEmpty()
      if (messages.isEmpty()) return
      val sender = messages.firstNotNullOfOrNull { it.displayOriginatingAddress ?: it.originatingAddress }.orEmpty()
      val text = messages.joinToString("") { it.displayMessageBody ?: it.messageBody.orEmpty() }
      if (!isBankSms(config, sender, text)) return
      val notice = Notice.create("sms", sender, null, text, receivedAt)
      dispatch(context.applicationContext, notice, goAsync())
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
    }
  }

  private fun dispatch(context: Context, notice: Notice, pending: PendingResult) {
    val settled = AtomicBoolean(false)
    val handler = Handler(Looper.getMainLooper())
    val watchdog = Runnable {
      if (settled.compareAndSet(false, true)) {
        try {
          Sender.record(context, notice, Outcome.RETRY)
        } catch (e: Exception) {
          Log.w(TAG, e.javaClass.simpleName)
        } finally {
          pending.finish()
        }
      }
    }
    handler.postDelayed(watchdog, DEADLINE_MS)
    executor.execute {
      try {
        val outcome = Sender.attempt(context, notice)
        if (settled.compareAndSet(false, true)) {
          handler.removeCallbacks(watchdog)
          try {
            Sender.record(context, notice, outcome)
          } finally {
            pending.finish()
          }
        } else if (outcome != Outcome.RETRY) {
          Sender.cancel(context, notice)
          ActivityLog.record(context, notice, if (outcome == Outcome.SENT) ActivityLog.SENT else ActivityLog.DROPPED)
        }
      } catch (e: Exception) {
        Log.w(TAG, e.javaClass.simpleName)
        if (settled.compareAndSet(false, true)) {
          handler.removeCallbacks(watchdog)
          try {
            Sender.record(context, notice, Outcome.RETRY)
          } catch (inner: Exception) {
            Log.w(TAG, inner.javaClass.simpleName)
          } finally {
            pending.finish()
          }
        }
      }
    }
  }

  companion object {
    private const val TAG = "SientroCapture"
    private const val DEADLINE_MS = 8_000L
    private val executor = Executors.newCachedThreadPool()

    fun isBankSms(config: CaptureSettings, sender: String, text: String): Boolean {
      val normalizedSender = TextRules.normalize(sender)
      if (config.smsSenders.any { TextRules.normalize(it) == normalizedSender }) return true
      val normalizedText = TextRules.normalize(text)
      return config.smsKeywords.any { keyword ->
        val normalizedKeyword = TextRules.normalize(keyword)
        normalizedKeyword.isNotEmpty() && normalizedText.contains(normalizedKeyword)
      }
    }
  }
}
