package expo.modules.phonehistory

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.content.Intent
import android.os.Build
import android.os.PowerManager
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.InCallService
import android.telecom.VideoProfile

@Suppress("DEPRECATION")
class PhoneCallService : InCallService() {

  companion object {
    var current: PhoneCallService? = null
      private set

    var audioRouteListener: (() -> Unit)? = null
  }

  private lateinit var callOverlay: PhoneCallOverlay

  private var overlayCall: Call? = null

  private val openedCalls = mutableSetOf<Call>()

  private val callbacks = mutableMapOf<Call, Call.Callback>()

  private val notifications
    get() = getSystemService(NotificationManager::class.java)

  override fun onCreate() {
    super.onCreate()

    current = this

    callOverlay = PhoneCallOverlay(this)
  }

  override fun onCallAudioStateChanged(audioState: CallAudioState) {
    super.onCallAudioStateChanged(audioState)

    audioRouteListener?.invoke()
  }

  override fun onCallAdded(call: Call) {
    super.onCallAdded(call)

    PhoneCallReceiver.calls[call.hashCode()] = call

    var incoming =
      call.state == Call.STATE_RINGING ||
        (Build.VERSION.SDK_INT >= 29 &&
          call.details.callDirection == Call.Details.DIRECTION_INCOMING)
    var openedActive = false

    val callback = object : Call.Callback() {

      override fun onStateChanged(call: Call, state: Int) {

        if (state == Call.STATE_RINGING) {
          incoming = true
        }

        if (state != Call.STATE_RINGING) {
          hideOverlay(call)
        }

        publish(call)
        if (state == Call.STATE_SELECT_PHONE_ACCOUNT) {
          showCall(call)
        }

        if (
          incoming &&
          state == Call.STATE_ACTIVE &&
          !openedActive
        ) {
          openedActive = showCall(call)
        }
      }

      override fun onDetailsChanged(
        call: Call,
        details: Call.Details
      ) {
        publish(call)
      }
    }

    callbacks[call] = callback

    call.registerCallback(callback)

    publish(call)

    val keyguard = getSystemService(KeyguardManager::class.java)
    val power = getSystemService(PowerManager::class.java)

    if (
      call.state == Call.STATE_RINGING &&
      (keyguard.isKeyguardLocked || !power.isInteractive)
    ) {
      showCall(call)
        } else if (
        call.state == Call.STATE_SELECT_PHONE_ACCOUNT ||
        (
          Build.VERSION.SDK_INT >= 29 &&
          call.details.callDirection ==
            Call.Details.DIRECTION_OUTGOING
        )
      ) {
        showCall(call)
      }
  }

  override fun onCallRemoved(call: Call) {

    hideOverlay(call)

    openedCalls.remove(call)

    callbacks.remove(call)?.let {
      call.unregisterCallback(it)
    }

    PhoneCallReceiver.calls.remove(call.hashCode())

    notifications.cancel(call.hashCode())

    super.onCallRemoved(call)
  }

  override fun onBringToForeground(showDialpad: Boolean) {

    val active = calls.firstOrNull {
      it.state == Call.STATE_ACTIVE
    } ?: calls.firstOrNull {
      it.state != Call.STATE_DISCONNECTED
    }

    active?.let {
      showCall(it, showDialpad)
    }
  }

