package `in`.araang.sms

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.util.Log
import dagger.hilt.android.HiltAndroidApp
import `in`.araang.sms.service.GatewayForegroundService
import `in`.araang.sms.service.GatewayWatchdogWorker

@HiltAndroidApp
class SmsGatewayApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
        installCrashAutoRestartHandler()
        GatewayWatchdogWorker.schedule(this)
    }

    private fun installCrashAutoRestartHandler() {
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            try {
                Log.e("TheposApp", "Uncaught crash on ${thread.name}; scheduling silent restart in 2s", throwable)
                GatewayForegroundService.scheduleSilentRestart(applicationContext, 2000L)
            } catch (_: Exception) {}
            previous?.uncaughtException(thread, throwable)
        }
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            // Silent 24/7 Foreground Service Channel (no sound, no vibration, no badge)
            val serviceChannel = NotificationChannel(
                CHANNEL_SERVICE,
                getString(R.string.service_notification_channel_name),
                NotificationManager.IMPORTANCE_MIN
            ).apply {
                description = "Silent 24/7 THEPOS Gateway background status"
                setShowBadge(false)
                setSound(null, null)
                enableVibration(false)
                enableLights(false)
            }

            // WhatsApp Fallback Channel
            val fallbackChannel = NotificationChannel(
                CHANNEL_FALLBACK,
                getString(R.string.fallback_notification_channel_name),
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Alerts when SMS fails so you can send via WhatsApp"
                setShowBadge(true)
            }

            notificationManager.createNotificationChannels(listOf(serviceChannel, fallbackChannel))
        }
    }

    companion object {
        const val CHANNEL_SERVICE = "thepos_gateway_silent_service"
        const val CHANNEL_FALLBACK = "sms_gateway_whatsapp_fallback"
    }
}
