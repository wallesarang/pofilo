package `in`.araang.sms.sms

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.telephony.SmsManager
import android.util.Log
import androidx.core.content.ContextCompat
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.CompletableDeferred
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import javax.inject.Inject
import javax.inject.Singleton

sealed class SmsSendOutcome {
    object Success : SmsSendOutcome()
    data class Failure(val errorCode: Int, val description: String) : SmsSendOutcome()
    object Timeout : SmsSendOutcome()
}

@Singleton
class SmsDeliveryTracker @Inject constructor(
    @ApplicationContext private val context: Context
) {
    companion object {
        private const val TAG = "SmsDeliveryTracker"
        const val ACTION_SMS_SENT = "in.araang.sms.SMS_SENT"
        const val ACTION_SMS_DELIVERED = "in.araang.sms.SMS_DELIVERED"
        const val EXTRA_REQUEST_ID = "extra_request_id"
        const val EXTRA_PART_INDEX = "extra_part_index"
        const val EXTRA_TOTAL_PARTS = "extra_total_parts"
    }

    private val requestCodeGenerator = AtomicInteger(1000)

    // Map of requestId -> CompletableDeferred<SmsSendOutcome>
    private val pendingSentRequests = ConcurrentHashMap<String, CompletableDeferred<SmsSendOutcome>>()

    // Map of requestId -> set of acknowledged part indices
    private val partAckMap = ConcurrentHashMap<String, MutableSet<Int>>()

    private var isReceiverRegistered = false

    private val smsStatusReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            val requestId = intent.getStringExtra(EXTRA_REQUEST_ID) ?: return
            val action = intent.action ?: return
            val resultCode = resultCode

            Log.d(TAG, "onReceive action=$action, requestId=$requestId, resultCode=$resultCode")

            if (action == ACTION_SMS_SENT) {
                handleSentBroadcast(requestId, resultCode, intent)
            } else if (action == ACTION_SMS_DELIVERED) {
                handleDeliveredBroadcast(requestId, resultCode)
            }
        }
    }

    fun startTracking() {
        if (!isReceiverRegistered) {
            val filter = IntentFilter().apply {
                addAction(ACTION_SMS_SENT)
                addAction(ACTION_SMS_DELIVERED)
            }

            ContextCompat.registerReceiver(
                context,
                smsStatusReceiver,
                filter,
                ContextCompat.RECEIVER_EXPORTED
            )
            isReceiverRegistered = true
            Log.i(TAG, "SmsDeliveryTracker receiver registered successfully")
        }
    }

    fun stopTracking() {
        if (isReceiverRegistered) {
            try {
                context.unregisterReceiver(smsStatusReceiver)
            } catch (e: Exception) {
                Log.w(TAG, "Error unregistering receiver: ${e.message}")
            }
            isReceiverRegistered = false
            pendingSentRequests.clear()
            partAckMap.clear()
            Log.i(TAG, "SmsDeliveryTracker stopped")
        }
    }

    fun registerPendingRequest(requestId: String): CompletableDeferred<SmsSendOutcome> {
        val deferred = CompletableDeferred<SmsSendOutcome>()
        pendingSentRequests[requestId] = deferred
        partAckMap[requestId] = ConcurrentHashMap.newKeySet()
        return deferred
    }

    fun createSentPendingIntent(requestId: String, partIndex: Int = 0, totalParts: Int = 1): PendingIntent {
        val intent = Intent(ACTION_SMS_SENT).apply {
            setPackage(context.packageName)
            putExtra(EXTRA_REQUEST_ID, requestId)
            putExtra(EXTRA_PART_INDEX, partIndex)
            putExtra(EXTRA_TOTAL_PARTS, totalParts)
        }

        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        return PendingIntent.getBroadcast(
            context,
            requestCodeGenerator.incrementAndGet(),
            intent,
            flags
        )
    }

    fun createDeliveryPendingIntent(requestId: String, partIndex: Int = 0, totalParts: Int = 1): PendingIntent {
        val intent = Intent(ACTION_SMS_DELIVERED).apply {
            setPackage(context.packageName)
            putExtra(EXTRA_REQUEST_ID, requestId)
            putExtra(EXTRA_PART_INDEX, partIndex)
            putExtra(EXTRA_TOTAL_PARTS, totalParts)
        }

        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        return PendingIntent.getBroadcast(
            context,
            requestCodeGenerator.incrementAndGet(),
            intent,
            flags
        )
    }

    private fun handleSentBroadcast(requestId: String, resultCode: Int, intent: Intent) {
        val deferred = pendingSentRequests[requestId] ?: return
        val partIndex = intent.getIntExtra(EXTRA_PART_INDEX, 0)
        val totalParts = intent.getIntExtra(EXTRA_TOTAL_PARTS, 1)
        val errorCode = intent.getIntExtra("errorCode", -1)

        Log.d(TAG, "handleSentBroadcast requestId=$requestId, resultCode=$resultCode, errorCode=$errorCode, part=$partIndex/$totalParts")

        if (resultCode == Activity.RESULT_OK) {
            val partsSet = partAckMap[requestId] ?: mutableSetOf()
            partsSet.add(partIndex)

            // When all parts of a multipart message or single SMS succeed
            if (partsSet.size >= totalParts) {
                Log.i(TAG, "SMS successfully sent for requestId=$requestId (all $totalParts parts acked)")
                deferred.complete(SmsSendOutcome.Success)
                cleanup(requestId)
            }
        } else {
            val description = getSmsErrorMessage(resultCode, errorCode)
            Log.e(TAG, "SMS send failed for requestId=$requestId: code=$resultCode, errorCode=$errorCode, description=$description")
            deferred.complete(SmsSendOutcome.Failure(resultCode, description))
            cleanup(requestId)
        }
    }

    private fun handleDeliveredBroadcast(requestId: String, resultCode: Int) {
        Log.i(TAG, "SMS delivered acknowledgement received for requestId=$requestId, resultCode=$resultCode")
    }

    private fun cleanup(requestId: String) {
        pendingSentRequests.remove(requestId)
        partAckMap.remove(requestId)
    }

    private fun getSmsErrorMessage(resultCode: Int, errorCode: Int = -1): String {
        val extra = if (errorCode != -1) " (networkCode: $errorCode)" else ""
        return when (resultCode) {
            SmsManager.RESULT_ERROR_GENERIC_FAILURE -> "Generic carrier or radio failure$extra"
            SmsManager.RESULT_ERROR_RADIO_OFF -> "Radio transmitter is off (Airplane mode)"
            SmsManager.RESULT_ERROR_NULL_PDU -> "Null PDU or message body invalid"
            SmsManager.RESULT_ERROR_NO_SERVICE -> "No cellular network coverage"
            SmsManager.RESULT_ERROR_LIMIT_EXCEEDED -> "SMS sending queue limit exceeded"
            16 -> "Carrier Barred / Balance Expired (RESULT_MODEM_ERROR code 16$extra)"
            else -> "SMS Error (code: $resultCode$extra)"
        }
    }
}
