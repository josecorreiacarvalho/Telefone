package expo.modules.phonehistory

import android.app.Activity
import android.os.Bundle
import android.telecom.CallAudioState
import android.graphics.drawable.GradientDrawable
import android.widget.Toast
import android.telecom.Call
import android.telecom.VideoProfile
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

@Suppress("DEPRECATION")
class PhoneCallActivity : Activity() {
  private var call: Call? = null
  private val callback = object : Call.Callback() {
    override fun onStateChanged(call: Call, state: Int) = render(call)
    override fun onCallDestroyed(call: Call) { finish() }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setShowWhenLocked(true)
    setTurnScreenOn(true)
    val current = PhoneCallReceiver.calls[intent.getIntExtra("callId", 0)]
    if (current == null) { finish(); return }
    call = current
    current.registerCallback(callback)
    render(current)
  }

  private fun render(current: Call) {
    if (current.state == Call.STATE_DISCONNECTED) { finish(); return }
    val ringing = current.state == Call.STATE_RINGING
    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(20), dp(28), dp(20), dp(24))
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
        intArrayOf(0xff30465c.toInt(), 0xff101a26.toInt()))
    }
    window.statusBarColor = 0xff30465c.toInt()
    window.navigationBarColor = 0xff101a26.toInt()
    fun label(value: String, size: Float) = TextView(this).apply {
      text = value
      textSize = size
      gravity = Gravity.CENTER
      setTextColor(0xffe5edf6.toInt())
    }
    fun space() = panel.addView(android.view.View(this), LinearLayout.LayoutParams(1, 0, 1f))
    fun button(title: String, color: Int, action: () -> Unit) = Button(this).apply {
      text = title
      isAllCaps = false
      setTextColor(android.graphics.Color.WHITE)
      background = GradientDrawable().apply {
        cornerRadius = dp(28).toFloat()
        setColor(color)
      }
      setOnClickListener { action() }
    }
    fun route(target: Int) {
      val service = PhoneCallService.current
      val audio = service?.callAudioState
      if (service == null || audio == null || (audio.supportedRouteMask and target) == 0) {
        Toast.makeText(this, "Saída de áudio indisponível. Confira se o dispositivo está conectado.", Toast.LENGTH_SHORT).show()
        return
      }
      service.setAudioRoute(target)
    }
    panel.addView(label(if (ringing) "CHAMADA RECEBIDA" else "CHAMADA EM ANDAMENTO", 14f))
    space()
    val number = current.details.handle?.schemeSpecificPart
    val contact = number?.let { lookupContact(it) }
    val portrait = android.widget.FrameLayout(this).apply {
      background = GradientDrawable().apply {
        cornerRadius = dp(20).toFloat()
        setColor(0xff344e69.toInt())
        setStroke(dp(2), 0xffbdc9d5.toInt())
      }
      clipToOutline = true
      setPadding(dp(2), dp(2), dp(2), dp(2))
      addView(label("☎", 52f), android.widget.FrameLayout.LayoutParams(-1, -1))
      contact?.second?.let { photo ->
        val image = android.widget.ImageView(this@PhoneCallActivity).apply {
          scaleType = android.widget.ImageView.ScaleType.CENTER_CROP
          setImageURI(photo)
        }
        if (image.drawable != null) addView(image, android.widget.FrameLayout.LayoutParams(-1, -1))
      }
    }
    val cardWidth = (resources.configuration.screenHeightDp / 4).coerceIn(120, 204)
    panel.addView(portrait, LinearLayout.LayoutParams(dp(cardWidth), dp(cardWidth * 4 / 3)).apply {
      bottomMargin = dp(16)
    })
    contact?.first?.takeIf { it.isNotBlank() }?.let { panel.addView(label(it, 27f)) }
    panel.addView(label(number ?: "Número desconhecido", 22f))
    space()
    if (ringing) {
      panel.addView(button("Atender", 0xff19744e.toInt()) {
        current.answer(VideoProfile.STATE_AUDIO_ONLY)
      }, LinearLayout.LayoutParams(dp(164), dp(56)).apply { bottomMargin = dp(16) })
    } else {
      val routes = LinearLayout(this).apply { gravity = Gravity.CENTER }
      routes.addView(button("Viva-voz", 0xff425c76.toInt()) {
        route(CallAudioState.ROUTE_SPEAKER)
      }, LinearLayout.LayoutParams(0, dp(52), 1f).apply { marginEnd = dp(8) })
      routes.addView(button("Bluetooth", 0xff425c76.toInt()) {
        route(CallAudioState.ROUTE_BLUETOOTH)
      }, LinearLayout.LayoutParams(0, dp(52), 1f).apply { marginEnd = dp(8) })
      routes.addView(button("Telefone", 0xff425c76.toInt()) {
        val supported = PhoneCallService.current?.callAudioState?.supportedRouteMask ?: 0
        route(if ((supported and CallAudioState.ROUTE_WIRED_HEADSET) != 0)
          CallAudioState.ROUTE_WIRED_HEADSET else CallAudioState.ROUTE_EARPIECE)
      }, LinearLayout.LayoutParams(0, dp(52), 1f))
      panel.addView(routes, LinearLayout.LayoutParams(-1, dp(52)).apply { bottomMargin = dp(24) })
    }
    panel.addView(button(if (ringing) "Recusar" else "Encerrar", 0xffb83247.toInt()) {
      PhoneCallReceiver.end(current)
    }.apply { textSize = 17f }, LinearLayout.LayoutParams(-1, dp(52)))
    setContentView(panel)
  }

  private var cachedNumber: String? = null
  private var cachedContact: Pair<String, android.net.Uri?>? = null

  private fun lookupContact(number: String): Pair<String, android.net.Uri?>? {
    if (cachedNumber == number) return cachedContact
    cachedNumber = number
    val lookup = android.provider.ContactsContract.PhoneLookup.CONTENT_FILTER_URI
    val uri = android.net.Uri.withAppendedPath(lookup, android.net.Uri.encode(number))
    cachedContact = try {
      contentResolver.query(uri, arrayOf("display_name", "photo_uri"), null, null, null)?.use {
        if (it.moveToFirst()) Pair(it.getString(0).orEmpty(), it.getString(1)?.let { photo -> android.net.Uri.parse(photo) })
        else null
      }
    } catch (_: SecurityException) {
      null
    }
    return cachedContact
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density + 0.5f).toInt()

  override fun onDestroy() {
    call?.unregisterCallback(callback)
    super.onDestroy()
  }
}
