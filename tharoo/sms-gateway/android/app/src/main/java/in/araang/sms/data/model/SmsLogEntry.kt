package `in`.araang.sms.data.model

data class SmsLogEntry(
    val requestId: String,
    val phone: String,
    val maskedPhone: String,
    val status: String, // "sent" | "failed" | "fallback_whatsapp"
    val timestamp: Long,
    val type: String,
    val error: String? = null,
    val store: String = "newoldfinds", // "newoldfinds" | "houseofdrapes"
    val channel: String = "sms",       // "sms" | "whatsapp"
    val preview: String = ""
)
