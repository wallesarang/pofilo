package `in`.araang.sms.whatsapp

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.core.app.NotificationCompat
import dagger.hilt.android.qualifiers.ApplicationContext
import `in`.araang.sms.R
import `in`.araang.sms.SmsGatewayApplication
import java.net.URLEncoder
import java.util.concurrent.atomic.AtomicInteger
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class WhatsAppFallback @Inject constructor(
    @ApplicationContext private val context: Context
) {
    companion object {
        private const val TAG = "WhatsAppFallback"
        private val notificationIdGenerator = AtomicInteger(2000)
    }

    /**
     * V1 Implementation: Notification Mode
     * Posts a high-priority heads-up notification with action button.
     * When tapped, opens WhatsApp with the pre-filled message and recipient.
     */
    fun notifyWhatsAppFallback(phone: String, message: String, requestId: String) {
        val cleanPhone = sanitizePhoneNumber(phone)
        val deepLinkUri = buildWhatsAppUri(cleanPhone, message)

        val intent = Intent(Intent.ACTION_VIEW, deepLinkUri).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            // Hint WhatsApp package if installed, but fallback safely
            setPackage("com.whatsapp")
        }

        // Verify if WhatsApp is installed, otherwise open in browser/default handler
        val launchIntent = if (intent.resolveActivity(context.packageManager) != null) {
            intent
        } else {
            Intent(Intent.ACTION_VIEW, deepLinkUri).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
        }

        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationIdGenerator.incrementAndGet(),
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, SmsGatewayApplication.CHANNEL_FALLBACK)
            .setSmallIcon(android.R.drawable.stat_notify_chat)
            .setContentTitle("SMS Failed — Tap to Send via WhatsApp")
            .setContentText("Target: $phone. Tap to open WhatsApp with pre-filled message.")
            .setStyle(
                NotificationCompat.BigTextStyle()
                    .bigText("SMS could not be delivered to $phone.\nTap to send message via WhatsApp:\n\n$message")
            )
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .addAction(
                android.R.drawable.ic_menu_send,
                "Send WhatsApp",
                pendingIntent
            )
            .build()

        val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        notificationManager.notify(notificationIdGenerator.get(), notification)

        Log.i(TAG, "Posted WhatsApp Fallback Notification for requestId=$requestId to phone=$cleanPhone")
    }

    /**
     * Direct launch intent (usable if UI is active or user configures direct popup)
     */
    fun sendDirectly(phone: String, message: String) {
        try {
            val cleanPhone = sanitizePhoneNumber(phone)
            val uri = buildWhatsAppUri(cleanPhone, message)
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
            Log.i(TAG, "Launched direct WhatsApp intent for $cleanPhone")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to launch direct WhatsApp intent: ${e.message}", e)
        }
    }

    private fun buildWhatsAppUri(phone: String, message: String): Uri {
        val encodedMessage = try {
            URLEncoder.encode(message, "UTF-8")
        } catch (e: Exception) {
            Uri.encode(message)
        }
        return Uri.parse("https://wa.me/$phone?text=$encodedMessage")
    }

    private fun sanitizePhoneNumber(phone: String): String {
        // Strip spaces, dashes, parentheses, plus sign
        val digitsOnly = phone.replace(Regex("[^0-9]"), "")
        // If 10-digit Indian number without country code, prepend 91
        return if (digitsOnly.length == 10) {
            "91$digitsOnly"
        } else {
            digitsOnly
        }
    }
}
