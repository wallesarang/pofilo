package `in`.araang.sms.websocket

import android.util.Log
import com.google.gson.Gson
import com.google.gson.JsonParser
import `in`.araang.sms.data.model.SmsLogEntry
import `in`.araang.sms.data.model.SmsRequest
import `in`.araang.sms.data.model.SmsResult
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import java.util.concurrent.atomic.AtomicBoolean
import javax.inject.Inject
import javax.inject.Singleton

sealed class GatewayState {
    object Connecting : GatewayState()
    object Connected : GatewayState()
    data class Error(val message: String) : GatewayState()
    object Disconnected : GatewayState()
}

@Singleton
class GatewayWebSocketClient @Inject constructor(
    private val okHttpClient: OkHttpClient,
    private val gson: Gson
) {
    companion object {
        private const val TAG = "GatewayWSClient"
        private const val MIN_RECONNECT_DELAY_MS = 1000L
        private const val MAX_RECONNECT_DELAY_MS = 30000L

        @Volatile
        var instance: GatewayWebSocketClient? = null
    }

    init {
        instance = this
    }

    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    private val _gatewayState = MutableStateFlow<GatewayState>(GatewayState.Disconnected)
    val gatewayState: StateFlow<GatewayState> = _gatewayState.asStateFlow()

    private val _incomingRequests = MutableSharedFlow<SmsRequest>(extraBufferCapacity = 64)
    val incomingRequests: SharedFlow<SmsRequest> = _incomingRequests.asSharedFlow()

    private val _incomingMessageLogs = MutableSharedFlow<SmsLogEntry>(extraBufferCapacity = 64)
    val incomingMessageLogs: SharedFlow<SmsLogEntry> = _incomingMessageLogs.asSharedFlow()

    private var activeWebSocket: WebSocket? = null
    private var currentUrl: String = ""
    private var currentApiKey: String = ""
    private var reconnectAttempt = 0
    private var reconnectJob: Job? = null
    private val shouldStayConnected = AtomicBoolean(false)

    fun connect(url: String, apiKey: String) {
        val cleanUrl = url.trim()
        val cleanApiKey = apiKey.trim()
        if (shouldStayConnected.get() && currentUrl == cleanUrl && currentApiKey == cleanApiKey && _gatewayState.value is GatewayState.Connected) {
            return
        }
        currentUrl = cleanUrl
        currentApiKey = cleanApiKey
        shouldStayConnected.set(true)
        reconnectAttempt = 0

        cancelPendingReconnect()
        initiateConnection()
    }

    fun forceReconnectIfDisconnected() {
        if (!shouldStayConnected.get() || currentUrl.isBlank()) return
        if (_gatewayState.value !is GatewayState.Connected && _gatewayState.value !is GatewayState.Connecting) {
            Log.i(TAG, "Network restored / watchdog triggered — reconnecting WebSocket immediately")
            reconnectAttempt = 0
            cancelPendingReconnect()
            initiateConnection()
        }
    }

    private fun initiateConnection() {
        if (!shouldStayConnected.get()) return
        if (currentUrl.isBlank()) {
            _gatewayState.value = GatewayState.Error("Server URL is empty")
            return
        }

        _gatewayState.value = GatewayState.Connecting
        Log.i(TAG, "Connecting to WebSocket: $currentUrl")

        try {
            val request = Request.Builder()
                .url(currentUrl)
                .addHeader("X-Gateway-Key", currentApiKey)
                .build()

            val oldSocket = activeWebSocket
            activeWebSocket = null
            try { oldSocket?.cancel() } catch (_: Exception) {}

            activeWebSocket = okHttpClient.newWebSocket(request, object : WebSocketListener() {
                override fun onOpen(webSocket: WebSocket, response: Response) {
                    if (webSocket !== activeWebSocket) {
                        try { webSocket.close(1000, "stale") } catch (_: Exception) {}
                        return
                    }
                    Log.i(TAG, "WebSocket connected to $currentUrl")
                    _gatewayState.value = GatewayState.Connected
                    reconnectAttempt = 0
                }

                override fun onMessage(webSocket: WebSocket, text: String) {
                    if (webSocket !== activeWebSocket) return
                    handleIncomingMessage(text)
                }

                override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                    if (webSocket !== activeWebSocket) return
                    handleIncomingMessage(bytes.utf8())
                }

                override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                    if (webSocket !== activeWebSocket) return
                    webSocket.close(1000, null)
                }

                override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                    if (webSocket !== activeWebSocket) return
                    _gatewayState.value = GatewayState.Disconnected
                    scheduleReconnect()
                }

                override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                    if (webSocket !== activeWebSocket) return
                    val errMsg = t.message ?: "Connection failure"
                    Log.e(TAG, "WebSocket failure: $errMsg")
                    _gatewayState.value = GatewayState.Error(errMsg)
                    scheduleReconnect()
                }
            })
        } catch (e: Exception) {
            _gatewayState.value = GatewayState.Error(e.message ?: "WebSocket init failed")
            scheduleReconnect()
        }
    }

    private fun handleIncomingMessage(text: String) {
        try {
            val obj = JsonParser.parseString(text).asJsonObject

            // 1. Real-time WhatsApp / SMS log event pushed from server (NewOldFinds or HouseOfDrapes)
            if (obj.has("event") && obj.get("event").asString == "message_log") {
                val phone = obj.get("phone")?.asString ?: ""
                val masked = if (phone.length >= 8) "${phone.take(phone.length - 5)} XXXXX" else phone
                val entry = SmsLogEntry(
                    requestId = obj.get("requestId")?.asString ?: "log_${System.currentTimeMillis()}",
                    phone = phone,
                    maskedPhone = masked,
                    status = obj.get("status")?.asString ?: "sent",
                    timestamp = obj.get("timestamp")?.asLong ?: System.currentTimeMillis(),
                    type = obj.get("type")?.asString ?: "notification",
                    error = if (obj.has("error") && !obj.get("error").isJsonNull) obj.get("error").asString else null,
                    store = obj.get("store")?.asString ?: "newoldfinds",
                    channel = obj.get("channel")?.asString ?: "whatsapp",
                    preview = obj.get("preview")?.asString ?: ""
                )
                if (!_incomingMessageLogs.tryEmit(entry)) {
                    scope.launch { _incomingMessageLogs.emit(entry) }
                }
                return
            }

            // 2. Incoming SMS send request for device SIM
            val request = gson.fromJson(obj, SmsRequest::class.java)
            if (request != null && request.phone.isNotBlank() && request.message.isNotBlank()) {
                if (!_incomingRequests.tryEmit(request)) {
                    scope.launch { _incomingRequests.emit(request) }
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "JSON parsing error: ${e.message}")
        }
    }

    fun sendResult(result: SmsResult): Boolean {
        val ws = activeWebSocket
        if (ws == null || _gatewayState.value !is GatewayState.Connected) return false
        return try {
            ws.send(gson.toJson(result))
        } catch (e: Exception) {
            Log.e(TAG, "Error sending SmsResult: ${e.message}")
            false
        }
    }

    fun sendPaymentNotification(paymentJson: String): Boolean {
        val ws = activeWebSocket
        if (ws == null || _gatewayState.value !is GatewayState.Connected) return false
        return try {
            val payload = mapOf(
                "type" to "payment_received",
                "data" to gson.fromJson(paymentJson, Any::class.java)
            )
            ws.send(gson.toJson(payload))
        } catch (e: Exception) {
            Log.e(TAG, "Error sending payment over WS: ${e.message}")
            false
        }
    }

    private fun scheduleReconnect() {
        if (!shouldStayConnected.get()) return
        cancelPendingReconnect()
        reconnectJob = scope.launch {
            val delayMs = (MIN_RECONNECT_DELAY_MS * (1L shl reconnectAttempt.coerceAtMost(5)))
                .coerceAtMost(MAX_RECONNECT_DELAY_MS)
            reconnectAttempt++
            delay(delayMs)
            if (isActive && shouldStayConnected.get()) {
                initiateConnection()
            }
        }
    }

    private fun cancelPendingReconnect() {
        reconnectJob?.cancel()
        reconnectJob = null
    }

    fun disconnect() {
        shouldStayConnected.set(false)
        cancelPendingReconnect()
        try { activeWebSocket?.close(1000, "Service stopped") } catch (_: Exception) {}
        activeWebSocket = null
        _gatewayState.value = GatewayState.Disconnected
    }
}
