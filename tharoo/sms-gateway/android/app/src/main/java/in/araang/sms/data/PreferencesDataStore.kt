package `in`.araang.sms.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import dagger.hilt.android.qualifiers.ApplicationContext
import `in`.araang.sms.data.model.SmsLogEntry
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import javax.inject.Inject
import javax.inject.Singleton

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "sms_gateway_prefs")

@Singleton
class PreferencesDataStore @Inject constructor(
    @ApplicationContext private val context: Context,
    private val gson: Gson
) {
    companion object {
        val SERVER_URL = stringPreferencesKey("server_url")
        val API_KEY = stringPreferencesKey("api_key")
        val DRP_API_KEY = stringPreferencesKey("drp_api_key")
        val ALERT_PHONE = stringPreferencesKey("alert_phone")
        val GATEWAY_ENABLED = booleanPreferencesKey("enabled")
        val WHATSAPP_FALLBACK = booleanPreferencesKey("wa_fallback")
        val SEND_COUNT_TODAY = intPreferencesKey("send_count")
        val WA_COUNT_TODAY = intPreferencesKey("wa_send_count")
        val LAST_RESET_DATE = stringPreferencesKey("last_reset_date")
        val RECENT_LOGS = stringPreferencesKey("recent_logs")
        val WHATSAPP_CONNECTED = booleanPreferencesKey("wa_connected")
        val WHATSAPP_PHONE = stringPreferencesKey("wa_phone")
        val DRP_WHATSAPP_CONNECTED = booleanPreferencesKey("drp_wa_connected")
        val DRP_WHATSAPP_PHONE = stringPreferencesKey("drp_wa_phone")

        const val DEFAULT_SERVER_URL = "wss://sms.5araang.in/gateway"
        const val DEFAULT_API_KEY = "af49d26133762660e4dc9c880f40cffcb575e5a5dc9ab82f"
        const val DEFAULT_DRP_API_KEY = "hod_drp_v2_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c"
        const val DEFAULT_ALERT_PHONE = "7034624263"
        private const val MAX_STORED_LOGS = 30
    }

    val serverUrlFlow: Flow<String> = context.dataStore.data.map { it[SERVER_URL] ?: DEFAULT_SERVER_URL }
    val apiKeyFlow: Flow<String> = context.dataStore.data.map { it[API_KEY] ?: DEFAULT_API_KEY }
    val drpApiKeyFlow: Flow<String> = context.dataStore.data.map { it[DRP_API_KEY] ?: DEFAULT_DRP_API_KEY }
    val alertPhoneFlow: Flow<String> = context.dataStore.data.map { it[ALERT_PHONE] ?: DEFAULT_ALERT_PHONE }
    val isGatewayEnabledFlow: Flow<Boolean> = context.dataStore.data.map { it[GATEWAY_ENABLED] ?: true }
    val isWhatsAppFallbackEnabledFlow: Flow<Boolean> = context.dataStore.data.map { it[WHATSAPP_FALLBACK] ?: true }
    val isWhatsAppConnectedFlow: Flow<Boolean> = context.dataStore.data.map { it[WHATSAPP_CONNECTED] ?: false }
    val whatsAppPhoneFlow: Flow<String> = context.dataStore.data.map { it[WHATSAPP_PHONE] ?: "" }
    val isDrpWhatsAppConnectedFlow: Flow<Boolean> = context.dataStore.data.map { it[DRP_WHATSAPP_CONNECTED] ?: false }
    val drpWhatsAppPhoneFlow: Flow<String> = context.dataStore.data.map { it[DRP_WHATSAPP_PHONE] ?: "" }

    val sendCountTodayFlow: Flow<Int> = context.dataStore.data.map { preferences ->
        if ((preferences[LAST_RESET_DATE] ?: "") == getTodayDateString()) {
            preferences[SEND_COUNT_TODAY] ?: 0
        } else 0
    }

    val waCountTodayFlow: Flow<Int> = context.dataStore.data.map { preferences ->
        if ((preferences[LAST_RESET_DATE] ?: "") == getTodayDateString()) {
            preferences[WA_COUNT_TODAY] ?: 0
        } else 0
    }

    val recentLogsFlow: Flow<List<SmsLogEntry>> = context.dataStore.data.map { preferences ->
        val json = preferences[RECENT_LOGS] ?: "[]"
        try {
            val type = object : TypeToken<List<SmsLogEntry>>() {}.type
            gson.fromJson<List<SmsLogEntry>>(json, type) ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    suspend fun setServerUrl(url: String) {
        context.dataStore.edit { it[SERVER_URL] = url.trim() }
    }

    suspend fun setApiKey(apiKey: String) {
        context.dataStore.edit { it[API_KEY] = apiKey.trim() }
    }

    suspend fun setDrpApiKey(apiKey: String) {
        context.dataStore.edit { it[DRP_API_KEY] = apiKey.trim() }
    }

    suspend fun setAlertPhone(phone: String) {
        context.dataStore.edit { it[ALERT_PHONE] = phone.trim() }
    }

    suspend fun setGatewayEnabled(enabled: Boolean) {
        context.dataStore.edit { it[GATEWAY_ENABLED] = enabled }
    }

    suspend fun setWhatsAppFallbackEnabled(enabled: Boolean) {
        context.dataStore.edit { it[WHATSAPP_FALLBACK] = enabled }
    }

    suspend fun setWhatsAppStatus(connected: Boolean, phone: String = "") {
        context.dataStore.edit {
            it[WHATSAPP_CONNECTED] = connected
            it[WHATSAPP_PHONE] = phone
        }
    }

    suspend fun setDrpWhatsAppStatus(connected: Boolean, phone: String = "") {
        context.dataStore.edit {
            it[DRP_WHATSAPP_CONNECTED] = connected
            it[DRP_WHATSAPP_PHONE] = phone
        }
    }

    suspend fun incrementSendCount() {
        val today = getTodayDateString()
        context.dataStore.edit { preferences ->
            val sameDay = (preferences[LAST_RESET_DATE] ?: "") == today
            val currentSms = if (sameDay) preferences[SEND_COUNT_TODAY] ?: 0 else 0
            val currentWa = if (sameDay) preferences[WA_COUNT_TODAY] ?: 0 else 0
            preferences[LAST_RESET_DATE] = today
            preferences[SEND_COUNT_TODAY] = currentSms + 1
            preferences[WA_COUNT_TODAY] = currentWa
        }
    }

    suspend fun incrementWaCount() {
        val today = getTodayDateString()
        context.dataStore.edit { preferences ->
            val sameDay = (preferences[LAST_RESET_DATE] ?: "") == today
            val currentSms = if (sameDay) preferences[SEND_COUNT_TODAY] ?: 0 else 0
            val currentWa = if (sameDay) preferences[WA_COUNT_TODAY] ?: 0 else 0
            preferences[LAST_RESET_DATE] = today
            preferences[SEND_COUNT_TODAY] = currentSms
            preferences[WA_COUNT_TODAY] = currentWa + 1
        }
    }

    suspend fun addLogEntry(
        requestId: String,
        phone: String,
        status: String,
        type: String,
        error: String? = null,
        store: String = "newoldfinds",
        channel: String = "sms",
        preview: String = ""
    ) {
        val newEntry = SmsLogEntry(
            requestId = requestId,
            phone = phone,
            maskedPhone = maskPhoneNumber(phone),
            status = status,
            timestamp = System.currentTimeMillis(),
            type = type,
            error = error?.take(140),
            store = store,
            channel = channel,
            preview = preview.replace("\n", " ").trim().take(80)
        )

        context.dataStore.edit { preferences ->
            val json = preferences[RECENT_LOGS] ?: "[]"
            val typeToken = object : TypeToken<List<SmsLogEntry>>() {}.type
            val currentList: MutableList<SmsLogEntry> = try {
                gson.fromJson<List<SmsLogEntry>>(json, typeToken)?.toMutableList() ?: mutableListOf()
            } catch (_: Exception) {
                mutableListOf()
            }

            currentList.add(0, newEntry)
            val trimmedList = currentList.take(MAX_STORED_LOGS)
            preferences[RECENT_LOGS] = gson.toJson(trimmedList)
        }
    }

    fun maskPhoneNumber(phone: String): String {
        val cleaned = phone.trim()
        return if (cleaned.length >= 8) {
            val visibleStart = cleaned.take(cleaned.length - 5)
            "$visibleStart XXXXX"
        } else {
            cleaned
        }
    }

    private fun getTodayDateString(): String {
        return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    }
}
