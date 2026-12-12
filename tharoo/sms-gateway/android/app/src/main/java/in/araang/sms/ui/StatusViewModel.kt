package `in`.araang.sms.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.gson.Gson
import com.google.gson.JsonObject
import dagger.hilt.android.lifecycle.HiltViewModel
import `in`.araang.sms.data.PreferencesDataStore
import `in`.araang.sms.data.model.SmsLogEntry
import `in`.araang.sms.websocket.GatewayState
import `in`.araang.sms.websocket.GatewayWebSocketClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import javax.inject.Inject

@HiltViewModel
class StatusViewModel @Inject constructor(
    private val preferencesDataStore: PreferencesDataStore,
    private val webSocketClient: GatewayWebSocketClient,
    private val okHttpClient: OkHttpClient,
    private val gson: Gson
) : ViewModel() {

    val gatewayState: StateFlow<GatewayState> = webSocketClient.gatewayState

    val serverUrl: StateFlow<String> = preferencesDataStore.serverUrlFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), PreferencesDataStore.DEFAULT_SERVER_URL)

    val apiKey: StateFlow<String> = preferencesDataStore.apiKeyFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), PreferencesDataStore.DEFAULT_API_KEY)

    val drpApiKey: StateFlow<String> = preferencesDataStore.drpApiKeyFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), PreferencesDataStore.DEFAULT_DRP_API_KEY)

    val alertPhone: StateFlow<String> = preferencesDataStore.alertPhoneFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), PreferencesDataStore.DEFAULT_ALERT_PHONE)

    val isGatewayEnabled: StateFlow<Boolean> = preferencesDataStore.isGatewayEnabledFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), true)

    val isWhatsAppFallbackEnabled: StateFlow<Boolean> = preferencesDataStore.isWhatsAppFallbackEnabledFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), true)

    // Store 1: NewOldFinds WhatsApp
    val isWhatsAppConnected: StateFlow<Boolean> = preferencesDataStore.isWhatsAppConnectedFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), false)

    val whatsAppPhone: StateFlow<String> = preferencesDataStore.whatsAppPhoneFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), "")

    // Store 2: HouseOfDrapes WhatsApp (/drp)
    val isDrpWhatsAppConnected: StateFlow<Boolean> = preferencesDataStore.isDrpWhatsAppConnectedFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), false)

    val drpWhatsAppPhone: StateFlow<String> = preferencesDataStore.drpWhatsAppPhoneFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), "")

    val sendCountToday: StateFlow<Int> = preferencesDataStore.sendCountTodayFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    val waCountToday: StateFlow<Int> = preferencesDataStore.waCountTodayFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    val recentLogs: StateFlow<List<SmsLogEntry>> = preferencesDataStore.recentLogsFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _pairingLoading = MutableStateFlow(false)
    val pairingLoading: StateFlow<Boolean> = _pairingLoading.asStateFlow()

    private val _qrDataUrl = MutableStateFlow<String?>(null)
    val qrDataUrl: StateFlow<String?> = _qrDataUrl.asStateFlow()

    private val _drpQrDataUrl = MutableStateFlow<String?>(null)
    val drpQrDataUrl: StateFlow<String?> = _drpQrDataUrl.asStateFlow()

    fun toggleGateway(enabled: Boolean) {
        viewModelScope.launch { preferencesDataStore.setGatewayEnabled(enabled) }
    }

    fun toggleWhatsAppFallback(enabled: Boolean) {
        viewModelScope.launch { preferencesDataStore.setWhatsAppFallbackEnabled(enabled) }
    }

    fun updateSettings(serverUrl: String, apiKey: String, drpApiKey: String, alertPhone: String) {
        viewModelScope.launch {
            preferencesDataStore.setServerUrl(serverUrl)
            preferencesDataStore.setApiKey(apiKey)
            preferencesDataStore.setDrpApiKey(drpApiKey)
            preferencesDataStore.setAlertPhone(alertPhone)
        }
    }

    private fun getHttpBaseUrl(): String {
        return serverUrl.value
            .replace("wss://", "https://")
            .replace("ws://", "http://")
            .replace("/gateway", "")
            .trimEnd('/')
    }

    fun refreshAllWhatsAppStatus() {
        checkWhatsAppStatus()
        checkDrpWhatsAppStatus()
    }

    fun checkWhatsAppStatus(onResult: ((Boolean, String?) -> Unit)? = null) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val request = Request.Builder()
                    .url("${getHttpBaseUrl()}/api/whatsapp/status")
                    .addHeader("X-Gateway-Key", apiKey.value)
                    .get()
                    .build()

                okHttpClient.newCall(request).execute().use { response ->
                    val bodyStr = response.body?.string() ?: ""
                    val json = try { gson.fromJson(bodyStr, JsonObject::class.java) } catch (_: Exception) { null }
                    val ready = json?.get("ready")?.asBoolean ?: false
                    val phone = if (json?.has("phone") == true && !json.get("phone").isJsonNull) json.get("phone").asString else ""
                    val qr = if (json?.has("qr") == true && !json.get("qr").isJsonNull) json.get("qr").asString else null

                    preferencesDataStore.setWhatsAppStatus(ready, if (ready) phone else "")
                    _qrDataUrl.value = if (ready) null else qr

                    launch(Dispatchers.Main) { onResult?.invoke(ready, phone) }
                }
            } catch (_: Exception) {
                launch(Dispatchers.Main) { onResult?.invoke(false, null) }
            }
        }
    }

    fun checkDrpWhatsAppStatus(onResult: ((Boolean, String?) -> Unit)? = null) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val request = Request.Builder()
                    .url("${getHttpBaseUrl()}/drp/api/whatsapp/status")
                    .addHeader("X-Gateway-Key", drpApiKey.value)
                    .get()
                    .build()

                okHttpClient.newCall(request).execute().use { response ->
                    val bodyStr = response.body?.string() ?: ""
                    val json = try { gson.fromJson(bodyStr, JsonObject::class.java) } catch (_: Exception) { null }
                    val ready = json?.get("ready")?.asBoolean ?: false
                    val rawUser = if (json?.has("connectedUser") == true && !json.get("connectedUser").isJsonNull) {
                        json.get("connectedUser").asString.substringBefore(":").substringBefore("@")
                    } else ""
                    val qr = if (json?.has("qrDataUrl") == true && !json.get("qrDataUrl").isJsonNull) {
                        json.get("qrDataUrl").asString
                    } else null

                    preferencesDataStore.setDrpWhatsAppStatus(ready, if (ready) rawUser else "")
                    _drpQrDataUrl.value = if (ready) null else qr

                    launch(Dispatchers.Main) { onResult?.invoke(ready, rawUser) }
                }
            } catch (_: Exception) {
                launch(Dispatchers.Main) { onResult?.invoke(false, null) }
            }
        }
    }

    fun requestPairingCode(phone: String, onResult: (String?, String?) -> Unit) {
        viewModelScope.launch(Dispatchers.IO) {
            _pairingLoading.value = true
            try {
                val jsonBody = gson.toJson(mapOf("phone" to phone))
                val request = Request.Builder()
                    .url("${getHttpBaseUrl()}/api/whatsapp/pairing-code")
                    .addHeader("X-Gateway-Key", apiKey.value)
                    .addHeader("Content-Type", "application/json")
                    .post(jsonBody.toRequestBody("application/json".toMediaTypeOrNull()))
                    .build()

                okHttpClient.newCall(request).execute().use { response ->
                    val bodyStr = response.body?.string() ?: ""
                    val json = try { gson.fromJson(bodyStr, JsonObject::class.java) } catch (_: Exception) { null }
                    val code = if (json?.has("code") == true && !json.get("code").isJsonNull) json.get("code").asString else null
                    val err = if (json?.has("error") == true && !json.get("error").isJsonNull) {
                        json.get("error").asString
                    } else if (code == null) {
                        bodyStr.ifBlank { "HTTP ${response.code}" }
                    } else null
                    _pairingLoading.value = false
                    launch(Dispatchers.Main) { onResult(code, err) }
                }
            } catch (e: Exception) {
                _pairingLoading.value = false
                launch(Dispatchers.Main) { onResult(null, e.message) }
            }
        }
    }

    fun disconnectWhatsApp(store: String, onResult: (Boolean) -> Unit) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val isDrp = store == "houseofdrapes"
                val url = if (isDrp) "${getHttpBaseUrl()}/drp/api/whatsapp/logout" else "${getHttpBaseUrl()}/api/whatsapp/logout"
                val key = if (isDrp) drpApiKey.value else apiKey.value
                val request = Request.Builder()
                    .url(url)
                    .addHeader("X-Gateway-Key", key)
                    .post("{}".toRequestBody("application/json".toMediaTypeOrNull()))
                    .build()

                okHttpClient.newCall(request).execute().use { response ->
                    if (isDrp) {
                        preferencesDataStore.setDrpWhatsAppStatus(false, "")
                        _drpQrDataUrl.value = null
                    } else {
                        preferencesDataStore.setWhatsAppStatus(false, "")
                        _qrDataUrl.value = null
                    }
                    launch(Dispatchers.Main) { onResult(response.isSuccessful) }
                }
            } catch (_: Exception) {
                launch(Dispatchers.Main) { onResult(false) }
            }
        }
    }
}
