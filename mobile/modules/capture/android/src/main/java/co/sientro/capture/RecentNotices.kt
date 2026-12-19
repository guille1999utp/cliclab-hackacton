package co.sientro.capture

import android.content.Context
import org.json.JSONObject

object RecentNotices {
  private const val PREFS = "co.sientro.capture.recent"
  private const val KEYS = "keys"
  private const val WINDOW_MS = 10 * 60 * 1000L
  private const val MAX_KEYS = 64

  @Synchronized
  fun claim(context: Context, key: String): Boolean {
    val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val now = System.currentTimeMillis()
    val seen = read(prefs.getString(KEYS, null)).filterValues { now - it <= WINDOW_MS }.toMutableMap()
    if (seen.containsKey(key)) return false
    seen[key] = now
    val kept = seen.entries.sortedBy { it.value }.takeLast(MAX_KEYS)
    val json = JSONObject()
    kept.forEach { json.put(it.key, it.value) }
    prefs.edit().putString(KEYS, json.toString()).commit()
    return true
  }

  private fun read(raw: String?): Map<String, Long> {
    if (raw.isNullOrBlank()) return emptyMap()
    return try {
      val json = JSONObject(raw)
      json.keys().asSequence().associateWith { json.optLong(it) }
    } catch (e: Exception) {
      emptyMap()
    }
  }
}
