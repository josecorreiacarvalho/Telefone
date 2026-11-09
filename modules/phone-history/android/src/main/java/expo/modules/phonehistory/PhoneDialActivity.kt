package expo.modules.phonehistory

import android.app.Activity
import android.net.Uri
import android.os.Bundle
import android.telecom.TelecomManager
import android.text.InputType
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast

class PhoneDialActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(32, 32, 32, 32)
    }
    val number = EditText(this).apply {
      inputType = InputType.TYPE_CLASS_PHONE
      hint = "Número de telefone"
      setText(intent.data?.schemeSpecificPart.orEmpty())
    }
    panel.addView(number)
    panel.addView(Button(this).apply {
      text = "Ligar"
      setOnClickListener {
        val digits = number.text.toString().trim()
        if (digits.isNotEmpty()) {
          try {
            getSystemService(TelecomManager::class.java).placeCall(Uri.fromParts("tel", digits, null), Bundle())
            finish()
          } catch (error: SecurityException) {
            Toast.makeText(this@PhoneDialActivity, "O Android não autorizou a chamada.", Toast.LENGTH_LONG).show()
          }
        }
      }
    })
    setContentView(panel)
  }
}
