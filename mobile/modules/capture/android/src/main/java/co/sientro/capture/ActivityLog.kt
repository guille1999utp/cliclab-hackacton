package co.sientro.capture

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object ActivityLog {
  private const val PREFS = "co.sientro.capture.activity"
  private const val ENTRIES = "entries"
  private const val MAX_ENTRIES = 20
  private const val PREVIEW_LENGTH = 80

  const val SENT = "SENT"
  const val QUEUED = "QUEUED"
  const val DROPPED = "DROPPED"

  private val lock = Any()

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun record(context: Context, notice: Notice, result: String) {
    synchronized(lock) {
      val entries = read(context).filterNot { it.optString("id") == notice.id }.toMutableList()
      entries.add(
        0,
        JSONObject()
          .put("id", notice.id)
          .put("at", notice.receivedAt)
          .put("channel", notice.channel)
          .put("sender", notice.sender)
          .put("preview", notice.text.take(PREVIEW_LENGTH))
          .put("result", result)
      )
      entries.sortByDescending { it.optString("at") }
      write(context, entries.take(MAX_ENTRIES))
    }
  }

  fun list(context: Context): List<Map<String, String>> =
    synchronized(lock) {
      read(context).map { entry ->
        mapOf(
          "at" to entry.optString("at"),
          "channel" to entry.optString("channel"),
          "sender" to entry.optString("sender"),
          "preview" to entry.optString("preview"),
          "result" to entry.optString("result")
        )
      }
    }

  fun clear(context: Context) {
    synchronized(lock) {
      prefs(context).edit().remove(ENTRIES).commit()
    }
  }

  private fun read(context: Context): List<JSONObject> {
    val raw = prefs(context).getString(ENTRIES, null) ?: return emptyList()
    return try {
      val array = JSONArray(raw)
      (0 until array.length()).mapNotNull { array.optJSONObject(it) }
    } catch (e: Exception) {
      emptyList()
    }
  }

  private fun write(context: Context, entries: List<JSONObject>) {
    val array = JSONArray()
    entries.forEach { array.put(it) }
    prefs(context).edit().putString(ENTRIES, array.toString()).commit()
  }
}