  private fun callIntent(
    call: Call,
    answer: Boolean = false,
    showDialpad: Boolean = false
  ): Intent {

    return Intent(this, PhoneCallActivity::class.java)
      .setAction(
        if (answer) {
          "expo.modules.phonehistory.ANSWER_CALL"
        } else {
          "expo.modules.phonehistory.OPEN_CALL"
        }
      )
      .putExtra("callId", call.hashCode())
      .putExtra("showDialpad", showDialpad)
      .addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_SINGLE_TOP or
        Intent.FLAG_ACTIVITY_CLEAR_TOP
      )
  }

  private fun showCall(
    call: Call,
    showDialpad: Boolean = false,
    answer: Boolean = false
  ): Boolean {

    return try {

      startActivity(
        callIntent(call, answer, showDialpad)
      )

      openedCalls.add(call)

      hideOverlay(call)

      true

    } catch (error: Exception) {

      android.util.Log.e(
        "PhoneCallService",
        "Não foi possível abrir a chamada.",
        error
      )

      false
    }
  }

  private fun hideOverlay(call: Call) {

    if (overlayCall === call) {

      callOverlay.hide()

      overlayCall = null
    }
  }

  private fun showIncomingOverlay(call: Call): Boolean {

    if (call.state != Call.STATE_RINGING) {
      return false
    }

    if (openedCalls.contains(call)) {
      return false
    }

    val keyguard =
      getSystemService(KeyguardManager::class.java)

    val power =
      getSystemService(PowerManager::class.java)

    // Com a tela bloqueada ou apagada,
    // utilizamos a notificação em tela cheia.

    if (keyguard.isKeyguardLocked || !power.isInteractive) {

      hideOverlay(call)

      if (Build.VERSION.SDK_INT >= 34 &&
        !notifications.canUseFullScreenIntent()
      ) {
        android.util.Log.w("PhoneCallService", "Permissão de tela cheia desativada.")
      }

      return false
    }

    if (overlayCall === call) {
      return true
    }

    // Evita substituir um card de outra chamada.

    if (overlayCall != null) {
      return false
    }

    val displayed = try {

      callOverlay.show(

        call = call,

        onOpen = {

          if (call.state == Call.STATE_RINGING) {
            showCall(call)
          }
        },

        onAnswer = {

          if (call.state == Call.STATE_RINGING) {

            // Solicita a abertura da nossa tela,
            // enquanto o card ainda está visível.

            showCall(call, answer = true)

            // Garante a ação de atender mesmo se
            // o Android impedir a abertura da tela.

            if (call.state == Call.STATE_RINGING) {
              call.answer(VideoProfile.STATE_AUDIO_ONLY)
            }

            hideOverlay(call)
          }
        },

        onReject = {

          hideOverlay(call)

          PhoneCallReceiver.end(call)
        }
      )

    } catch (error: Exception) {

      android.util.Log.e(
        "PhoneCallService",
        "Não foi possível exibir o card.",
        error
      )

      false
    }

    if (displayed) {
      overlayCall = call
    }

    return displayed
  }

  private fun publish(call: Call) {

    val id = call.hashCode()

    if (call.state == Call.STATE_DISCONNECTED) {

      hideOverlay(call)

      notifications.cancel(id)

      return
    }

    PhoneCallReceiver.calls[id] = call

    val ringing = call.state == Call.STATE_RINGING

    val customCard =
      ringing && showIncomingOverlay(call)

    if (!ringing) {
      hideOverlay(call)
    }

    val channel = when {

      ringing && customCard ->
        "incoming-call-overlay"

      ringing ->
        "incoming-call-alerts-v2"

      else ->
        "ongoing-calls"
    }

    val channelName = when {

      ringing && customCard ->
        "Card personalizado"

      ringing ->
        "Chamadas recebidas"

      else ->
        "Chamadas em andamento"
    }

    val importance =
      if (ringing && !customCard) {
        NotificationManager.IMPORTANCE_HIGH
      } else {
        NotificationManager.IMPORTANCE_LOW
      }

    notifications.createNotificationChannel(

      NotificationChannel(
        channel,
        channelName,
        importance
      ).apply {

        setShowBadge(false)

        if (ringing && !customCard) {
          lockscreenVisibility = Notification.VISIBILITY_PRIVATE
        }

        if (!ringing || customCard) {
          setSound(null, null)
          enableVibration(false)
        }
      }
    )

    fun action(command: String): PendingIntent {

      val intent = Intent(
        this,
        PhoneCallReceiver::class.java
      ).apply {

        this.action = command

        putExtra("callId", id)
      }

      return PendingIntent.getBroadcast(
        this,
        id,
        intent,
        PendingIntent.FLAG_IMMUTABLE or
          PendingIntent.FLAG_UPDATE_CURRENT
      )
    }

    val open = PendingIntent.getActivity(
      this,
      id,
      callIntent(call),
      PendingIntent.FLAG_IMMUTABLE or
        PendingIntent.FLAG_UPDATE_CURRENT
    )

    val answer = PendingIntent.getActivity(
      this,
      id,
      callIntent(call, answer = true),
      PendingIntent.FLAG_IMMUTABLE or
        PendingIntent.FLAG_UPDATE_CURRENT
    )

    val contact = PhoneContactLookup.find(this, call)

    val number =
      call.details.handle?.schemeSpecificPart
        ?: "Número desconhecido"

    val name =
      contact?.first?.takeIf { it.isNotBlank() }
        ?: number

    val photoBitmap = contact?.second?.let { photo ->

      try {

        val options =
          android.graphics.BitmapFactory.Options().apply {
            inJustDecodeBounds = true
          }

        contentResolver.openInputStream(photo)?.use {
          android.graphics.BitmapFactory.decodeStream(
            it,
            null,
            options
          )
        }

        options.inSampleSize = 1

        while (
          maxOf(options.outWidth, options.outHeight) /
            options.inSampleSize > 256
        ) {
          options.inSampleSize *= 2
        }

        options.inJustDecodeBounds = false

        contentResolver.openInputStream(photo)?.use {
          android.graphics.BitmapFactory.decodeStream(
            it,
            null,
            options
          )
        }

      } catch (_: Exception) {
        null
      }
    }

    val notification = Notification.Builder(this, channel)

      .setSmallIcon(android.R.drawable.sym_action_call)

      .setContentTitle(
        if (ringing) {
          "Chamada recebida"
        } else {
          "Chamada em andamento"
        }
      )

      .setContentText(
        if (name == number) {
          number
        } else {
          "$name · $number"
        }
      )

      .setCategory(Notification.CATEGORY_CALL)

      .setVisibility(Notification.VISIBILITY_PRIVATE)

      .setContentIntent(open)

      .setOngoing(true)

      .setOnlyAlertOnce(true)

    photoBitmap?.let {
      notification.setLargeIcon(it)
    }

    // Se nosso card não estiver disponível,
    // utiliza a notificação normal do Android.

    if (ringing && !customCard) {
      notification.setFullScreenIntent(open, true)
      notification.setPriority(Notification.PRIORITY_HIGH)
    }

    if (
      ringing &&
      !customCard &&
      Build.VERSION.SDK_INT >= 31
    ) {

      val callerBuilder = Person.Builder()
        .setName(name)
        .setImportant(true)

      photoBitmap?.let {
        callerBuilder.setIcon(
          android.graphics.drawable.Icon.createWithBitmap(it)
        )
      }

      notification.setStyle(
        Notification.CallStyle.forIncomingCall(
          callerBuilder.build(),
          action("end"),
          answer
        )
      )

      notification.addAction(
        Notification.Action.Builder(
          null,
          "Abrir chamada",
          open
        ).build()
      )

    } else {

      notification.addAction(
        Notification.Action.Builder(
          null,
          "Abrir chamada",
          open
        ).build()
      )

      if (ringing) {

        notification.addAction(
          Notification.Action.Builder(
            null,
            "Atender",
            answer
          ).build()
        )
      }

      notification.addAction(
        Notification.Action.Builder(
          null,
          if (ringing) "Recusar" else "Encerrar",
          action("end")
        ).build()
      )
    }

    notifications.notify(id, notification.build())
  }

  override fun onDestroy() {

    callOverlay.hide()

    overlayCall = null

    openedCalls.clear()

    if (current === this) {
      current = null
    }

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