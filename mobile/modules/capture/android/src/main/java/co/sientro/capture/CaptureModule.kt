package co.sientro.capture

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.service.notification.NotificationListenerService
import android.util.Log
import expo.modules.interfaces.permissions.PermissionsResponseListener
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class CaptureOptions : Record {
  @Field var apiUrl: String = ""
  @Field var token: String = ""
  @Field var smsSenders: List<String> = emptyList()
  @Field var smsKeywords: List<String> = emptyList()
  @Field var packages: List<String> = emptyList()
  @Field var bankNames: List<String> = emptyList()
}

class CaptureModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Capture")

    Function("configure") { options: CaptureOptions ->
      CaptureConfig.save(
        context,
        CaptureSettings(
          apiUrl = options.apiUrl,
          token = options.token,
          smsSenders = options.smsSenders,
          smsKeywords = options.smsKeywords,
          packages = options.packages,
          bankNames = options.bankNames
        )
      )
      try {
        NotificationListenerService.requestRebind(BankAlertsService.component(context))
      } catch (e: Exception) {
        Log.w(TAG, e.javaClass.simpleName)
      }
      Unit
    }

    Function("clear") {
      CaptureConfig.clear(context)
      ActivityLog.clear(context)
      try {
        Sender.cancelAll(context)
      } catch (e: Exception) {
        Log.w(TAG, e.javaClass.simpleName)
      }
      Unit
    }

    Function("isConfigured") {
      CaptureConfig.isConfigured(context)
    }

    Function("hasSmsPermission") {
      context.checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
    }

    AsyncFunction("requestSmsPermission") { promise: Promise ->
      val permissions = appContext.permissions
      if (permissions == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      permissions.askForPermissions(
        PermissionsResponseListener { result ->
          promise.resolve(result[Manifest.permission.RECEIVE_SMS]?.status == PermissionsStatus.GRANTED)
        },
        Manifest.permission.RECEIVE_SMS
      )
    }

    Function("hasNotificationAccess") {
      Settings.hasNotificationAccess(context)
    }

    Function("openNotificationAccessSettings") {
      Settings.openNotificationAccessSettings(context, appContext.currentActivity)
    }

    Function("getKeepAliveStatus") {
      Settings.keepAliveStatus(context)
    }

    Function("openBatterySettings") {
      Settings.openBatterySettings(context, appContext.currentActivity)
    }

    Function("openAutostartSettings") {
      Settings.openAutostartSettings(context, appContext.currentActivity)
    }

    Function("openAppSettings") {
      Settings.openAppSettings(context, appContext.currentActivity)
    }

    Function("getActivity") {
      ActivityLog.list(context)
    }

    AsyncFunction("sendTest") { kind: String ->
      val notice = when (kind) {
        "push-nequi" -> Notice.create(
          "push",
          "Nequi",
          "dato-privado",
          "Nequi: Recibiste \$2.000. JUAN PEREZ te envió \$2.000",
          System.currentTimeMillis()
        )
        else -> Notice.create("test", "SíEntró", null, "Prueba de conexión desde el celular", System.currentTimeMillis())
      }
      if (!CaptureConfig.isConfigured(context)) {
        ActivityLog.DROPPED
      } else {
        Sender.sendOrQueue(context, notice)
      }
    }
  }

  companion object {
    private const val TAG = "SientroCapture"
  }
}
