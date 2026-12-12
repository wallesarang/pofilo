package `in`.araang.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import `in`.araang.sms.service.GatewayForegroundService
import `in`.araang.sms.service.GatewayWatchdogWorker

class BootReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "BootReceiver"
        const val ACTION_RESTART_GATEWAY = "in.araang.sms.ACTION_RESTART_GATEWAY"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        Log.i(TAG, "Received restart/boot broadcast: $action")

        if (action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_LOCKED_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == Intent.ACTION_REBOOT ||
            action == "android.intent.action.QUICKBOOT_POWERON" ||
            action == "com.htc.intent.action.QUICKBOOT_POWERON" ||
            action == ACTION_RESTART_GATEWAY
        ) {
            GatewayWatchdogWorker.schedule(context)
            GatewayForegroundService.startService(context)
        }
    }
}
