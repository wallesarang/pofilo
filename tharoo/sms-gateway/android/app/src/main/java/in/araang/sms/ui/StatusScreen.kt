package `in`.araang.sms.ui

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.provider.Settings
import android.util.Base64
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import `in`.araang.sms.data.model.SmsLogEntry
import `in`.araang.sms.websocket.GatewayState
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StatusScreen(
    viewModel: StatusViewModel,
    onStartService: () -> Unit,
    onStopService: () -> Unit
) {
    val context = LocalContext.current
    val gatewayState by viewModel.gatewayState.collectAsState()
    val serverUrl by viewModel.serverUrl.collectAsState()
    val apiKey by viewModel.apiKey.collectAsState()
    val drpApiKey by viewModel.drpApiKey.collectAsState()
    val alertPhone by viewModel.alertPhone.collectAsState()
    val isGatewayEnabled by viewModel.isGatewayEnabled.collectAsState()
    val isWhatsAppFallbackEnabled by viewModel.isWhatsAppFallbackEnabled.collectAsState()

    val isNofWaConnected by viewModel.isWhatsAppConnected.collectAsState()
    val nofWaPhone by viewModel.whatsAppPhone.collectAsState()
    val nofQrDataUrl by viewModel.qrDataUrl.collectAsState()

    val isDrpWaConnected by viewModel.isDrpWhatsAppConnected.collectAsState()
    val drpWaPhone by viewModel.drpWhatsAppPhone.collectAsState()
    val drpQrDataUrl by viewModel.drpQrDataUrl.collectAsState()

    val smsCountToday by viewModel.sendCountToday.collectAsState()
    val waCountToday by viewModel.waCountToday.collectAsState()
    val recentLogs by viewModel.recentLogs.collectAsState()

    var selectedFilter by remember { mutableStateOf("ALL") }
    var showConfigDialog by remember { mutableStateOf(false) }
    var showPairingDialog by remember { mutableStateOf(false) }
    var qrDialogStore by remember { mutableStateOf<String?>(null) }
    var disconnectStore by remember { mutableStateOf<String?>(null) }

    // Low-RAM: Poll WhatsApp status ONLY while this screen is visible (every 15s)
    LaunchedEffect(Unit) {
        while (isActive) {
            viewModel.refreshAllWhatsAppStatus()
            delay(15000L)
        }
    }

    val filteredLogs = remember(recentLogs, selectedFilter) {
        when (selectedFilter) {
            "SMS" -> recentLogs.filter { it.channel == "sms" }
            "WHATSAPP" -> recentLogs.filter { it.channel == "whatsapp" }
            "NOF" -> recentLogs.filter { it.store != "houseofdrapes" }
            "HOD" -> recentLogs.filter { it.store == "houseofdrapes" }
            else -> recentLogs
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "THEPOS Gateway",
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 19.sp
                        )
                        Text(
                            text = "24/7 Silent SMS + WhatsApp Hub",
                            fontSize = 11.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    IconButton(onClick = { viewModel.refreshAllWhatsAppStatus() }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh Status")
                    }
                    IconButton(onClick = { showConfigDialog = true }) {
                        Icon(Icons.Default.Edit, contentDescription = "Gateway Settings")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surface
                )
            )
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(horizontal = 14.dp),
            contentPadding = PaddingValues(top = 8.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // 1. Live Gateway Status & Today Metrics
            item {
                GatewayHeaderCard(
                    gatewayState = gatewayState,
                    serverUrl = serverUrl,
                    alertPhone = alertPhone,
                    isGatewayEnabled = isGatewayEnabled,
                    smsCountToday = smsCountToday,
                    waCountToday = waCountToday,
                    onEditConfig = { showConfigDialog = true }
                )
            }

            // 2. Store 1: NewOldFinds WhatsApp
            item {
                StoreWhatsAppCard(
                    storeTitle = "NewOldFinds WhatsApp",
                    accentColor = Color(0xFF0F766E),
                    isConnected = isNofWaConnected,
                    phone = nofWaPhone,
                    showPairingButton = true,
                    onPairingClick = { showPairingDialog = true },
                    onQrClick = {
                        qrDialogStore = "newoldfinds"
                        viewModel.checkWhatsAppStatus()
                    },
                    onDisconnect = { disconnectStore = "newoldfinds" }
                )
            }

            // 3. Store 2: HouseOfDrapes WhatsApp
            item {
                StoreWhatsAppCard(
                    storeTitle = "HouseOfDrapes WhatsApp",
                    accentColor = Color(0xFF7C3AED),
                    isConnected = isDrpWaConnected,
                    phone = drpWaPhone,
                    showPairingButton = false,
                    onPairingClick = {},
                    onQrClick = {
                        qrDialogStore = "houseofdrapes"
                        viewModel.checkDrpWhatsAppStatus()
                    },
                    onDisconnect = { disconnectStore = "houseofdrapes" }
                )
            }

            // 4. Compact 24/7 Controls
            item {
                ControlPanelCard(
                    isGatewayEnabled = isGatewayEnabled,
                    isWhatsAppFallbackEnabled = isWhatsAppFallbackEnabled,
                    onToggleGateway = { enabled ->
                        viewModel.toggleGateway(enabled)
                        if (enabled) onStartService() else onStopService()
                    },
                    onToggleWhatsAppFallback = { viewModel.toggleWhatsAppFallback(it) },
                    onOpenNotificationAccess = {
                        try {
                            context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                        } catch (_: Exception) {}
                    }
                )
            }

            // 5. Unified SMS + WhatsApp Log Header + Filters
            item {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Live Messages (SMS + WhatsApp)",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "${filteredLogs.size} shown",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(
                            "ALL" to "All",
                            "SMS" to "SMS",
                            "WHATSAPP" to "WhatsApp",
                            "NOF" to "NewOldFinds",
                            "HOD" to "HouseOfDrapes"
                        ).forEach { (key, label) ->
                            FilterChip(
                                selected = selectedFilter == key,
                                onClick = { selectedFilter = key },
                                label = { Text(label, fontSize = 12.sp) }
                            )
                        }
                    }
                }
            }

            // 6. Log Items
            if (filteredLogs.isEmpty()) {
                item { EmptyLogCard() }
            } else {
                items(filteredLogs, key = { "${it.requestId}_${it.timestamp}" }) { log ->
                    LogItemCard(log = log)
                }
            }
        }
    }

    if (showConfigDialog) {
        ConfigurationDialog(
            initialUrl = serverUrl,
            initialKey = apiKey,
            initialDrpKey = drpApiKey,
            initialAlertPhone = alertPhone,
            onDismiss = { showConfigDialog = false },
            onSave = { u, k, dk, ap ->
                viewModel.updateSettings(u, k, dk, ap)
                showConfigDialog = false
            }
        )
    }

    if (showPairingDialog) {
        PairingCodeDialog(
            viewModel = viewModel,
            isConnected = isNofWaConnected,
            onDismiss = { showPairingDialog = false }
        )
    }

    qrDialogStore?.let { store ->
        val isDrp = store == "houseofdrapes"
        InAppQrCodeDialog(
            title = if (isDrp) "HouseOfDrapes WhatsApp QR" else "NewOldFinds WhatsApp QR",
            qrDataUrl = if (isDrp) drpQrDataUrl else nofQrDataUrl,
            isConnected = if (isDrp) isDrpWaConnected else isNofWaConnected,
            onRefresh = {
                if (isDrp) viewModel.checkDrpWhatsAppStatus() else viewModel.checkWhatsAppStatus()
            },
            onDismiss = { qrDialogStore = null }
        )
    }

    disconnectStore?.let { store ->
        DisconnectConfirmationDialog(
            storeLabel = if (store == "houseofdrapes") "HouseOfDrapes" else "NewOldFinds",
            onConfirm = { done ->
                viewModel.disconnectWhatsApp(store) { done() }
            },
            onDismiss = { disconnectStore = null }
        )
    }
}

