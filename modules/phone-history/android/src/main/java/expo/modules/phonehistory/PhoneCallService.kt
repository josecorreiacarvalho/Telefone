package expo.modules.phonehistory

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.os.Build
import android.content.Intent
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.InCallService

@Suppress("DEPRECATION")
class PhoneCallService : InCallService() {
  companion object {
    var current: PhoneCallService? = null
      private set
    var audioRouteListener: (() -> Unit)? = null
  }
  override fun onCreate() { super.onCreate(); current = this }
  override fun onCallAudioStateChanged(audioState: CallAudioState) {
    super.onCallAudioStateChanged(audioState)
    audioRouteListener?.invoke()
  }
  private val callbacks = mutableMapOf<Call, Call.Callback>()
  private val notifications get() = getSystemService(NotificationManager::class.java)
  override fun onCallAdded(call: Call) {
    super.onCallAdded(call)
    val callback = object : Call.Callback() {
      override fun onStateChanged(call: Call, state: Int) = publish(call)
      override fun onDetailsChanged(call: Call, details: Call.Details) = publish(call)
    }
    callbacks[call] = callback
    call.registerCallback(callback)
    publish(call)
    if (Build.VERSION.SDK_INT >= 29 && call.details.callDirection == Call.Details.DIRECTION_OUTGOING) showCall(call)
  }
  override fun onCallRemoved(call: Call) {
    callbacks.remove(call)?.let { call.unregisterCallback(it) }
    PhoneCallReceiver.calls.remove(call.hashCode())
    notifications.cancel(call.hashCode())
    super.onCallRemoved(call)
  }
  override fun onBringToForeground(showDialpad: Boolean) {
    val current = calls.firstOrNull { it.state == Call.STATE_ACTIVE }
      ?: calls.firstOrNull { it.state != Call.STATE_DISCONNECTED }
    current?.let { showCall(it, showDialpad) }
  }
  private fun showCall(call: Call, showDialpad: Boolean = false) {
    startActivity(Intent(this, PhoneCallActivity::class.java)
      .putExtra("callId", call.hashCode())
      .putExtra("showDialpad", showDialpad)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
  }
  private fun publish(call: Call) {
    val id = call.hashCode()
    val ringing = call.state == Call.STATE_RINGING
    val channel = if (ringing) "incoming-call-alerts" else "ongoing-calls"
    notifications.createNotificationChannel(NotificationChannel(
      channel, if (ringing) "Chamadas recebidas" else "Chamadas em andamento",
      if (ringing) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_LOW
    ).apply { setShowBadge(false); if (!ringing) setSound(null, null) })
    fun action(command: String): PendingIntent {
      val intent = Intent(this, PhoneCallReceiver::class.java).apply { this.action = command; putExtra("callId", id) }
      return PendingIntent.getBroadcast(this, id, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    PhoneCallReceiver.calls[id] = call
    val open = PendingIntent.getActivity(this, id,
      Intent(this, PhoneCallActivity::class.java).putExtra("callId", id).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val contact = PhoneContactLookup.find(this, call)
    val number = call.details.handle?.schemeSpecificPart ?: "Número desconhecido"
    val name = contact?.first?.takeIf { it.isNotBlank() } ?: number
    val photoBitmap = contact?.second?.let { photo ->
      try {
        val options = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(photo)?.use { android.graphics.BitmapFactory.decodeStream(it, null, options) }
        options.inSampleSize = 1
        while (maxOf(options.outWidth, options.outHeight) / options.inSampleSize > 256) options.inSampleSize *= 2
        options.inJustDecodeBounds = false
        contentResolver.openInputStream(photo)?.use { android.graphics.BitmapFactory.decodeStream(it, null, options) }
      } catch (_: Exception) { null }
    }
    val notification = Notification.Builder(this, channel)
      .setSmallIcon(android.R.drawable.sym_action_call)
      .setContentTitle(if (ringing) "Chamada recebida" else "Chamada em andamento")
      .setContentText(if (name == number) number else "$name · $number")
      .setCategory(Notification.CATEGORY_CALL)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setContentIntent(open).setOngoing(true)
    photoBitmap?.let { notification.setLargeIcon(it) }
    if (ringing) notification.setFullScreenIntent(open, true)
    if (ringing && Build.VERSION.SDK_INT >= 31) {
      val callerBuilder = Person.Builder().setName(name).setImportant(true)
      photoBitmap?.let { callerBuilder.setIcon(android.graphics.drawable.Icon.createWithBitmap(it)) }
      val caller = callerBuilder.build()
      notification.setStyle(Notification.CallStyle.forIncomingCall(caller, action("end"), action("answer")))
    } else {
      if (ringing) notification.addAction(Notification.Action.Builder(null, "Atender", action("answer")).build())
      notification.addAction(Notification.Action.Builder(null, if (ringing) "Recusar" else "Encerrar", action("end")).build())
    }
    notifications.notify(id, notification.build())
  }
  override fun onDestroy() {
    if (current === this) current = null
    audioRouteListener = null
    callbacks.forEach { (call, callback) ->
      call.unregisterCallback(callback)
      notifications.cancel(call.hashCode())
      PhoneCallReceiver.calls.remove(call.hashCode())
    }
    callbacks.clear()
    super.onDestroy()
  }
}
