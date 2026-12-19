package co.sientro.capture

import org.json.JSONObject
import java.text.Normalizer
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

data class Notice(
  val id: String,
  val channel: String,
  val sender: String,
  val app: String?,
  val text: String,
  val receivedAt: String
) {
  fun toBody(): String {
    val body = JSONObject()
      .put("source", channel)
      .put("sender", sender)
      .put("text", text)
      .put("receivedAt", receivedAt)
    if (app != null) body.put("app", app)
    return body.toString()
  }

  companion object {
    fun create(channel: String, sender: String, app: String?, text: String, receivedAtMillis: Long): Notice =
      Notice(UUID.randomUUID().toString(), channel, sender, app, text, isoUtc(receivedAtMillis))

    fun fromBody(id: String, channel: String, body: String): Notice {
      val json = JSONObject(body)
      return Notice(
        id = id,
        channel = channel,
        sender = json.optString("sender"),
        app = if (json.has("app")) json.optString("app") else null,
        text = json.optString("text"),
        receivedAt = json.optString("receivedAt")
      )
    }
  }
}

object TextRules {
  private val marks = Regex("\\p{Mn}+")

  fun normalize(value: String): String =
    marks.replace(Normalizer.normalize(value, Normalizer.Form.NFD), "").lowercase(Locale.ROOT).trim()

  fun containsWholeWord(haystack: String, word: String): Boolean {
    val needle = normalize(word)
    if (needle.isEmpty()) return false
    val pattern = Regex("(^|[^\\p{L}\\p{N}])" + Regex.escape(needle) + "($|[^\\p{L}\\p{N}])")
    return pattern.containsMatchIn(normalize(haystack))
  }
}

fun isoUtc(millis: Long): String {
  val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
  format.timeZone = TimeZone.getTimeZone("UTC")
  return format.format(Date(millis))
}