@Composable
private fun GatewayHeaderCard(
    gatewayState: GatewayState,
    serverUrl: String,
    alertPhone: String,
    isGatewayEnabled: Boolean,
    smsCountToday: Int,
    waCountToday: Int,
    onEditConfig: () -> Unit
) {
    val (statusLabel, statusColor) = when {
        !isGatewayEnabled -> "PAUSED" to Color.Gray
        gatewayState is GatewayState.Connected -> "ONLINE 24/7" to Color(0xFF10B981)
        gatewayState is GatewayState.Connecting -> "CONNECTING" to Color(0xFFF59E0B)
        gatewayState is GatewayState.Error -> "RETRYING" to Color(0xFFEF4444)
        else -> "OFFLINE" to Color(0xFF6B7280)
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A))
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(statusColor)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = statusLabel,
                        fontWeight = FontWeight.ExtraBold,
                        color = statusColor,
                        fontSize = 13.sp
                    )
                }
                Text(
                    text = "Alert SMS: $alertPhone",
                    fontSize = 11.sp,
                    color = Color(0xFF94A3B8),
                    fontFamily = FontFamily.Monospace
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                MetricTile(
                    label = "SMS Today (SIM)",
                    value = "$smsCountToday",
                    bg = Color(0xFF1E293B),
                    accent = Color(0xFF38BDF8),
                    modifier = Modifier.weight(1f)
                )
                MetricTile(
                    label = "WhatsApp Today",
                    value = "$waCountToday",
                    bg = Color(0xFF1E293B),
                    accent = Color(0xFF4ADE80),
                    modifier = Modifier.weight(1f)
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onEditConfig() },
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = serverUrl,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp,
                    color = Color(0xFFCBD5E1),
                    modifier = Modifier.weight(1f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Icon(
                    imageVector = Icons.Default.Edit,
                    contentDescription = "Edit",
                    modifier = Modifier.size(14.dp),
                    tint = Color(0xFF38BDF8)
                )
            }

            if (gatewayState is GatewayState.Error) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = gatewayState.message,
                    color = Color(0xFFFCA5A5),
                    fontSize = 11.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun MetricTile(
    label: String,
    value: String,
    bg: Color,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(12.dp),
        color = bg
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(text = label, fontSize = 11.sp, color = Color(0xFF94A3B8))
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = value,
                fontSize = 24.sp,
                fontWeight = FontWeight.ExtraBold,
                color = accent
            )
        }
    }
}

