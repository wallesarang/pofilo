package `in`.araang.sms.sms

import android.content.Context
import android.os.Build
import android.os.PowerManager
import android.telephony.SmsManager
import android.telephony.SubscriptionManager
import android.util.Log
import dagger.hilt.android.qualifiers.ApplicationContext
import `in`.araang.sms.data.PreferencesDataStore
import `in`.araang.sms.data.model.SmsRequest
import `in`.araang.sms.data.model.SmsResult
import `in`.araang.sms.whatsapp.WhatsAppFallback
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import java.util.concurrent.atomic.AtomicLong
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class SmsController @Inject constructor(
    @ApplicationContext private val context: Context,
    private val smsDeliveryTracker: SmsDeliveryTracker,
    private val whatsAppFallback: WhatsAppFallback,
    private val preferencesDataStore: PreferencesDataStore,
    private val powerManager: PowerManager
) {
    companion object {
        private const val TAG = "SmsController"
        private const val SEND_RATE_LIMIT_DELAY_MS = 1200L
        private const val SMS_DELIVERY_TIMEOUT_MS = 25000L
        private const val WAKELOCK_TIMEOUT_MS = 32000L
        private const val ALERT_COOLDOWN_MS = 30000L
    }

    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val sendQueue = Channel<SmsRequest>(capacity = 64)
    private val _sendResults = MutableSharedFlow<SmsResult>(extraBufferCapacity = 32)
    val sendResults: SharedFlow<SmsResult> = _sendResults.asSharedFlow()

    private var queueWorkerJob: Job? = null
    private val lastAlertSentAt = AtomicLong(0L)

    fun start() {
        smsDeliveryTracker.startTracking()
        startQueueWorker()
    }

    fun stop() {
        queueWorkerJob?.cancel()
        queueWorkerJob = null
        smsDeliveryTracker.stopTracking()
    }

    fun enqueue(request: SmsRequest) {
        Log.i(TAG, "Enqueuing SmsRequest id=${request.requestId} store=${request.store} phone=${request.phone} type=${request.type}")
        if (!sendQueue.trySend(request).isSuccess) {
            scope.launch { sendQueue.send(request) }
        }
    }

    /**
     * Resolves an active SmsManager dynamically on every send so dual-SIM changes
     * or boot-time SIM initialization never cause stale-subscription OTP failures.
     */
    @Suppress("DEPRECATION")
    private fun resolveActiveSmsManager(): SmsManager {
        var subId = SubscriptionManager.getDefaultSmsSubscriptionId()
        if (subId == SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
            try {
                val subMgr = context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
                val activeList = subMgr?.activeSubscriptionInfoList
                if (!activeList.isNullOrEmpty()) {
                    subId = activeList[0].subscriptionId
                }
            } catch (_: SecurityException) {
            } catch (_: Exception) {
            }
        }

        return if (subId != SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                context.getSystemService(SmsManager::class.java)?.createForSubscriptionId(subId)
                    ?: SmsManager.getSmsManagerForSubscriptionId(subId)
            } else {
                SmsManager.getSmsManagerForSubscriptionId(subId)
            }
        } else {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                context.getSystemService(SmsManager::class.java) ?: SmsManager.getDefault()
            } else {
                SmsManager.getDefault()
            }
        }
    }

    private fun formatIndianPhone(raw: String): String {
        val cleaned = raw.trim().replace(Regex("[^0-9+]"), "")
        return when {
            cleaned.startsWith("+") -> cleaned
            cleaned.length == 10 -> "+91$cleaned"
            cleaned.length == 11 && cleaned.startsWith("0") -> "+91${cleaned.substring(1)}"
            cleaned.length == 12 && cleaned.startsWith("91") -> "+$cleaned"
            else -> cleaned
        }
    }

    private fun startQueueWorker() {
        if (queueWorkerJob?.isActive == true) return

        queueWorkerJob = scope.launch {
            Log.i(TAG, "SMS Queue worker started")
            while (isActive) {
                try {
                    val request = sendQueue.receive()
                    processSendRequest(request)
                    delay(SEND_RATE_LIMIT_DELAY_MS)
                } catch (e: Exception) {
                    if (e is kotlinx.coroutines.CancellationException) throw e
                    Log.e(TAG, "Exception in SMS queue worker: ${e.message}", e)
                }
            }
        }
    }

    private suspend fun processSendRequest(request: SmsRequest) {
        val formattedPhone = formatIndianPhone(request.phone)
        if (formattedPhone.replace("+", "").length < 10) {
            handleSendOutcome(request, SmsSendOutcome.Failure(-2, "Invalid phone number: ${request.phone}"))
            return
        }

        val wakeLock = powerManager.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "TheposGateway:SendWakeLock"
        ).apply { setReferenceCounted(false) }

        try {
            wakeLock.acquire(WAKELOCK_TIMEOUT_MS)

            // Attempt 1
            var outcome = dispatchOnce(request.requestId, formattedPhone, request.message)

            // Auto-retry once for OTPs on transient carrier/radio/timeout failure
            if (request.type.equals("otp", ignoreCase = true) && outcome !is SmsSendOutcome.Success) {
                val isPermanent = outcome is SmsSendOutcome.Failure &&
                    (outcome.errorCode == SmsManager.RESULT_ERROR_RADIO_OFF || outcome.errorCode == 16)
                if (!isPermanent) {
                    Log.w(TAG, "OTP attempt 1 failed (${outcome}); retrying once in 2s...")
                    delay(2000L)
                    outcome = dispatchOnce("${request.requestId}_r1", formattedPhone, request.message)
                }
            }

            handleSendOutcome(request, outcome)
        } catch (e: Exception) {
            Log.e(TAG, "Unexpected error dispatching SMS for id=${request.requestId}: ${e.message}", e)
            handleSendOutcome(request, SmsSendOutcome.Failure(-1, e.message ?: "Unknown SMS exception"))
        } finally {
            if (wakeLock.isHeld) wakeLock.release()
        }
    }

    private suspend fun dispatchOnce(trackingId: String, formattedPhone: String, message: String): SmsSendOutcome {
        return try {
            val smsManager = resolveActiveSmsManager()
            val deferredOutcome = smsDeliveryTracker.registerPendingRequest(trackingId)
            val parts = smsManager.divideMessage(message)
            val totalParts = parts.size

            if (totalParts <= 1) {
                val sentIntent = smsDeliveryTracker.createSentPendingIntent(trackingId, 0, 1)
                smsManager.sendTextMessage(formattedPhone, null, message, sentIntent, null)
            } else {
                val sentIntents = ArrayList<android.app.PendingIntent>(totalParts)
                for (i in 0 until totalParts) {
                    sentIntents.add(smsDeliveryTracker.createSentPendingIntent(trackingId, i, totalParts))
                }
                smsManager.sendMultipartTextMessage(formattedPhone, null, parts, sentIntents, null)
            }

            withTimeoutOrNull(SMS_DELIVERY_TIMEOUT_MS) {
                deferredOutcome.await()
            } ?: SmsSendOutcome.Timeout
        } catch (e: Exception) {
            SmsSendOutcome.Failure(-1, e.message ?: "SmsManager exception")
        }
    }

    private suspend fun handleSendOutcome(request: SmsRequest, outcome: SmsSendOutcome) {
        when (outcome) {
            is SmsSendOutcome.Success -> {
                Log.i(TAG, "SMS sent: id=${request.requestId} store=${request.store}")
                preferencesDataStore.incrementSendCount()
                preferencesDataStore.addLogEntry(
                    requestId = request.requestId,
                    phone = request.phone,
                    status = "sent",
                    type = request.type,
                    store = request.store,
                    channel = "sms",
                    preview = request.message
                )
                _sendResults.emit(
                    SmsResult(requestId = request.requestId, phone = request.phone, status = "sent")
                )
            }
            is SmsSendOutcome.Failure, is SmsSendOutcome.Timeout -> {
                val errorMsg = when (outcome) {
                    is SmsSendOutcome.Failure -> outcome.description
                    is SmsSendOutcome.Timeout -> "SMS carrier ACK timeout (${SMS_DELIVERY_TIMEOUT_MS / 1000}s)"
                    else -> "Unknown SMS error"
                }

                Log.w(TAG, "SMS failed id=${request.requestId}: $errorMsg")

                // Send failure alert SMS to owner (7034624263) unless this IS an alert SMS
                maybeSendFailureAlertSms(request, errorMsg)

                val isFallbackEnabled = preferencesDataStore.isWhatsAppFallbackEnabledFlow.first()
                if (isFallbackEnabled && request.type != "alert") {
                    whatsAppFallback.notifyWhatsAppFallback(
                        phone = request.phone,
                        message = request.message,
                        requestId = request.requestId
                    )
                    preferencesDataStore.addLogEntry(
                        requestId = request.requestId,
                        phone = request.phone,
                        status = "fallback_whatsapp",
                        type = request.type,
                        error = errorMsg,
                        store = request.store,
                        channel = "sms",
                        preview = request.message
                    )
                    _sendResults.emit(
                        SmsResult(
                            requestId = request.requestId,
                            phone = request.phone,
                            status = "fallback_whatsapp",
                            error = errorMsg
                        )
                    )
                } else {
                    preferencesDataStore.addLogEntry(
                        requestId = request.requestId,
                        phone = request.phone,
                        status = "failed",
                        type = request.type,
                        error = errorMsg,
                        store = request.store,
                        channel = "sms",
                        preview = request.message
                    )
                    _sendResults.emit(
                        SmsResult(
                            requestId = request.requestId,
                            phone = request.phone,
                            status = "failed",
                            error = errorMsg
                        )
                    )
                }
            }
        }
    }

    /**
     * Dispatches a concise failure alert SMS to 7034624263 with {reason of fail}.
     * Includes loop-guard and cooldown so SIM errors never flood the device.
     */
    private suspend fun maybeSendFailureAlertSms(failedRequest: SmsRequest, reason: String) {
        if (failedRequest.type == "alert") return
        val alertPhone = preferencesDataStore.alertPhoneFlow.first().trim()
        if (alertPhone.length < 10) return

        val targetDigits = failedRequest.phone.replace(Regex("[^0-9]"), "")
        val alertDigits = alertPhone.replace(Regex("[^0-9]"), "")
        if (targetDigits.endsWith(alertDigits.takeLast(10))) return

        val now = System.currentTimeMillis()
        if (now - lastAlertSentAt.get() < ALERT_COOLDOWN_MS) return
        lastAlertSentAt.set(now)

        val storeLabel = if (failedRequest.store == "houseofdrapes") "HouseOfDrapes" else "NewOldFinds"
        val alertText = "THEPOS ALERT [$storeLabel SMS FAIL] To:${failedRequest.phone} {${reason.take(100)}}"
        try {
            val formattedAlert = formatIndianPhone(alertPhone)
            resolveActiveSmsManager().sendTextMessage(formattedAlert, null, alertText, null, null)
            Log.i(TAG, "Dispatched failure alert SMS to $formattedAlert")
        } catch (e: Exception) {
            Log.w(TAG, "Could not send failure alert SMS to $alertPhone: ${e.message}")
        }
    }
}
