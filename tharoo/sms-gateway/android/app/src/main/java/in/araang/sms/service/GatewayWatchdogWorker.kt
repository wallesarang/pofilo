package `in`.araang.sms.service

import android.content.Context
import android.util.Log
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import `in`.araang.sms.websocket.GatewayWebSocketClient
import java.util.concurrent.TimeUnit

/**
 * Ultra-lightweight 15-minute Watchdog Worker.
 * Ensures GatewayForegroundService stays running 24/7 even after OEM battery kills or crashes.
 */
class GatewayWatchdogWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : Worker(appContext, workerParams) {

    companion object {
        private const val TAG = "GatewayWatchdog"
        private const val WORK_NAME = "thepos_gateway_24x7_watchdog"

        fun schedule(context: Context) {
            val req = PeriodicWorkRequestBuilder<GatewayWatchdogWorker>(15, TimeUnit.MINUTES)
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                req
            )
        }
    }

    override fun doWork(): Result {
        try {
            if (!GatewayForegroundService.isServiceRunning) {
                Log.i(TAG, "Service not running — restarting THEPOS Gateway silently")
                GatewayForegroundService.startService(applicationContext)
            } else {
                GatewayWebSocketClient.instance?.forceReconnectIfDisconnected()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Watchdog check error: ${e.message}")
        }
        return Result.success()
    }
}
