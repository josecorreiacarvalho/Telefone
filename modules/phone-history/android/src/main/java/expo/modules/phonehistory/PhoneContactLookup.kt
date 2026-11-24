package expo.modules.phonehistory

import android.content.Context
import android.net.Uri
import android.provider.ContactsContract.PhoneLookup
import android.telecom.Call
import android.telecom.TelecomManager
import android.telephony.PhoneNumberUtils

@Suppress("DEPRECATION")
internal object PhoneContactLookup {
  fun find(context: Context, call: Call): Pair<String, Uri?>? {
    val details = call.details
    if (details.handlePresentation != TelecomManager.PRESENTATION_ALLOWED) return null
    val number = details.handle?.schemeSpecificPart.orEmpty()
    val fallback = details.callerDisplayName?.takeIf {
      details.callerDisplayNamePresentation == TelecomManager.PRESENTATION_ALLOWED && it.isNotBlank()
    }
    val normalized = PhoneNumberUtils.normalizeNumber(number)
    val candidates = linkedSetOf(number, normalized)
    if (normalized.startsWith("+55") && normalized.length in 13..14) {
      candidates.add(normalized.substring(3))
    } else if (normalized.matches(Regex("[0-9]{10,11}"))) {
      candidates.add("+55$normalized")
    }
    for (candidate in candidates.filter { it.isNotBlank() }) {
      val uri = Uri.withAppendedPath(PhoneLookup.CONTENT_FILTER_URI, Uri.encode(candidate))
      try {
        context.contentResolver.query(uri, arrayOf(PhoneLookup.DISPLAY_NAME, PhoneLookup.PHOTO_URI, PhoneLookup.PHOTO_THUMBNAIL_URI), null, null, null)?.use { cursor ->
          if (cursor.moveToFirst()) {
            val name = cursor.getString(0).orEmpty().ifBlank { fallback.orEmpty() }
            val photo = (cursor.getString(1) ?: cursor.getString(2))?.let { Uri.parse(it) }
            if (name.isNotBlank() || photo != null) return Pair(name, photo)
          }
        }
      } catch (_: SecurityException) { break }
        catch (_: RuntimeException) { continue }
    }
    return fallback?.let { Pair(it, null) }
  }
}
