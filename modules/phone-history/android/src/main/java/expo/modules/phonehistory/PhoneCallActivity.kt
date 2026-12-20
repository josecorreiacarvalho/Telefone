package expo.modules.phonehistory

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.telecom.CallAudioState
import android.graphics.Typeface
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
import android.widget.ScrollView
import android.view.View
import android.telecom.PhoneAccount
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager

@Suppress("DEPRECATION")
class PhoneCallActivity : Activity() {
  private fun loadPoppins(name: String): Typeface {
    return try {
      Typeface.createFromAsset(assets, "fonts/$name.ttf")
    } catch (_: RuntimeException) {
      Typeface.DEFAULT
    }
  }
  private val poppinsRegular by lazy { loadPoppins("Poppins_400Regular") }
  private val poppinsMedium by lazy { loadPoppins("Poppins_500Medium") }
  private val poppinsSemiBold by lazy { loadPoppins("Poppins_600SemiBold") }

  private var call: Call? = null
  private val audioButtons = mutableMapOf<Int, LinearLayout>()
  private val activeColor = 0xff0088cc.toInt()
  private val inactiveColor = 0xff425c76.toInt()
  private var keypadOpen = false
  private var digits = ""
  private val handler = Handler(Looper.getMainLooper())
  private val pending = java.util.ArrayDeque<Char>()
  private var sending = false
  private var toneCall: Call? = null

  private fun stopTones() {
    handler.removeCallbacksAndMessages(null)
    pending.clear()
    toneCall?.stopDtmfTone()
    toneCall = null
    sending = false
  }

  private fun sendNext() {
    val current = call
    if (current == null || current.state != Call.STATE_ACTIVE) { stopTones(); return }
    val digit = pending.pollFirst() ?: run { sending = false; return }
    sending = true
    current.playDtmfTone(digit)
    toneCall = current
    handler.postDelayed({
      toneCall?.stopDtmfTone()
      toneCall = null
      handler.postDelayed({ sendNext() }, 80L)
    }, 150L)
  }

  private val callback = object : Call.Callback() {
    override fun onStateChanged(call: Call, state: Int) = runOnUiThread {
      if (state != Call.STATE_ACTIVE) stopTones()
      render(call)
    }
    override fun onDetailsChanged(call: Call, details: Call.Details) = runOnUiThread {
      if (this@PhoneCallActivity.call === call) render(call)
    }
    override fun onCallDestroyed(call: Call) = runOnUiThread { stopTones(); finish() }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setShowWhenLocked(true)
    setTurnScreenOn(true)
    keypadOpen = savedInstanceState?.getBoolean("keypadOpen") ?: intent.getBooleanExtra("showDialpad", false)
    digits = savedInstanceState?.getString("digits").orEmpty()
    bindCall(intent)
  }

  private fun bindCall(intent: Intent) {
    val current = PhoneCallReceiver.calls[intent.getIntExtra("callId", 0)]
    if (current == null) { finish(); return }
    if (call !== current) {
      stopTones()
      call?.unregisterCallback(callback)
      if (call != null) digits = ""
      call = current
      current.registerCallback(callback)
    }
    if (intent.action == "expo.modules.phonehistory.ANSWER_CALL") {
      intent.action = null
      if (current.state == Call.STATE_RINGING) {
        current.answer(VideoProfile.STATE_AUDIO_ONLY)
      }
    }
    render(current)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (intent.getBooleanExtra("showDialpad", false)) keypadOpen = true
    bindCall(intent)
  }

  override fun onSaveInstanceState(outState: Bundle) {
    outState.putBoolean("keypadOpen", keypadOpen)
    outState.putString("digits", digits)
    super.onSaveInstanceState(outState)
  }

  override fun onResume() {
    super.onResume()
    PhoneCallService.audioRouteListener = { runOnUiThread { updateAudioButtons() } }
    call?.let { render(it) }
  }

  override fun onPause() {
    stopTones()
    PhoneCallService.audioRouteListener = null
    super.onPause()
  }

