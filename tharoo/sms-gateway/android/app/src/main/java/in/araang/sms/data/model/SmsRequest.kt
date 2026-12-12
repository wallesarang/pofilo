package `in`.araang.sms.data.model

import com.google.gson.annotations.SerializedName

data class SmsRequest(
    @SerializedName("requestId")
    val requestId: String,
    @SerializedName("phone")
    val phone: String,
    @SerializedName("message")
    val message: String,
    @SerializedName("type")
    val type: String = "otp", // "otp" | "notification" | "alert"
    @SerializedName("store")
    val store: String = "newoldfinds" // "newoldfinds" | "houseofdrapes"
)
