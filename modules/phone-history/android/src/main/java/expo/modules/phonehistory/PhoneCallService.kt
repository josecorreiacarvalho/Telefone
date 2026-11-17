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

    // Notifica a tela de chamada quando o Android confirma uma mudança de áudio.
    var audioRouteListener: (() -> Unit)? = null
  }

  override fun onCreate() {
    super.onCreate()
    current = this
  }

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
    calls.firstOrNull()?.let { showCall(it) }
  }

  private fun showCall(call: Call) {
    startActivity(Intent(this, PhoneCallActivity::class.java)
      .putExtra("callId", call.hashCode())
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  private fun publish(call: Call) {
    val id = call.hashCode()
    val ringing = call.state == Call.STATE_RINGING
    val channel = if (ringing) "incoming-call-alerts" else "ongoing-calls"
    notifications.createNotificationChannel(NotificationChannel(
      channel, if (ringing) "Chamadas recebidas" else "Chamadas em andamento",
      if (ringing) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_LOW
    ).apply {
      setShowBadge(false)
      if (!ringing) setSound(null, null)
    })
    fun action(command: String): PendingIntent {
      val intent = Intent(this, PhoneCallReceiver::class.java).apply {
        this.action = command
        putExtra("callId", id)
      }
      return PendingIntent.getBroadcast(this, id, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    PhoneCallReceiver.calls[id] = call
    val open = PendingIntent.getActivity(this, id,
      Intent(this, PhoneCallActivity::class.java).putExtra("callId", id),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val notification = Notification.Builder(this, channel)
      .setSmallIcon(android.R.drawable.sym_action_call)
      .setContentTitle(if (ringing) "Chamada recebida" else "Chamada em andamento")
      .setContentText(call.details.handle?.schemeSpecificPart ?: "Número desconhecido")
      .setCategory(Notification.CATEGORY_CALL)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setContentIntent(open)
      .setOngoing(true)
    if (ringing) notification.setFullScreenIntent(open, true)
    if (ringing && Build.VERSION.SDK_INT >= 31) {
      val caller = Person.Builder()
        .setName(call.details.handle?.schemeSpecificPart ?: "Número desconhecido")
        .setImportant(true)
        .build()
      val style = Notification.CallStyle.forIncomingCall(caller, action("end"), action("answer"))
      notification.setStyle(style)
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
