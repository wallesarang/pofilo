package `in`.araang.sms.service

import android.app.Notification
import android.content.Intent
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import com.google.gson.Gson
import `in`.araang.sms.websocket.GatewayWebSocketClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit
import java.util.regex.Pattern
import javax.inject.Inject

/**
 * PaymentNotificationListenerService
 * Intercepts incoming UPI payment notifications from Paytm, Google Pay, PhonePe, Cred, and Bank apps.
 * Automatically parses amounts (e.g. ₹100), sender, and UTR/reference, then forwards to the server over WebSocket.
 */
class PaymentNotificationListenerService : NotificationListenerService() {

    companion object {
        private const val TAG = "PaymentNotifListener"

        // Known UPI and Payment App Package Names in India
        private val PAYMENT_PACKAGES = setOf(
            "net.one97.paytm",                                 // Paytm Consumer
            "com.paytm.business",                             // Paytm for Business
            "com.google.android.apps.nbu.paisa.user",          // Google Pay (GPay)
            "com.phonepe.app",                                 // PhonePe
            "com.phonepe.app.business",                        // PhonePe Business
            "in.org.npci.upiapp",                              // BHIM UPI
            "com.dreamplug.androidapp",                        // CRED
            "com.whatsapp",                                    // WhatsApp Pay
            "com.sbi.lotusintouch",                            // Yono SBI
            "com.axis.mobile",                                 // Axis Mobile
            "com.icicibank.mobile",                            // iMobile ICICI
            "com.snapwork.hdfc",                               // HDFC Mobile
            "com.google.android.apps.messaging",               // Google Messages (Bank SMS)
            "com.samsung.android.messaging"                    // Samsung Messages (Bank SMS)
        )

        // Regex patterns to detect amount (e.g. "Received ₹100", "Rs. 100 credited", "Paid Rs 100.00")
        private val AMOUNT_PATTERNS = listOf(
            Pattern.compile("(?:received|credited|added|got|paid|sent)\\s*(?:rs\\.?|inr|₹)\\s*([0-9]+(?:\\.[0-9]{1,2})?)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("(?:rs\\.?|inr|₹)\\s*([0-9]+(?:\\.[0-9]{1,2})?)\\s*(?:received|credited|added|deposited)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("payment of\\s*(?:rs\\.?|inr|₹)\\s*([0-9]+(?:\\.[0-9]{1,2})?)", Pattern.CASE_INSENSITIVE)
        )

        // Regex pattern to extract UTR / Reference ID if present
        private val REF_PATTERN = Pattern.compile("(?:upi ref|ref no|utr|rrn|txn id)[\\s:.]*([0-9]{6,16})", Pattern.CASE_INSENSITIVE)

        // Single shared OkHttpClient to avoid spawning a new thread pool per notification (low RAM)
        private val sharedHttpClient: OkHttpClient by lazy {
            OkHttpClient.Builder()
                .connectTimeout(10, TimeUnit.SECONDS)
                .readTimeout(10, TimeUnit.SECONDS)
                .build()
        }
    }

    private val serviceScope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val gson = Gson()

    override fun onListenerConnected() {
        super.onListenerConnected()
        Log.i(TAG, "✓ PaymentNotificationListener connected and listening for UPI notifications")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return

        val packageName = sbn.packageName ?: return
        if (!isPaymentApp(packageName)) return

        val extras: Bundle = sbn.notification.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: ""
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString() ?: ""

        val combinedContent = "$title $text $bigText".trim()
        if (combinedContent.isBlank()) return

        Log.d(TAG, "Intercepted notification from [$packageName]: $combinedContent")

        // Parse payment details
        val paymentEvent = parsePayment(packageName, combinedContent)
        if (paymentEvent != null) {
            Log.i(TAG, "★ SUCCESSFUL PAYMENT PARSED: ₹${paymentEvent.amount} via ${paymentEvent.source} (Ref: ${paymentEvent.reference ?: "N/A"})")
            dispatchPaymentToServer(paymentEvent)
        }
    }

    private fun isPaymentApp(pkg: String): Boolean {
        if (PAYMENT_PACKAGES.contains(pkg)) return true
        val lower = pkg.lowercase()
        return lower.contains("paytm") || lower.contains("phonepe") || lower.contains("upi") || lower.contains("paisa") || lower.contains("bank")
    }

    private fun parsePayment(pkg: String, content: String): ParsedPayment? {
        var detectedAmount: Double? = null

        for (pattern in AMOUNT_PATTERNS) {
            val matcher = pattern.matcher(content)
            if (matcher.find()) {
                val amountStr = matcher.group(1)
                detectedAmount = amountStr?.toDoubleOrNull()
                if (detectedAmount != null) break
            }
        }

        if (detectedAmount == null) return null

        // Extract reference/UTR if present
        var reference: String? = null
        val refMatcher = REF_PATTERN.matcher(content)
        if (refMatcher.find()) {
            reference = refMatcher.group(1)
        }

        // Determine human-readable source
        val source = when {
            pkg.contains("paytm") -> "paytm"
            pkg.contains("paisa") || pkg.contains("google") -> "gpay"
            pkg.contains("phonepe") -> "phonepe"
            pkg.contains("npci") || pkg.contains("bhim") -> "bhim"
            pkg.contains("dreamplug") || pkg.contains("cred") -> "cred"
            pkg.contains("messaging") -> "bank_sms"
            else -> pkg
        }

        return ParsedPayment(
            amount = detectedAmount,
            source = source,
            reference = reference,
            rawText = content,
            packageName = pkg,
            timestamp = System.currentTimeMillis()
        )
    }

    private fun dispatchPaymentToServer(payment: ParsedPayment) {
        serviceScope.launch {
            try {
                val jsonBody = gson.toJson(payment)
                Log.i(TAG, "Dispatching payment JSON directly to server: $jsonBody")

                // 1. Send immediately over active WebSocket (fastest path to VPS)
                try {
                    val wsSent = GatewayWebSocketClient.instance?.sendPaymentNotification(jsonBody) ?: false
                    Log.i(TAG, "WebSocket payment dispatch result: $wsSent")
                } catch (wsErr: Exception) {
                    Log.w(TAG, "WebSocket dispatch failed: ${wsErr.message}")
                }

                // 2. HTTP POST as redundant backup
                val mediaType = "application/json; charset=utf-8".toMediaType()
                val requestBody = jsonBody.toRequestBody(mediaType)

                // Dispatch to VPS server and local fallbacks
                val endpoints = listOf(
                    "https://sms.5araang.in/api/payments/verify-notification",
                    "http://151.242.187.140:3000/api/payments/verify-notification"
                )

                for (url in endpoints) {
                    try {
                        val req = Request.Builder()
                            .url(url)
                            .post(requestBody)
                            .build()
                        sharedHttpClient.newCall(req).execute().use { response ->
                            val resStr = response.body?.string() ?: ""
                            Log.i(TAG, "✓ HTTP POST $url -> Code: ${response.code}, Response: $resStr")
                            if (response.isSuccessful) return@launch
                        }
                    } catch (netErr: Exception) {
                        Log.w(TAG, "Could not reach $url: ${netErr.message}")
                    }
                }

                // Also send broadcast inside app for any active listeners
                val intent = Intent("in.araang.sms.PAYMENT_RECEIVED").apply {
                    putExtra("payment_json", jsonBody)
                    setPackage(packageName)
                }
                sendBroadcast(intent)
            } catch (e: Exception) {
                Log.e(TAG, "Error in dispatchPaymentToServer: ${e.message}", e)
            }
        }
    }

    data class ParsedPayment(
        val amount: Double,
        val source: String,
        val reference: String?,
        val rawText: String,
        val packageName: String,
        val timestamp: Long
    )
}
