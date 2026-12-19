package co.sientro.capture

import android.content.Context
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

enum class Outcome { SENT, RETRY, DROP }

object Sender {
  private const val TAG = "SientroCapture"
  private const val CONNECT_TIMEOUT_MS = 4_000
  private const val READ_TIMEOUT_MS = 5_000
  private const val INGEST_PATH = "/api/v1/ingest/phone"
  const val WORK_TAG = "co.sientro.capture.notice"

  fun sendOrQueue(context: Context, notice: Notice): String = record(context, notice, attempt(context, notice))

  fun attempt(context: Context, notice: Notice): Outcome {
    val config = CaptureConfig.load(context) ?: return Outcome.DROP
    return post(config, notice.toBody())
  }

  fun record(context: Context, notice: Notice, outcome: Outcome): String {
    val result = when (outcome) {
      Outcome.SENT -> ActivityLog.SENT
      Outcome.DROP -> ActivityLog.DROPPED
      Outcome.RETRY -> {
        enqueue(context, notice)
        ActivityLog.QUEUED
      }
    }
    ActivityLog.record(context, notice, result)
    return result
  }

  fun enqueue(context: Context, notice: Notice) {
    val request = OneTimeWorkRequestBuilder<SendWorker>()
      .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
      .setInputData(
        workDataOf(
          SendWorker.KEY_ID to notice.id,
          SendWorker.KEY_CHANNEL to notice.channel,
          SendWorker.KEY_BODY to notice.toBody()
        )
      )
      .addTag(WORK_TAG)
      .build()
    WorkManager.getInstance(context.applicationContext)
      .enqueueUniqueWork(uniqueName(notice.id), ExistingWorkPolicy.KEEP, request)
  }

  fun cancel(context: Context, notice: Notice) {
    WorkManager.getInstance(context.applicationContext).cancelUniqueWork(uniqueName(notice.id))
  }

  fun cancelAll(context: Context) {
    WorkManager.getInstance(context.applicationContext).cancelAllWorkByTag(WORK_TAG)
  }

  private fun uniqueName(id: String) = "$WORK_TAG.$id"

  private fun post(config: CaptureSettings, body: String): Outcome {
    var connection: HttpURLConnection? = null
    return try {
      connection = (URL(config.apiUrl + INGEST_PATH).openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = CONNECT_TIMEOUT_MS
        readTimeout = READ_TIMEOUT_MS
        doOutput = true
        useCaches = false
        setRequestProperty("Authorization", "Bearer ${config.token}")
        setRequestProperty("Content-Type", "application/json")
        setRequestProperty("Accept", "application/json")
      }
      connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
      val status = connection.responseCode
      try {
        (if (status >= 400) connection.errorStream else connection.inputStream)?.use { it.readBytes() }
      } catch (e: Exception) {
        Log.w(TAG, e.javaClass.simpleName)
      }
      classify(status)
    } catch (e: Exception) {
      Log.w(TAG, e.javaClass.simpleName)
      Outcome.RETRY
    } finally {
      connection?.disconnect()
    }
  }

  private fun classify(status: Int): Outcome = when {
    status in 200..299 -> Outcome.SENT
    status == 408 || status == 429 || status in 500..599 -> Outcome.RETRY
    status in 400..499 -> Outcome.DROP
    else -> Outcome.RETRY
  }
}

class SendWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    return try {
      val id = inputData.getString(KEY_ID) ?: return Result.success()
      val channel = inputData.getString(KEY_CHANNEL) ?: return Result.success()
      val body = inputData.getString(KEY_BODY) ?: return Result.success()
      if (!CaptureConfig.isConfigured(applicationContext)) return Result.success()
      val notice = Notice.fromBody(id, channel, body)
      when (Sender.attempt(applicationContext, notice)) {
        Outcome.SENT -> {
          ActivityLog.record(applicationContext, notice, ActivityLog.SENT)
          Result.success()
        }
        Outcome.DROP -> {
          ActivityLog.record(applicationContext, notice, ActivityLog.DROPPED)
          Result.success()
        }
        Outcome.RETRY -> {
          if (runAttemptCount + 1 >= MAX_ATTEMPTS) {
            ActivityLog.record(applicationContext, notice, ActivityLog.DROPPED)
            Result.failure()
          } else {
            ActivityLog.record(applicationContext, notice, ActivityLog.QUEUED)
            Result.retry()
          }
        }
      }
    } catch (e: Exception) {
      Log.w("SientroCapture", e.javaClass.simpleName)
      Result.failure()
    }
  }

  companion object {
    const val KEY_ID = "id"
    const val KEY_CHANNEL = "channel"
    const val KEY_BODY = "body"
    const val MAX_ATTEMPTS = 10
  }
}
