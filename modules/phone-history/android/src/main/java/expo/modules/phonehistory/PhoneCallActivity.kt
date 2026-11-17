package expo.modules.phonehistory

import android.app.Activity
import android.os.Bundle
import android.telecom.CallAudioState
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.widget.Toast
import android.telecom.Call
import android.telecom.VideoProfile
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.FrameLayout
import android.widget.ImageView
import android.view.View

@Suppress("DEPRECATION")
class PhoneCallActivity : Activity() {
  private var call: Call? = null
  private val audioButtons = mutableMapOf<Int, LinearLayout>()
  private val activeColor = 0xff0088cc.toInt()
  private val inactiveColor = 0xff425c76.toInt()

  private val callback = object : Call.Callback() {
    override fun onStateChanged(call: Call, state: Int) = runOnUiThread { render(call) }
    override fun onCallDestroyed(call: Call) = runOnUiThread { finish() }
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

  override fun onResume() {
    super.onResume()
    PhoneCallService.audioRouteListener = { runOnUiThread { updateAudioButtons() } }
    updateAudioButtons()
  }

  override fun onPause() {
    PhoneCallService.audioRouteListener = null
    super.onPause()
  }

  private fun render(current: Call) {
    if (current.state == Call.STATE_DISCONNECTED) { finish(); return }
    val ringing = current.state == Call.STATE_RINGING
    audioButtons.clear()

    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(20), dp(28), dp(20), dp(24))
      background = GradientDrawable(
        GradientDrawable.Orientation.TOP_BOTTOM,
        intArrayOf(0xff30465c.toInt(), 0xff101a26.toInt())
      )
    }
    window.statusBarColor = 0xff30465c.toInt()
    window.navigationBarColor = 0xff101a26.toInt()

    fun label(value: String, size: Float) = TextView(this).apply {
      text = value
      textSize = size
      gravity = Gravity.CENTER
      setTextColor(0xffe5edf6.toInt())
    }
    fun space() = panel.addView(View(this), LinearLayout.LayoutParams(1, 0, 1f))
    fun button(title: String, color: Int, action: () -> Unit) = Button(this).apply {
      text = title
      isAllCaps = false
      setTextColor(Color.WHITE)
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
      // A confirmação da mudança chega pelo PhoneCallService.
    }

    panel.addView(label(if (ringing) "CHAMADA RECEBIDA" else "CHAMADA EM ANDAMENTO", 14f))
    space()
    val number = current.details.handle?.schemeSpecificPart
    val contact = number?.let { lookupContact(it) }
    val portrait = FrameLayout(this).apply {
      background = GradientDrawable().apply {
        cornerRadius = dp(20).toFloat()
        setColor(0xff344e69.toInt())
        setStroke(dp(2), 0xffbdc9d5.toInt())
      }
      clipToOutline = true
      setPadding(dp(2), dp(2), dp(2), dp(2))
      addView(label("☎", 52f), FrameLayout.LayoutParams(-1, -1))
      contact?.second?.let { photo ->
        val image = ImageView(this@PhoneCallActivity).apply {
          scaleType = ImageView.ScaleType.CENTER_CROP
          setImageURI(photo)
        }
        if (image.drawable != null) addView(image, FrameLayout.LayoutParams(-1, -1))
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
      val routes = LinearLayout(this).apply {
        gravity = Gravity.CENTER
        orientation = LinearLayout.HORIZONTAL
      }
      fun audioButton(title: String, symbol: String, target: Int, action: () -> Unit): LinearLayout {
        val box = LinearLayout(this).apply {
          orientation = LinearLayout.VERTICAL
          gravity = Gravity.CENTER
          background = audioBackground(false)
          isClickable = true
          isFocusable = true
          contentDescription = title
          setOnClickListener { action() }
        }
        box.addView(TextView(this).apply {
          text = symbol
          textSize = 23f
          gravity = Gravity.CENTER
          setTextColor(Color.WHITE)
          includeFontPadding = false
        })
        box.addView(TextView(this).apply {
          text = title
          textSize = 12f
          gravity = Gravity.CENTER
          setTextColor(Color.WHITE)
        })
        audioButtons[target] = box
        return box
      }
      routes.addView(audioButton("Viva-voz", "🔊", CallAudioState.ROUTE_SPEAKER) {
        route(CallAudioState.ROUTE_SPEAKER)
      }, LinearLayout.LayoutParams(0, dp(72), 1f).apply { marginEnd = dp(8) })
      routes.addView(audioButton("Bluetooth", "ᛒ", CallAudioState.ROUTE_BLUETOOTH) {
        route(CallAudioState.ROUTE_BLUETOOTH)
      }, LinearLayout.LayoutParams(0, dp(72), 1f).apply { marginEnd = dp(8) })
      routes.addView(audioButton("Telefone", "☎", CallAudioState.ROUTE_EARPIECE) {
        val supported = PhoneCallService.current?.callAudioState?.supportedRouteMask ?: 0
        route(if ((supported and CallAudioState.ROUTE_WIRED_HEADSET) != 0)
          CallAudioState.ROUTE_WIRED_HEADSET else CallAudioState.ROUTE_EARPIECE)
      }, LinearLayout.LayoutParams(0, dp(72), 1f))
      panel.addView(routes, LinearLayout.LayoutParams(-1, dp(72)).apply { bottomMargin = dp(24) })
    }
    panel.addView(button(if (ringing) "Recusar" else "Encerrar", 0xffb83247.toInt()) {
      PhoneCallReceiver.end(current)
    }.apply { textSize = 17f }, LinearLayout.LayoutParams(-1, dp(52)))
    setContentView(panel)
    updateAudioButtons()
  }

  private fun audioBackground(active: Boolean) = GradientDrawable().apply {
    cornerRadius = dp(18).toFloat()
    setColor(if (active) activeColor else inactiveColor)
    if (active) setStroke(dp(2), 0xff53d8ff.toInt())
  }

  private fun updateAudioButtons() {
    val currentRoute = PhoneCallService.current?.callAudioState?.route ?: return
    audioButtons.forEach { (target, box) ->
      val active = if (target == CallAudioState.ROUTE_EARPIECE)
        currentRoute == CallAudioState.ROUTE_EARPIECE || currentRoute == CallAudioState.ROUTE_WIRED_HEADSET
      else currentRoute == target
      box.background = audioBackground(active)
      box.isSelected = active
      box.contentDescription = "${if (active) "Ativo: " else ""}${when (target) {
        CallAudioState.ROUTE_SPEAKER -> "Viva-voz"
        CallAudioState.ROUTE_BLUETOOTH -> "Bluetooth"
        else -> "Telefone"
      }}"
    }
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
    } catch (_: SecurityException) { null }
    return cachedContact
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density + 0.5f).toInt()

  override fun onDestroy() {
    call?.unregisterCallback(callback)
    super.onDestroy()
  }
}
