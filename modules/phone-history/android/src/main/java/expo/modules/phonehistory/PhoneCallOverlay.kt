package expo.modules.phonehistory

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.telecom.Call
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

@Suppress("DEPRECATION")
class PhoneCallOverlay(private val context: Context) {

  private val windowManager =
    context.getSystemService(Context.WINDOW_SERVICE) as WindowManager

  private var overlay: View? = null

  private fun dp(value: Int): Int {
    return (value * context.resources.displayMetrics.density + 0.5f).toInt()
  }

  private fun font(name: String): Typeface {
    return try {
      Typeface.createFromAsset(
        context.assets,
        "fonts/$name.ttf"
      )
    } catch (_: Exception) {
      Typeface.DEFAULT
    }
  }

  private val regular by lazy {
    font("Poppins_400Regular")
  }

  private val medium by lazy {
    font("Poppins_500Medium")
  }

  private val semiBold by lazy {
    font("Poppins_600SemiBold")
  }

  private fun background(
    color: Int,
    radius: Int,
    border: Int = Color.TRANSPARENT
  ): GradientDrawable {
    return GradientDrawable().apply {
      setColor(color)
      cornerRadius = dp(radius).toFloat()
      setStroke(dp(1), border)
    }
  }

  private fun label(
    value: String,
    size: Float,
    font: Typeface = regular
  ): TextView {
    return TextView(context).apply {
      text = value
      textSize = size
      typeface = font
      setTextColor(Color.WHITE)
      gravity = Gravity.CENTER_VERTICAL
    }
  }

  private fun button(
    title: String,
    color: Int,
    action: () -> Unit
  ): TextView {
    return label(title, 14f, medium).apply {
      gravity = Gravity.CENTER
      background = background(color, 18)
      isClickable = true
      isFocusable = true
      setOnClickListener { action() }
    }
  }

  fun show(
    call: Call,
    onOpen: () -> Unit,
    onAnswer: () -> Unit,
    onReject: () -> Unit
  ): Boolean {

    if (!Settings.canDrawOverlays(context)) {
      return false
    }

    if (call.state != Call.STATE_RINGING) {
      return false
    }

    hide()

    val contact = PhoneContactLookup.find(context, call)

    val number =
      call.details.handle?.schemeSpecificPart
        ?: "Número desconhecido"

    val name =
      contact?.first?.takeIf { it.isNotBlank() }
        ?: number

    val card = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL

      setPadding(
        dp(16),
        dp(12),
        dp(16),
        dp(14)
      )

      background = background(
        0xF230465C.toInt(),
        22,
        0x80BDCBD9.toInt()
      )

      elevation = dp(12).toFloat()
    }

    // CABEÇALHO

    val header = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }

    val title = label(
      "CHAMADA RECEBIDA",
      11f,
      semiBold
    ).apply {
      setTextColor(0xffDCE8F5.toInt())
    }

    header.addView(
      title,
      LinearLayout.LayoutParams(0, dp(32), 1f)
    )

    val expand = label("⤢", 24f, Typeface.DEFAULT).apply {
      gravity = Gravity.CENTER
      contentDescription = "Abrir chamada"
      background = background(
        0x504F6B85.toInt(),
        10
      )
      setOnClickListener { onOpen() }
    }

    header.addView(
      expand,
      LinearLayout.LayoutParams(dp(36), dp(32))
    )

    card.addView(header)

    // FOTO E DADOS DO CONTATO

    val contactRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setOnClickListener { onOpen() }
    }

    val photoFrame = android.widget.FrameLayout(context).apply {
      background = background(
        0xff425C76.toInt(),
        16,
        0xffBDCBD9.toInt()
      )
      clipToOutline = true
    }

    val placeholder = label(
      "☎",
      30f,
      Typeface.DEFAULT
    ).apply {
      gravity = Gravity.CENTER
    }

    photoFrame.addView(
      placeholder,
      android.widget.FrameLayout.LayoutParams(-1, -1)
    )

    contact?.second?.let { uri ->

      val photo = ImageView(context).apply {
        scaleType = ImageView.ScaleType.CENTER_CROP

        try {
          setImageURI(uri)
        } catch (_: Exception) {
        }
      }

      if (photo.drawable != null) {
        photoFrame.addView(
          photo,
          android.widget.FrameLayout.LayoutParams(-1, -1)
        )
      }
    }

    contactRow.addView(
      photoFrame,
      LinearLayout.LayoutParams(dp(68), dp(68))
    )

    val information = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_VERTICAL

      setPadding(dp(12), 0, 0, 0)
    }

    information.addView(
      label(name, 17f, semiBold).apply {
        maxLines = 2
        ellipsize = android.text.TextUtils.TruncateAt.END
      }
    )

    if (name != number) {
      information.addView(
        label(number, 13f, regular).apply {
          setTextColor(0xffD5E1ED.toInt())
        }
      )
    }

    information.addView(
      label("Toque para abrir a chamada", 10f).apply {
        setTextColor(0xffB8CDE0.toInt())
      }
    )

    contactRow.addView(
      information,
      LinearLayout.LayoutParams(0, -2, 1f)
    )

    card.addView(
      contactRow,
      LinearLayout.LayoutParams(-1, -2).apply {
        topMargin = dp(10)
        bottomMargin = dp(14)
      }
    )

    // BOTÕES

    val actions = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
    }

    actions.addView(
      button(
        "Recusar",
        0xffB83247.toInt(),
        onReject
      ),
      LinearLayout.LayoutParams(0, dp(44), 1f).apply {
        marginEnd = dp(6)
      }
    )

    actions.addView(
      button(
        "Atender",
        0xff19744E.toInt(),
        onAnswer
      ),
      LinearLayout.LayoutParams(0, dp(44), 1f).apply {
        marginStart = dp(6)
      }
    )

    card.addView(actions)

    // JANELA FLUTUANTE

    val windowType =
      if (Build.VERSION.SDK_INT >= 26) {
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      } else {
        WindowManager.LayoutParams.TYPE_PHONE
      }

    val params = WindowManager.LayoutParams(
      context.resources.displayMetrics.widthPixels - dp(24),
      WindowManager.LayoutParams.WRAP_CONTENT,
      windowType,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      y = dp(12)
    }

    return try {
      windowManager.addView(card, params)
      overlay = card
      true
    } catch (_: Exception) {
      overlay = null
      false
    }
  }

  fun hide() {
    overlay?.let { view ->
      try {
        windowManager.removeViewImmediate(view)
      } catch (_: Exception) {
      }
    }

    overlay = null
  }
}