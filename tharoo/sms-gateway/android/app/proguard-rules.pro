# Keep data models & PaymentNotificationListenerService DTOs for Gson serialization
-keepclassmembers class in.araang.sms.data.model.** { <fields>; }
-keep class in.araang.sms.data.model.** { *; }
-keep class in.araang.sms.service.PaymentNotificationListenerService$ParsedPayment { *; }
-dontwarn okhttp3.**
-dontwarn okio.**
