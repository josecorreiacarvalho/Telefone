
package expo.modules.phonehistory

import android.Manifest
import android.content.ComponentName
import android.content.pm.PackageManager
import android.provider.CallLog.Calls
import android.provider.BlockedNumberContract
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PhoneHistoryModule : Module() {

  override fun definition() = ModuleDefinition {

    Name("PhoneHistory")

    AsyncFunction("canDrawOverlays") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("Android indisponível.")

      android.provider.Settings.canDrawOverlays(context)
    }

    AsyncFunction("requestOverlayPermission") {
      val activity = appContext.currentActivity
        ?: throw IllegalStateException("Abra o Telefone.")

      if (!android.provider.Settings.canDrawOverlays(activity)) {

        val intent = android.content.Intent(
          android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          android.net.Uri.parse("package:${activity.packageName}")
        )

        activity.startActivity(intent)
      }
    }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)

    AsyncFunction("placeCallIfDefault") { number: String ->
      val context = appContext.reactContext
        ?: throw IllegalStateException("Android indisponível.")

      val telecom = context.getSystemService(
        TelecomManager::class.java
      )

      if (telecom.defaultDialerPackage == context.packageName) {
        telecom.placeCall(
          android.net.Uri.fromParts("tel", number, null),
          android.os.Bundle()
        )
        true
      } else {
        false
      }
    }

    AsyncFunction("requestDefaultDialer") {
      val activity = appContext.currentActivity
        ?: throw IllegalStateException("Abra o Telefone.")

      val roles = activity.getSystemService(
        android.app.role.RoleManager::class.java
      )

      if (!roles.isRoleAvailable(
          android.app.role.RoleManager.ROLE_DIALER
        )) {
        throw IllegalStateException(
          "Discador padrão indisponível."
        )
      }

      if (!roles.isRoleHeld(
          android.app.role.RoleManager.ROLE_DIALER
        )) {
        activity.startActivityForResult(
          roles.createRequestRoleIntent(
            android.app.role.RoleManager.ROLE_DIALER
          ),
          710
        )
      }
    }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)

    AsyncFunction("deleteCalls") { id: String? ->
      val context = appContext.reactContext
        ?: throw IllegalStateException("Android indisponível.")

      if (context.checkSelfPermission(
          Manifest.permission.WRITE_CALL_LOG
        ) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException(
          "Autorize a alteração do histórico."
        )
      }

      require(id == null || id.toLongOrNull() != null) {
        "Chamada inválida."
      }

      val selection = id?.let {
        "${Calls._ID} = ?"
      }

      context.contentResolver.delete(
        Calls.CONTENT_URI,
        selection,
        id?.let { arrayOf(it) }
      )
    }

    AsyncFunction("getPage") {
      beforeDate: Double?, beforeId: String? ->

      val context = appContext.reactContext
        ?: throw IllegalStateException("Android indisponível.")

      if (context.checkSelfPermission(
          Manifest.permission.READ_CALL_LOG
        ) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException(
          "Autorize o acesso ao histórico de chamadas."
        )
      }

      val telecom = context.getSystemService(
        TelecomManager::class.java
      )

      val operadorasCache =
        mutableMapOf<Pair<String, String>, String?>()

      fun identificarOperadora(
        componentName: String?,
        accountId: String?
      ): String? {

        if (
          componentName.isNullOrBlank() ||
          accountId.isNullOrBlank()
        ) {
          return null
        }

        val chave = componentName to accountId

        if (operadorasCache.containsKey(chave)) {
          return operadorasCache[chave]
        }

        val operadora = try {

          val component =
            ComponentName.unflattenFromString(componentName)

          if (component != null) {

            val handle = PhoneAccountHandle(
              component,
              accountId
            )

            telecom.getPhoneAccount(handle)
              ?.label
              ?.toString()
              ?.takeIf { it.isNotBlank() }

          } else {
            null
          }

        } catch (_: Exception) {
          null
        }

        operadorasCache[chave] = operadora

        return operadora
      }

      val limit = 50

      val columns = arrayOf(
        Calls._ID,
        Calls.NUMBER,
        Calls.CACHED_NAME,
        Calls.DATE,
        Calls.DURATION,
        Calls.TYPE,
        Calls.NUMBER_PRESENTATION,
        Calls.PHONE_ACCOUNT_COMPONENT_NAME,
        Calls.PHONE_ACCOUNT_ID
      )

      val selection: String
      val args: Array<String>

      if (beforeDate == null && beforeId == null) {

        selection = "${Calls.TYPE} != ?"

        args = arrayOf(
          Calls.BLOCKED_TYPE.toString()
        )

      } else {

        require(
          beforeDate != null &&
          beforeDate.isFinite() &&
          beforeDate >= 0 &&
          beforeId?.toLongOrNull() != null
        ) {
          "Página inválida."
        }

        val date = beforeDate.toLong().toString()

        selection =
          "${Calls.TYPE} != ? AND " +
          "(${Calls.DATE} < ? OR " +
          "(${Calls.DATE} = ? AND ${Calls._ID} < ?))"

        args = arrayOf(
          Calls.BLOCKED_TYPE.toString(),
          date,
          date,
          requireNotNull(beforeId)
        )
      }

      val items =
        ArrayList<Map<String, Any?>>(limit + 1)

      val blockedCache =
        mutableMapOf<String, Boolean>()

      val canCheckBlocked = try {
        BlockedNumberContract.canCurrentUserBlockNumbers(
          context
        )
      } catch (_: Exception) {
        false
      }

      val cursor = context.contentResolver.query(
        Calls.CONTENT_URI,
        columns,
        selection,
        args,
        "${Calls.DATE} DESC, ${Calls._ID} DESC"
      ) ?: throw IllegalStateException(
        "O Android não retornou o histórico."
      )

      cursor.use {

        while (items.size <= limit && it.moveToNext()) {

          val rawNumber = it.getString(1)

          val visible =
            it.getInt(6) == Calls.PRESENTATION_ALLOWED &&
            rawNumber != "-1" &&
            rawNumber != "-2" &&
            rawNumber != "-3"

          val isBlocked = if (
            canCheckBlocked &&
            visible &&
            !rawNumber.isNullOrBlank()
          ) {

            blockedCache.getOrPut(rawNumber) {
              try {
                BlockedNumberContract.isBlocked(
                  context,
                  rawNumber
                )
              } catch (_: Exception) {
                false
              }
            }

          } else {
            false
          }

          if (isBlocked) {
            continue
          }

          val operadora = identificarOperadora(
            it.getString(7),
            it.getString(8)
          )

          items.add(
            mapOf(
              "id" to it.getString(0),
              "number" to if (visible) rawNumber else null,
              "name" to if (visible) it.getString(2) else null,
              "date" to it.getLong(3).toDouble(),
              "duration" to it.getLong(4).toDouble(),
              "type" to it.getInt(5),
              "presentation" to it.getInt(6),
              "operadora" to operadora
            )
          )
        }
      }

      val page = items.take(limit)
      val last = page.lastOrNull()

      mapOf(
        "items" to page,
        "next" to if (
          items.size > limit && last != null
        ) {
          mapOf(
            "date" to last["date"],
            "id" to last["id"]
          )
        } else {
          null
        }
      )
    }
  }
}