@Composable
private fun StoreWhatsAppCard(
    storeTitle: String,
    accentColor: Color,
    isConnected: Boolean,
    phone: String,
    showPairingButton: Boolean,
    onPairingClick: () -> Unit,
    onQrClick: () -> Unit,
    onDisconnect: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (isConnected) Color(0xFFECFDF5) else MaterialTheme.colorScheme.surfaceVariant
        )
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(if (isConnected) Color(0xFF10B981) else Color(0xFFF59E0B))
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = storeTitle,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = if (isConnected) Color(0xFF064E3B) else MaterialTheme.colorScheme.onSurface
                    )
                }
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (isConnected) Color(0xFFD1FAE5) else Color(0xFFFEF3C7)
                ) {
                    Text(
                        text = if (isConnected) "LINKED" else "OFFLINE",
                        color = if (isConnected) Color(0xFF047857) else Color(0xFF92400E),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            if (isConnected) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (phone.isNotBlank()) phone else "WhatsApp Active",
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp,
                        color = Color(0xFF065F46)
                    )
                    TextButton(onClick = onDisconnect) {
                        Text("Disconnect", fontSize = 12.sp, color = Color(0xFFDC2626), fontWeight = FontWeight.Bold)
                    }
                }
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (showPairingButton) {
                        Button(
                            onClick = onPairingClick,
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = accentColor)
                        ) {
                            Text("8-Digit Code", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    Button(
                        onClick = onQrClick,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF16A34A))
                    ) {
                        Text("Scan QR", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun ControlPanelCard(
    isGatewayEnabled: Boolean,
    isWhatsAppFallbackEnabled: Boolean,
    onToggleGateway: (Boolean) -> Unit,
    onToggleWhatsAppFallback: (Boolean) -> Unit,
    onOpenNotificationAccess: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("WhatsApp Fallback", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    Text(
                        "Notify fallback if SIM SMS fails",
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(
                    checked = isWhatsAppFallbackEnabled,
                    onCheckedChange = onToggleWhatsAppFallback,
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color(0xFF25D366),
                        checkedTrackColor = Color(0xFFDCF8C6)
                    )
                )
            }

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider()
            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = { onToggleGateway(!isGatewayEnabled) },
                    modifier = Modifier.weight(1f).height(44.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isGatewayEnabled) Color(0xFFDC2626) else Color(0xFF16A34A)
                    )
                ) {
                    Icon(
                        imageVector = if (isGatewayEnabled) Icons.Default.Close else Icons.Default.PlayArrow,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (isGatewayEnabled) "Stop 24/7" else "Start 24/7",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }

                OutlinedButton(
                    onClick = onOpenNotificationAccess,
                    modifier = Modifier.height(44.dp),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Icon(Icons.Default.Notifications, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Notif Access", fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
private fun LogItemCard(log: SmsLogEntry) {
    val (statusBg, statusFg) = when (log.status) {
        "sent" -> Color(0xFFD1FAE5) to Color(0xFF065F46)
        "fallback_whatsapp" -> Color(0xFFFEF3C7) to Color(0xFF92400E)
        else -> Color(0xFFFEE2E2) to Color(0xFF991B1B)
    }

    val isWa = log.channel == "whatsapp"
    val isHod = log.store == "houseofdrapes"
    val formattedTime = remember(log.timestamp) {
        SimpleDateFormat("HH:mm:ss • dd MMM", Locale.getDefault()).format(Date(log.timestamp))
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
    ) {
        Column(modifier = Modifier.padding(11.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
                    BadgePill(
                        text = if (isHod) "HOD" else "NOF",
                        bg = if (isHod) Color(0xFFEDE9FE) else Color(0xFFCCFBF1),
                        fg = if (isHod) Color(0xFF5B21B6) else Color(0xFF115E59)
                    )
                    BadgePill(
                        text = if (isWa) "WA" else "SMS",
                        bg = if (isWa) Color(0xFFDCFCE7) else Color(0xFFE0F2FE),
                        fg = if (isWa) Color(0xFF166534) else Color(0xFF075985)
                    )
                    Text(
                        text = log.maskedPhone,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                }
                BadgePill(
                    text = log.status.uppercase().replace("_", " "),
                    bg = statusBg,
                    fg = statusFg
                )
            }

            if (log.preview.isNotBlank()) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = log.preview,
                    fontSize = 11.5.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.height(4.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = log.type.uppercase(),
                    fontSize = 10.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = formattedTime,
                    fontSize = 10.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            if (!log.error.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = "Fail: {${log.error}}",
                    fontSize = 11.sp,
                    color = Color(0xFFDC2626)
                )
            }
        }
    }
}

@Composable
private fun BadgePill(text: String, bg: Color, fg: Color) {
    Surface(shape = RoundedCornerShape(5.dp), color = bg) {
        Text(
            text = text,
            color = fg,
            fontSize = 9.5.sp,
            fontWeight = FontWeight.ExtraBold,
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
        )
    }
}

@Composable
private fun EmptyLogCard() {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.3f))
    ) {
        Box(
            modifier = Modifier.fillMaxWidth().padding(28.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = "No SMS or WhatsApp logs yet.\nNewOldFinds & HouseOfDrapes activity will appear here live.",
                fontSize = 12.5.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
private fun InAppQrCodeDialog(
    title: String,
    qrDataUrl: String?,
    isConnected: Boolean,
    onRefresh: () -> Unit,
    onDismiss: () -> Unit
) {
    LaunchedEffect(isConnected) {
        if (isConnected) onDismiss()
    }

    LaunchedEffect(Unit) {
        while (isActive && !isConnected) {
            onRefresh()
            delay(4000L)
        }
    }

    val bitmap = remember(qrDataUrl) { qrDataUrl?.let { decodeBase64ToBitmap(it) } }
    DisposableEffect(bitmap) {
        onDispose { bitmap?.recycle() }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, fontWeight = FontWeight.Bold, fontSize = 16.sp) },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (bitmap != null && !bitmap.isRecycled) {
                    Surface(
                        modifier = Modifier.size(220.dp).clip(RoundedCornerShape(12.dp)),
                        color = Color.White,
                        shadowElevation = 2.dp
                    ) {
                        Image(
                            bitmap = bitmap.asImageBitmap(),
                            contentDescription = "WhatsApp QR",
                            modifier = Modifier.fillMaxSize().padding(8.dp)
                        )
                    }
                } else {
                    Box(
                        modifier = Modifier.size(220.dp).background(Color(0xFF1E293B), RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            CircularProgressIndicator(modifier = Modifier.size(32.dp), color = Color(0xFF22C55E))
                            Spacer(modifier = Modifier.height(10.dp))
                            Text("Waiting for QR...", fontSize = 12.sp, color = Color(0xFF94A3B8))
                        }
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    "WhatsApp → Menu (⋮) → Linked Devices → Link a Device",
                    fontSize = 11.5.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )
            }
        },
        confirmButton = { Button(onClick = onDismiss) { Text("Close") } }
    )
}

@Composable
private fun PairingCodeDialog(
    viewModel: StatusViewModel,
    isConnected: Boolean,
    onDismiss: () -> Unit
) {
    var phoneNumber by remember { mutableStateOf("") }
    var generatedCode by remember { mutableStateOf<String?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    val isLoading by viewModel.pairingLoading.collectAsState()

    LaunchedEffect(isConnected) {
        if (isConnected) onDismiss()
    }

    LaunchedEffect(generatedCode) {
        if (generatedCode != null) {
            while (isActive && !isConnected) {
                viewModel.checkWhatsAppStatus()
                delay(4000L)
            }
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Link WhatsApp (8-Digit Code)", fontWeight = FontWeight.Bold) },
        text = {
            Column {
                if (generatedCode == null) {
                    OutlinedTextField(
                        value = phoneNumber,
                        onValueChange = { phoneNumber = it },
                        label = { Text("Phone Number") },
                        placeholder = { Text("e.g. 9544686861") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (errorMessage != null) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(errorMessage ?: "", color = MaterialTheme.colorScheme.error, fontSize = 12.sp)
                    }
                } else {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                        color = MaterialTheme.colorScheme.primaryContainer
                    ) {
                        Text(
                            text = generatedCode ?: "",
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            modifier = Modifier.padding(14.dp),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        },
        confirmButton = {
            if (generatedCode == null) {
                Button(
                    onClick = {
                        viewModel.requestPairingCode(phoneNumber) { code, err ->
                            if (code != null) generatedCode = code else errorMessage = err ?: "Failed"
                        }
                    },
                    enabled = !isLoading && phoneNumber.isNotBlank()
                ) { Text(if (isLoading) "Loading..." else "Get Code") }
            } else {
                Button(onClick = onDismiss) { Text("Done") }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Close") } }
    )
}

@Composable
private fun DisconnectConfirmationDialog(
    storeLabel: String,
    onConfirm: (done: () -> Unit) -> Unit,
    onDismiss: () -> Unit
) {
    var busy by remember { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Disconnect $storeLabel?", fontWeight = FontWeight.Bold) },
        text = { Text("Unlink $storeLabel WhatsApp from THEPOS Gateway?") },
        confirmButton = {
            Button(
                onClick = {
                    busy = true
                    onConfirm {
                        busy = false
                        onDismiss()
                    }
                },
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                enabled = !busy
            ) { Text(if (busy) "..." else "Disconnect") }
        },
        dismissButton = { TextButton(onClick = onDismiss, enabled = !busy) { Text("Cancel") } }
    )
}

@Composable
private fun ConfigurationDialog(
    initialUrl: String,
    initialKey: String,
    initialDrpKey: String,
    initialAlertPhone: String,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String) -> Unit
) {
    var url by remember { mutableStateOf(initialUrl) }
    var apiKey by remember { mutableStateOf(initialKey) }
    var drpKey by remember { mutableStateOf(initialDrpKey) }
    var alertPhone by remember { mutableStateOf(initialAlertPhone) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("THEPOS Gateway Settings", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = url,
                    onValueChange = { url = it },
                    label = { Text("WebSocket URL") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = apiKey,
                    onValueChange = { apiKey = it },
                    label = { Text("Gateway API Key (NOF)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = drpKey,
                    onValueChange = { drpKey = it },
                    label = { Text("HouseOfDrapes Key (/drp)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = alertPhone,
                    onValueChange = { alertPhone = it },
                    label = { Text("Failure Alert SMS Phone") },
                    placeholder = { Text("7034624263") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = { Button(onClick = { onSave(url, apiKey, drpKey, alertPhone) }) { Text("Save") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

private fun decodeBase64ToBitmap(dataUrl: String): Bitmap? {
    return try {
        val base64 = if (dataUrl.contains(",")) dataUrl.substringAfter(",") else dataUrl
        val decodedBytes = Base64.decode(base64, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(decodedBytes, 0, decodedBytes.size)
    } catch (_: Exception) {
        null
    }
}
