package `in`.araang.sms.service

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import dagger.hilt.android.AndroidEntryPoint
import `in`.araang.sms.BootReceiver
import `in`.araang.sms.MainActivity
import `in`.araang.sms.SmsGatewayApplication
import `in`.araang.sms.data.PreferencesDataStore
import `in`.araang.sms.sms.SmsController
import `in`.araang.sms.websocket.GatewayState
import `in`.araang.sms.websocket.GatewayWebSocketClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import javax.inject.Inject

@AndroidEntryPoint
class GatewayForegroundService : Service() {

    companion object {
        private const val TAG = "GatewayFGService"
        const val NOTIFICATION_ID = 1001

        const val ACTION_START = "in.araang.sms.ACTION_START"
        const val ACTION_STOP = "in.araang.sms.ACTION_STOP"

        @Volatile
        var isServiceRunning: Boolean = false
            private set

        fun startService(context: Context) {
            val intent = Intent(context, GatewayForegroundService::class.java).apply {
                action = ACTION_START
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            } catch (e: Exception) {
                Log.w(TAG, "Unable to start foreground service directly: ${e.message}")
            }
        }

        fun stopService(context: Context) {
            val intent = Intent(context, GatewayForegroundService::class.java).apply {
                action = ACTION_STOP
            }
            try {
                context.startService(intent)
            } catch (_: Exception) {}
        }

        fun scheduleSilentRestart(context: Context, delayMs: Long = 3000L) {
            try {
                val restartIntent = Intent(context, BootReceiver::class.java).apply {
                    action = BootReceiver.ACTION_RESTART_GATEWAY
                }
                val pi = PendingIntent.getBroadcast(
                    context,
                    7001,
                    restartIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + delayMs, pi)
            } catch (e: Exception) {
                Log.w(TAG, "scheduleSilentRestart failed: ${e.message}")
            }
        }
    }

    @Inject lateinit var webSocketClient: GatewayWebSocketClient
    @Inject lateinit var smsController: SmsController
    @Inject lateinit var preferencesDataStore: PreferencesDataStore

    private val serviceScope = CoroutineScope(Dispatchers.Default + SupervisorJob())
    private var isRunning = false
    private var stoppedExplicitly = false
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isServiceRunning = true
        registerNetworkCallback()
        GatewayWatchdogWorker.schedule(applicationContext)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START
        if (action == ACTION_STOP) {
            stoppedExplicitly = true
            stopGateway()
            stopSelf()
            return START_NOT_STICKY
        }

        stoppedExplicitly = false
        startInForeground()

        if (!isRunning) {
            isRunning = true
            startGateway()
        }

        return START_STICKY
    }

    private fun startInForeground() {
        val initialNotification = buildNotification("Active — Monitoring 24/7")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, initialNotification, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } else {
            startForeground(NOTIFICATION_ID, initialNotification)
        }
    }

    private fun startGateway() {
        smsController.start()

        // 1. Observe connection settings and connect WebSocket
        serviceScope.launch {
            combine(
                preferencesDataStore.serverUrlFlow,
                preferencesDataStore.apiKeyFlow,
                preferencesDataStore.isGatewayEnabledFlow
            ) { url, apiKey, isEnabled -> Triple(url, apiKey, isEnabled) }
                .distinctUntilChanged()
                .collect { (url, apiKey, isEnabled) ->
                    if (isEnabled) {
                        webSocketClient.connect(url, apiKey)
                    } else {
                        webSocketClient.disconnect()
                    }
                }
        }

        // 2. Update silent foreground notification when state changes
        serviceScope.launch {
            webSocketClient.gatewayState.collect { state ->
                val statusText = when (state) {
                    is GatewayState.Connected -> "Online • NOF + HOD SMS & WhatsApp"
                    is GatewayState.Connecting -> "Connecting to THEPOS Server..."
                    is GatewayState.Disconnected -> "Reconnecting..."
                    is GatewayState.Error -> "Retrying: ${state.message.take(40)}"
                }
                updateNotification(statusText)
            }
        }

        // 3. Incoming SMS requests -> SmsController
        serviceScope.launch {
            webSocketClient.incomingRequests.collect { request ->
                if (preferencesDataStore.isGatewayEnabledFlow.first()) {
                    smsController.enqueue(request)
                }
            }
        }

        // 4. Outgoing SMS results -> Server WebSocket
        serviceScope.launch {
            smsController.sendResults.collect { result ->
                webSocketClient.sendResult(result)
            }
        }

        // 5. Real-time WhatsApp / SMS logs pushed from server (NOF + HouseOfDrapes)
        serviceScope.launch {
            webSocketClient.incomingMessageLogs.collect { entry ->
                if (entry.channel == "whatsapp" && entry.status == "sent") {
                    preferencesDataStore.incrementWaCount()
                }
                preferencesDataStore.addLogEntry(
                    requestId = entry.requestId,
                    phone = entry.phone,
                    status = entry.status,
                    type = entry.type,
                    error = entry.error,
                    store = entry.store,
                    channel = entry.channel,
                    preview = entry.preview
                )
            }
        }
    }

    private fun registerNetworkCallback() {
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val req = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            val cb = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    webSocketClient.forceReconnectIfDisconnected()
                }
            }
            cm.registerNetworkCallback(req, cb)
            networkCallback = cb
        } catch (e: Exception) {
            Log.w(TAG, "NetworkCallback registration failed: ${e.message}")
        }
    }

    private fun unregisterNetworkCallback() {
        networkCallback?.let { cb ->
            try {
                val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                cm.unregisterNetworkCallback(cb)
            } catch (_: Exception) {}
        }
        networkCallback = null
    }

    private fun stopGateway() {
        isRunning = false
        smsController.stop()
        webSocketClient.disconnect()
    }

    private fun buildNotification(statusText: String): Notification {
        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, SmsGatewayApplication.CHANNEL_SERVICE)
            .setSmallIcon(android.R.drawable.stat_notify_sync)
            .setContentTitle("THEPOS Gateway — Active")
            .setContentText(statusText)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setSilent(true)
            .setOngoing(true)
            .setShowWhen(false)
            .setContentIntent(pendingIntent)
            .build()
    }

    private fun updateNotification(statusText: String) {
        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        notificationManager.notify(NOTIFICATION_ID, buildNotification(statusText))
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        if (!stoppedExplicitly) {
            Log.i(TAG, "App swiped from recents — scheduling silent 24/7 restart")
            scheduleSilentRestart(applicationContext, 3000L)
        }
    }

    override fun onDestroy() {
        isServiceRunning = false
        unregisterNetworkCallback()
        stopGateway()
        serviceScope.cancel()
        if (!stoppedExplicitly) {
            scheduleSilentRestart(applicationContext, 3000L)
        }
        super.onDestroy()
    }
}
