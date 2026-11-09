package expo.modules.phonehistory

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.telecom.Call
import android.telecom.VideoProfile

@Suppress("DEPRECATION")
class PhoneCallReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val call = calls[intent.getIntExtra("callId", 0)] ?: return
    when (intent.action) {
      "answer" -> if (call.state == Call.STATE_RINGING) call.answer(VideoProfile.STATE_AUDIO_ONLY)
      "end" -> end(call)
    }
  }

  companion object {
    val calls = mutableMapOf<Int, Call>()
    fun end(call: Call) {
      if (call.state == Call.STATE_RINGING) call.reject(false, null) else call.disconnect()
    }
  }
}