  private fun render(current: Call) {
    if (current.state == Call.STATE_DISCONNECTED) { finish(); return }
        if (current.state == Call.STATE_SELECT_PHONE_ACCOUNT) {
      renderSimSelection(current)
      return
    }
    val ringing = current.state == Call.STATE_RINGING
    audioButtons.clear()
    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(20), dp(28), dp(20), dp(24))
     aplicarFundo(this)
    }
    window.statusBarColor = 0xff30465c.toInt()
    window.navigationBarColor = 0xff101a26.toInt()
    fun label(value: String, size: Float, font: Typeface = poppinsRegular) = TextView(this).apply {
      text = value; textSize = size; gravity = Gravity.CENTER
      typeface = font
      setTextColor(0xffe5edf6.toInt())
    }
    fun space() = panel.addView(View(this), LinearLayout.LayoutParams(1, 0, 1f))
    fun button(title: String, color: Int, action: () -> Unit) = Button(this).apply {
      text = title; isAllCaps = false; setTextColor(Color.WHITE)
      typeface = poppinsMedium
      background = GradientDrawable().apply { cornerRadius = dp(28).toFloat(); setColor(color) }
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
    panel.addView(label(if (ringing) "CHAMADA RECEBIDA" else "CHAMADA EM ANDAMENTO", 14f, poppinsSemiBold))
    space()
    val number = current.details.handle?.schemeSpecificPart
    val contact = PhoneContactLookup.find(this, current)
    if (!keypadOpen || ringing) {
      val portrait = FrameLayout(this).apply {
        background = GradientDrawable().apply {
          cornerRadius = dp(28).toFloat()
          setColor(0xff344e69.toInt())
          setStroke(dp(1), 0xffbae6fd.toInt())
                  }
        clipToOutline = true
        setPadding(0, 0, 0, 0)

        foreground = GradientDrawable().apply {
          cornerRadius = dp(28).toFloat()
          setColor(Color.TRANSPARENT)
          setStroke(dp(2), 0xffbae6fd.toInt())
        }
        addView(label("☎", 52f, Typeface.DEFAULT), FrameLayout.LayoutParams(-1, -1))
        contact?.second?.let { photo ->
          val image = ImageView(this@PhoneCallActivity).apply { scaleType = ImageView.ScaleType.CENTER_CROP; try { setImageURI(photo) } catch (_: RuntimeException) { } }
          if (image.drawable != null) addView(image, FrameLayout.LayoutParams(-1, -1))
        }
      }
     val cardWidth = (resources.configuration.screenHeightDp * 0.29f).toInt().coerceIn(138, 235)
      panel.addView(portrait, LinearLayout.LayoutParams(dp(cardWidth), dp(cardWidth * 4 / 3)).apply { bottomMargin = dp(16) })
    }
    contact?.first?.takeIf { it.isNotBlank() }?.let { panel.addView(label(it, if (keypadOpen) 20f else 27f, poppinsSemiBold)) }
    panel.addView(
  label(number ?: "Número desconhecido", 22f, poppinsMedium)
)

    space()
    if (ringing) {
     panel.addView(
      button("Atender", activeColor) {
        current.answer(VideoProfile.STATE_AUDIO_ONLY)
      }.apply {
        textSize = 17f
      },
      LinearLayout.LayoutParams(-1, dp(52))
    )
    } else {
      val routes = LinearLayout(this).apply { gravity = Gravity.CENTER; orientation = LinearLayout.HORIZONTAL }
      fun audioButton(title: String, symbol: String, target: Int, action: () -> Unit): LinearLayout {
        val box = LinearLayout(this).apply {
          orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; background = audioBackground(false)
          isClickable = true; isFocusable = true; contentDescription = title; setOnClickListener { action() }
        }
        box.addView(
          audioIcon(target),
          LinearLayout.LayoutParams(dp(27), dp(27)).apply {
            bottomMargin = dp(4)
          }
)
        box.addView(label(title, 12f))
        audioButtons[target] = box
        return box
      }
      routes.addView(audioButton("Viva-voz", "🔊", CallAudioState.ROUTE_SPEAKER) { route(CallAudioState.ROUTE_SPEAKER) }, LinearLayout.LayoutParams(0, dp(72), 1f).apply { marginEnd = dp(8) })
      routes.addView(audioButton("Bluetooth", "ᛒ", CallAudioState.ROUTE_BLUETOOTH) { route(CallAudioState.ROUTE_BLUETOOTH) }, LinearLayout.LayoutParams(0, dp(72), 1f).apply { marginEnd = dp(8) })
      routes.addView(audioButton("Telefone", "☎", CallAudioState.ROUTE_EARPIECE) {
        val supported = PhoneCallService.current?.callAudioState?.supportedRouteMask ?: 0
        route(if ((supported and CallAudioState.ROUTE_WIRED_HEADSET) != 0) CallAudioState.ROUTE_WIRED_HEADSET else CallAudioState.ROUTE_EARPIECE)
      }, LinearLayout.LayoutParams(0, dp(72), 1f))
      panel.addView(routes, LinearLayout.LayoutParams(-1, dp(72)).apply { bottomMargin = dp(12) })
      panel.addView(button(if (keypadOpen) "Ocultar teclado" else "Teclado", activeColor) {
        keypadOpen = !keypadOpen
        if (!keypadOpen) stopTones()
        render(current)
      }, LinearLayout.LayoutParams(-1, dp(48)).apply { bottomMargin = dp(8) })
      if (keypadOpen) {
        val display = label(digits.ifEmpty { "Digite uma opção" }, 20f).apply { maxLines = 2 }
        panel.addView(display, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(6) })
        if (current.state != Call.STATE_ACTIVE) panel.addView(label("Aguarde a conexão da chamada", 13f))
        for (row in listOf("123", "456", "789", "*0#")) {
          val keys = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
          for (digit in row) {
            val key = button(digit.toString(), inactiveColor) {
              if (current.state == Call.STATE_ACTIVE && pending.size < 32) {
                digits = (digits + digit).takeLast(40)
                display.text = digits
                pending.addLast(digit)
                if (!sending) sendNext()
              }
            }.apply {
              textSize = 25f
              isEnabled = current.state == Call.STATE_ACTIVE
              alpha = if (isEnabled) 1f else 0.5f
              background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(0xff657D94.toInt(), 0xff354E66.toInt(), 0xff23384D.toInt())
              ).apply {
                cornerRadius = dp(19).toFloat()
                setStroke(dp(1), 0xff8CA8C0.toInt())
              }
              elevation = dp(5).toFloat()
              isHapticFeedbackEnabled = true
              setOnTouchListener { view, event ->
                if (event.action == android.view.MotionEvent.ACTION_DOWN && view.isEnabled) {
                  view.performHapticFeedback(android.view.HapticFeedbackConstants.KEYBOARD_TAP)
                }
                false
              }
            }
            keys.addView(key, LinearLayout.LayoutParams(0, dp(52), 1f).apply {
              setMargins(dp(3), dp(3), dp(3), dp(3))
            })
          }
          panel.addView(keys, LinearLayout.LayoutParams(-1, -2))
        }
      }
    }
    panel.addView(button(if (ringing) "Recusar" else "Encerrar", 0xffb83247.toInt()) {
      stopTones(); PhoneCallReceiver.end(current)
    }.apply { textSize = 17f }, LinearLayout.LayoutParams(-1, dp(52)).apply { topMargin = dp(8) })
    setContentView(ScrollView(this).apply { isFillViewport = true; addView(panel) })
    updateAudioButtons()
  }
  private fun renderSimSelection(current: Call) {

  audioButtons.clear()

  val telecom = getSystemService(TelecomManager::class.java)

  val accounts = current.details.extras
  ?.getParcelableArrayList<PhoneAccountHandle>(
    Call.AVAILABLE_PHONE_ACCOUNTS
  )
  .orEmpty()
  .ifEmpty {
    try {
      telecom.callCapablePhoneAccounts
        .filter { handle ->
          telecom.getPhoneAccount(handle)
            ?.hasCapabilities(PhoneAccount.CAPABILITY_SIM_SUBSCRIPTION) == true
        }
    } catch (_: Exception) {
      emptyList<PhoneAccountHandle>()
    }
  }
  .distinct()

  val panel = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL
    gravity = Gravity.CENTER
    setPadding(dp(24), dp(24), dp(24), dp(24))

    aplicarFundo(this)
  }

  val card = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL
    setPadding(dp(24), dp(24), dp(24), dp(24))
    gravity = Gravity.CENTER_HORIZONTAL

    background = GradientDrawable().apply {
      cornerRadius = dp(24).toFloat()
      setColor(Color.argb(217, 12, 24, 38))
      setStroke(dp(1), Color.argb(102, 186, 230, 253))
    }
  }

  fun label(
    value: String,
    size: Float,
    font: Typeface = poppinsRegular
  ) = TextView(this).apply {
    text = value
    textSize = size
    typeface = font
    setTextColor(Color.WHITE)
    gravity = Gravity.CENTER
    setShadowLayer(dp(3).toFloat(), 0f, dp(1).toFloat(), Color.argb(166, 0, 0, 0))
  }

  val iconBox = FrameLayout(this).apply {
    background = GradientDrawable().apply {
      cornerRadius = dp(29).toFloat()
      setColor(Color.argb(38, 186, 230, 253))
      setStroke(dp(1), Color.argb(77, 186, 230, 253))
    }
  }
  val simIcon = object : View(this) {
    override fun onDraw(canvas: android.graphics.Canvas) {
      super.onDraw(canvas)
      val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xffbae6fd.toInt()
        style = android.graphics.Paint.Style.STROKE
        strokeWidth = 1.7f
        strokeJoin = android.graphics.Paint.Join.ROUND
      }
      canvas.save()
      canvas.scale(width / 32f, height / 32f)
      val path = android.graphics.Path().apply {
        moveTo(8f, 3f); lineTo(19f, 3f); lineTo(25f, 9f)
        lineTo(25f, 29f); lineTo(8f, 29f); close()
      }
      canvas.drawPath(path, paint)
      canvas.drawRoundRect(11f, 14f, 22f, 25f, 2f, 2f, paint)
      canvas.drawLine(16.5f, 14f, 16.5f, 25f, paint)
      canvas.drawLine(11f, 19.5f, 22f, 19.5f, paint)
      canvas.restore()
    }
  }
  iconBox.addView(simIcon, FrameLayout.LayoutParams(dp(32), dp(32), Gravity.CENTER))
  card.addView(iconBox, LinearLayout.LayoutParams(dp(58), dp(58)).apply {
    bottomMargin = dp(14)
  })
  card.addView(
    label("Escolher chip", 21f, poppinsSemiBold),
    LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(14) }
  )

  card.addView(
    label("Selecione o chip para realizar a chamada.", 14f)
  )

  val contato = PhoneContactLookup.find(this, current)
  contato?.first?.takeIf { it.isNotBlank() }?.let { nome ->
    card.addView(label(nome, 20f, poppinsSemiBold),
      LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(14); bottomMargin = dp(4) })
  }
  card.addView(label(current.details.handle?.schemeSpecificPart.orEmpty(), 16f, poppinsMedium),
    LinearLayout.LayoutParams(-1, -2).apply {
      if (contato?.first.isNullOrBlank()) topMargin = dp(14)
      bottomMargin = dp(14)
    })

  accounts.forEachIndexed { index, handle ->

    val account = try {
      telecom.getPhoneAccount(handle)
    } catch (_: Exception) {
      null
    }

    val name = account?.label?.toString()
      ?.takeIf { it.isNotBlank() }
      ?: "Opção ${index + 1}"

    val number = account?.address
      ?.schemeSpecificPart
      .orEmpty()

    val item = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(18), dp(14), dp(18), dp(14))

      background = GradientDrawable().apply {
        cornerRadius = dp(14).toFloat()
        setColor(Color.argb(166, 84, 126, 157))
        setStroke(dp(1), Color.argb(102, 186, 230, 253))
      }

      isClickable = true
      isFocusable = true

      setOnClickListener {
        if (current.state == Call.STATE_SELECT_PHONE_ACCOUNT) {
          current.phoneAccountSelected(handle, false)
        }
      }
    }

    item.addView(
      label(name, 18f, poppinsSemiBold)
    )

    if (number.isNotBlank()) {
      item.addView(label(number, 13f))
    }

    card.addView(
      item,
      LinearLayout.LayoutParams(-1, -2).apply {
        bottomMargin = dp(10)
      }
    )
  }

  if (accounts.isEmpty()) {
    card.addView(
      label("Nenhum chip disponível para esta chamada.", 14f)
    )
  }

  val cancel = Button(this).apply {
    text = "Cancelar"
    textSize = 13f
    backgroundTintList = null
    stateListAnimator = null
    isAllCaps = false
    typeface = poppinsMedium
    setTextColor(Color.WHITE)

    background = GradientDrawable().apply {
      cornerRadius = dp(14).toFloat()
      setColor(Color.argb(26, 186, 230, 253))
      setStroke(dp(1), Color.argb(102, 186, 230, 253))
    }

    setOnClickListener {
      current.disconnect()
      finish()
    }
  }

  card.addView(
    cancel,
    LinearLayout.LayoutParams(-1, dp(46)).apply {
      topMargin = dp(12)
    }
  )

  panel.addView(
    card,
    LinearLayout.LayoutParams((resources.displayMetrics.widthPixels - dp(48)).coerceIn(dp(1), dp(380)), -2)
  )

  window.statusBarColor = 0xff18232e.toInt()
  window.navigationBarColor = 0xff080d13.toInt()

  setContentView(
    ScrollView(this).apply {
      isFillViewport = true
      addView(panel)
    }
  )
}

  private fun aplicarFundo(view: View) {
    val fundo = try {
      assets.open("telefone_fundo.png").use { stream ->
        android.graphics.drawable.Drawable.createFromStream(stream, null)
      }
    } catch (_: Exception) { null }
    view.background = fundo ?: GradientDrawable(
      GradientDrawable.Orientation.TOP_BOTTOM,
      intArrayOf(0xff30465c.toInt(), 0xff101a26.toInt())
    )
  }
  private fun audioIcon(target: Int): View {
  return object : View(this) {

    private val paint = android.graphics.Paint(
      android.graphics.Paint.ANTI_ALIAS_FLAG
    ).apply {
      color = Color.WHITE
      style = android.graphics.Paint.Style.STROKE
      strokeWidth = 1.8f
      strokeCap = android.graphics.Paint.Cap.ROUND
      strokeJoin = android.graphics.Paint.Join.ROUND
    }

    override fun onDraw(canvas: android.graphics.Canvas) {
      super.onDraw(canvas)

      canvas.save()
      canvas.scale(width / 24f, height / 24f)

      val path = android.graphics.Path()

      when (target) {

        CallAudioState.ROUTE_SPEAKER -> {
          path.moveTo(3f, 9f)
          path.lineTo(7f, 9f)
          path.lineTo(12f, 5f)
          path.lineTo(12f, 19f)
          path.lineTo(7f, 15f)
          path.lineTo(3f, 15f)
          path.close()

          canvas.drawPath(path, paint)

          canvas.drawArc(
            10f, 7f, 18f, 17f,
            -55f, 110f, false, paint
          )

          canvas.drawArc(
            7f, 3f, 23f, 21f,
            -50f, 100f, false, paint
          )
        }

        CallAudioState.ROUTE_BLUETOOTH -> {
          path.moveTo(12f, 2f)
          path.lineTo(18f, 7f)
          path.lineTo(6f, 17f)

          path.moveTo(12f, 2f)
          path.lineTo(12f, 22f)
          path.lineTo(18f, 17f)
          path.lineTo(6f, 7f)

          canvas.drawPath(path, paint)
        }

        else -> {
          path.moveTo(6f, 3f)
          path.lineTo(9f, 3f)
          path.lineTo(11f, 8f)
          path.lineTo(8f, 10f)
          path.cubicTo(9f, 13f, 11f, 15f, 14f, 16f)
          path.lineTo(16f, 13f)
          path.lineTo(21f, 15f)
          path.lineTo(21f, 18f)
          path.quadTo(21f, 22f, 17f, 21f)
          path.cubicTo(9f, 20f, 4f, 15f, 3f, 7f)
          path.quadTo(2f, 3f, 6f, 3f)
          path.close()

          canvas.drawPath(path, paint)
        }
      }

      canvas.restore()
    }
  }
}

  private fun audioBackground(active: Boolean) = GradientDrawable().apply {
    cornerRadius = dp(18).toFloat(); setColor(if (active) activeColor else inactiveColor)
    if (active) setStroke(dp(2), 0xff53d8ff.toInt())
  }
  private fun updateAudioButtons() {
    val currentRoute = PhoneCallService.current?.callAudioState?.route ?: return
    audioButtons.forEach { (target, box) ->
      val active = if (target == CallAudioState.ROUTE_EARPIECE) currentRoute == CallAudioState.ROUTE_EARPIECE || currentRoute == CallAudioState.ROUTE_WIRED_HEADSET else currentRoute == target
      box.background = audioBackground(active); box.isSelected = active
      box.contentDescription = "${if (active) "Ativo: " else ""}${when (target) { CallAudioState.ROUTE_SPEAKER -> "Viva-voz"; CallAudioState.ROUTE_BLUETOOTH -> "Bluetooth"; else -> "Telefone" }}"
    }
  }
  private fun dp(value: Int) = (value * resources.displayMetrics.density + 0.5f).toInt()
  override fun onDestroy() {
    stopTones(); call?.unregisterCallback(callback); super.onDestroy()
  }
}
