package `in`.araang.sms.data.model

import com.google.gson.annotations.SerializedName

data class SmsResult(
    @SerializedName("requestId")
    val requestId: String,
    @SerializedName("phone")
    val phone: String,
    @SerializedName("status")
    val status: String, // "sent" | "failed" | "fallback_whatsapp"
    @SerializedName("error")
    val error: String? = null
)
