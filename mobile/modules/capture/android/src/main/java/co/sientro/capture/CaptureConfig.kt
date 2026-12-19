package co.sientro.capture

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray

data class CaptureSettings(
  val apiUrl: String,
  val token: String,
  val smsSenders: List<String>,
  val smsKeywords: List<String>,
  val packages: List<String>,
  val bankNames: List<String>
)

object CaptureConfig {
  private const val PREFS = "co.sientro.capture.config"
  private const val API_URL = "apiUrl"
  private const val TOKEN = "token"
  private const val SMS_SENDERS = "smsSenders"
  private const val SMS_KEYWORDS = "smsKeywords"
  private const val PACKAGES = "packages"
  private const val BANK_NAMES = "bankNames"

  private fun prefs(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun save(context: Context, settings: CaptureSettings) {
    prefs(context).edit()
      .putString(API_URL, settings.apiUrl.trim().trimEnd('/'))
      .putString(TOKEN, settings.token.trim())
      .putString(SMS_SENDERS, toJson(settings.smsSenders))
      .putString(SMS_KEYWORDS, toJson(settings.smsKeywords))
      .putString(PACKAGES, toJson(settings.packages))
      .putString(BANK_NAMES, toJson(settings.bankNames))
      .commit()
  }

  fun clear(context: Context) {
    prefs(context).edit().clear().commit()
  }

  fun load(context: Context): CaptureSettings? {
    val prefs = prefs(context)
    val apiUrl = prefs.getString(API_URL, null).orEmpty()
    val token = prefs.getString(TOKEN, null).orEmpty()
    if (apiUrl.isBlank() || token.isBlank()) return null
    return CaptureSettings(
      apiUrl = apiUrl,
      token = token,
      smsSenders = fromJson(prefs.getString(SMS_SENDERS, null)),
      smsKeywords = fromJson(prefs.getString(SMS_KEYWORDS, null)),
      packages = fromJson(prefs.getString(PACKAGES, null)),
      bankNames = fromJson(prefs.getString(BANK_NAMES, null))
    )
  }

  fun isConfigured(context: Context): Boolean = load(context) != null

  private fun toJson(values: List<String>): String {
    val array = JSONArray()
    values.map { it.trim() }.filter { it.isNotEmpty() }.distinct().forEach { array.put(it) }
    return array.toString()
  }

  private fun fromJson(raw: String?): List<String> {
    if (raw.isNullOrBlank()) return emptyList()
    return try {
      val array = JSONArray(raw)
      (0 until array.length()).map { array.optString(it) }.filter { it.isNotBlank() }
    } catch (e: Exception) {
      emptyList()
    }
  }
}
