const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const gatewayWebSocket = require('../websocket');
const { generateOtp, verifyOtp } = require('../otp');
const whatsAppBridge = require('../whatsapp');
const adminAuth = require('../adminAuth');

/**
 * POST /api/admin/login
 * Verifies admin password from .env and sets signed HttpOnly cookie
 */
router.post('/admin/login', (req, res) => {
    const password = req.body?.password || '';
    if (!adminAuth.verifyAdminPassword(password)) {
        return res.status(401).send(adminAuth.renderAdminLoginPage('Incorrect password. Please try again.'));
    }
    adminAuth.setAdminSessionCookie(res);
    return res.redirect('/whatsapp/qr');
});

/**
 * POST /api/admin/logout
 */
router.post('/admin/logout', (req, res) => {
    adminAuth.clearAdminSessionCookie(res);
    return res.redirect('/whatsapp/qr');
});

/**
 * GET /api/whatsapp/status
 * Check if automated WhatsApp Web is connected
 */
router.get('/whatsapp/status', async (req, res) => {
    const status = await whatsAppBridge.getStatus();
    if (!adminAuth.isAdminAuthenticated(req)) {
        return res.json({ online: true, ready: Boolean(status.ready) });
    }
    res.json(status);
});

/**
 * POST /api/whatsapp/pairing-code
 * Request 8-character pairing code for linking WhatsApp via phone number
 */
router.post('/whatsapp/pairing-code', async (req, res) => {
    if (!adminAuth.isAdminAuthenticated(req)) {
        return res.status(401).json({ success: false, error: 'Admin login required' });
    }
    try {
        const { phone } = req.body;
        if (!phone) {
            return res.status(400).json({ success: false, error: 'Phone number is required' });
        }
        const result = await whatsAppBridge.requestPairingCode(phone);
        res.json(result);
    } catch (err) {
        console.error('[ROUTE ERROR] /api/whatsapp/pairing-code:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/whatsapp/logout
 * Disconnect WhatsApp session and reset state
 */
router.post('/whatsapp/logout', async (req, res) => {
    if (!adminAuth.isAdminAuthenticated(req)) {
        return res.status(401).json({ success: false, error: 'Admin login required' });
    }
    try {
        const result = await whatsAppBridge.logout();
        res.json(result);
    } catch (err) {
        console.error('[ROUTE ERROR] /api/whatsapp/logout:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/whatsapp/qr
 * Visual 2-way linking page (QR Code or 8-Digit Pairing Code) — Protected by Admin Login
 */
router.get('/whatsapp/qr', async (req, res) => {
    if (!adminAuth.isAdminAuthenticated(req)) {
        return res.status(200).send(adminAuth.renderAdminLoginPage());
    }
    const status = await whatsAppBridge.getStatus();
    if (status.ready) {
        return res.send(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>WhatsApp Connected — NewOldFinds</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}</style>
</head>
<body>
<div style="text-align:center;background:#1e293b;padding:40px;border-radius:16px;box-shadow:0 10px 25px rgba(0,0,0,0.3);max-width:380px;">
    <div style="font-size:52px;margin-bottom:12px;">✅</div>
    <h2 style="margin:0 0 8px 0;color:#22c55e;">WhatsApp Web Connected!</h2>
    <p style="color:#94a3b8;font-size:14px;margin:0;">The 24/7 automated WhatsApp sender is online and active. OTPs and receipts dispatch in &lt;1 second.</p>
</div>
</body></html>`);
    }

    if (!status.online) {
        return res.send(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>WhatsApp Offline</title>
<style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}</style>
</head><body>
<div style="text-align:center;background:#1e293b;padding:40px;border-radius:16px;">
    <div style="font-size:48px;margin-bottom:12px;">⚠️</div>
    <h2 style="color:#f59e0b;">WhatsApp Service Offline</h2>
    <p style="color:#94a3b8;">whatsapp-sender service is starting on port 3001...</p>
</div></body></html>`);
    }

    const qrImg = status.qr ? `<img src="${status.qr}" alt="WhatsApp QR Code" style="display:block;width:240px;height:240px;" />` : `<div style="padding:40px;color:#64748b;">Generating QR code...</div>`;

    return res.send(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Link WhatsApp 24/7 — NewOldFinds</title>
<style>
* { box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#0f172a; color:#f8fafc; padding:16px; }
.card { background:#1e293b; padding:28px; border-radius:20px; text-align:center; max-width:420px; width:100%; box-shadow:0 12px 35px rgba(0,0,0,0.4); border:1px solid #334155; }
.tabs { display:flex; background:#0f172a; border-radius:12px; padding:4px; margin:18px 0; }
.tab { flex:1; padding:9px; border:none; background:transparent; color:#94a3b8; font-weight:600; font-size:13px; border-radius:8px; cursor:pointer; }
.tab.active { background:#2563eb; color:#fff; }
.tab-content { display:none; }
.tab-content.active { display:block; }
.qr-box { background:#fff; padding:12px; border-radius:12px; margin:16px auto; display:inline-block; }
.code-display { font-size:32px; font-weight:bold; letter-spacing:4px; color:#38bdf8; background:#0f172a; padding:16px; border-radius:12px; margin:16px 0; font-family:monospace; }
.input { width:100%; padding:12px 14px; background:#0f172a; border:1px solid #475569; border-radius:10px; color:#fff; font-size:15px; margin-bottom:12px; text-align:center; }
.btn { width:100%; padding:12px; background:#22c55e; color:#0f172a; font-weight:700; border:none; border-radius:10px; font-size:14px; cursor:pointer; }
.btn:hover { background:#16a34a; }
.steps { text-align:left; font-size:12px; color:#94a3b8; line-height:1.6; margin-top:16px; background:#0f172a; padding:12px 14px; border-radius:10px; }
.steps ol { margin:0; padding-left:18px; }
</style>
</head>
<body>
<div class="card">
    <h2 style="margin:0 0 4px 0;font-size:20px;color:#38bdf8;">Store WhatsApp 24/7 Link</h2>
    <p style="margin:0;font-size:13px;color:#94a3b8;">Choose method to link your WhatsApp:</p>

    <div class="tabs">
        <button class="tab active" onclick="switchTab('qr')">📷 QR Code</button>
        <button class="tab" onclick="switchTab('code')">🔢 8-Digit Pairing Code</button>
    </div>

    <!-- TAB 1: QR Code -->
    <div id="tab-qr" class="tab-content active">
        <div class="qr-box">
            ${qrImg}
        </div>
        <div class="steps">
            <ol>
                <li>Open <b>WhatsApp</b> on your phone</li>
                <li>Tap <b>Menu (⋮)</b> &rarr; <b>Linked Devices</b></li>
                <li>Tap <b>Link a Device</b> and point camera here</li>
            </ol>
        </div>
    </div>

    <!-- TAB 2: Pairing Code -->
    <div id="tab-code" class="tab-content">
        <p style="font-size:13px;color:#cbd5e1;margin:12px 0;">Enter your WhatsApp phone number to receive an 8-character pairing code:</p>
        <input id="phoneInput" class="input" placeholder="e.g. 9544686861" type="tel" />
        <button class="btn" onclick="requestPairingCode()">Generate 8-Digit Code</button>
        <div id="codeResult" style="display:none;margin-top:16px;">
            <p style="font-size:12px;color:#94a3b8;margin:0;">Enter this code on your phone notification:</p>
            <div id="codeBox" class="code-display">--------</div>
        </div>
        <div class="steps" style="margin-top:16px;">
            <ol>
                <li>Tap notification on phone: <b>"Enter code to link device"</b></li>
                <li>Type the 8 characters shown above</li>
                <li>Device connects automatically 24/7!</li>
            </ol>
        </div>
    </div>
</div>

<script>
function switchTab(t) {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    if (t === 'qr') {
        document.querySelectorAll('.tab')[0].classList.add('active');
        document.getElementById('tab-qr').classList.add('active');
    } else {
        document.querySelectorAll('.tab')[1].classList.add('active');
        document.getElementById('tab-code').classList.add('active');
    }
}

async function requestPairingCode() {
    const phone = document.getElementById('phoneInput').value.trim();
    if (!phone) return alert('Please enter phone number');
    const btn = event.target;
    btn.disabled = true;
    btn.innerText = 'Requesting code...';
    try {
        const res = await fetch('/api/whatsapp/pairing-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone })
        });
        const data = await res.json();
        if (data.code) {
            document.getElementById('codeBox').innerText = data.code;
            document.getElementById('codeResult').style.display = 'block';
        } else {
            alert(data.error || 'Failed to get pairing code');
        }
    } catch(e) {
        alert('Error: ' + e.message);
    } finally {
        btn.disabled = false;
        btn.innerText = 'Generate 8-Digit Code';
    }
}

// Auto-check connection status every 4s
setInterval(async () => {
    try {
        const res = await fetch('/api/whatsapp/status');
        const data = await res.json();
        if (data.ready) {
            window.location.reload();
        }
    } catch(e) {}
}, 4000);
</script>
</body></html>`);
});

/**
 * POST /api/send-otp
 * Body: { phone: string, purpose?: string, channel?: 'auto' | 'whatsapp' | 'sms' }
 */
router.post('/send-otp', async (req, res) => {
    try {
        const { phone, purpose, channel, store = 'newoldfinds' } = req.body;

        if (!phone || typeof phone !== 'string' || phone.trim().length < 8) {
            return res.status(400).json({
                success: false,
                error: 'Invalid or missing phone number'
            });
        }

        const cleanPhone = phone.trim();

        // 1. Generate 6-digit OTP & store with 5-minute TTL
        const otpCode = await generateOtp(cleanPhone);

        // 2. Build message body (Carrier-friendly phrasing without triggering TRAI DLT blocks on 'OTP')
        const purposeText = purpose ? ` for ${purpose}` : '';
        const brandLabel = store === 'houseofdrapes' ? 'HouseOfDrapes' : 'THEPOS';
        const message = `${brandLabel}: ${otpCode} is your verification code${purposeText}. Valid for 5 mins.`;

        // 3. Check WhatsApp bridge status
        const waStatus = await whatsAppBridge.getStatus();

        // If caller explicitly requested WhatsApp only
        if (channel === 'whatsapp' && waStatus.ready) {
            try {
                const waRes = await whatsAppBridge.sendMessage(cleanPhone, message);
                console.log(`[OTP] Sent direct WhatsApp OTP to ${cleanPhone} in < 1s`);
                gatewayWebSocket.pushMessageLog({ store, channel: 'whatsapp', phone: cleanPhone, status: 'sent', type: 'otp', preview: message });
                return res.status(200).json({
                    success: true,
                    channel: 'whatsapp',
                    message: 'OTP dispatched via WhatsApp',
                    messageId: waRes.messageId || null,
                    attemptsLeft: 3
                });
            } catch (waErr) {
                console.warn('[OTP] Direct WhatsApp failed, trying SIM:', waErr.message);
                gatewayWebSocket.pushMessageLog({ store, channel: 'whatsapp', phone: cleanPhone, status: 'failed', type: 'otp', preview: message, error: waErr.message });
                gatewayWebSocket.sendFailureAlert({ store, channel: 'whatsapp', phone: cleanPhone, reason: waErr.message });
            }
        }

        // PRIORITY 1: Dispatch via Phone SIM SMS (1st Choice for OTP)
        let simError = null;
        if (gatewayWebSocket.isGatewayConnected() && channel !== 'whatsapp') {
            try {
                const result = await gatewayWebSocket.dispatchSmsRequest({
                    phone: cleanPhone,
                    message,
                    type: 'otp',
                    store
                });

                if (result.status === 'sent') {
                    return res.status(200).json({
                        success: true,
                        channel: 'sms',
                        message: 'OTP dispatched via SIM SMS',
                        requestId: result.requestId,
                        attemptsLeft: 3
                    });
                }
                simError = result.error || `SIM status=${result.status}`;
                console.warn(`[OTP] Phone SIM failed (${simError}). Checking WhatsApp fallback...`);
            } catch (smsErr) {
                simError = smsErr.message || 'SIM dispatch timeout/error';
                console.warn(`[OTP] Phone SIM exception (${simError}). Falling back to WhatsApp...`);
            }
        } else if (channel !== 'whatsapp') {
            simError = 'Android SMS Gateway offline';
        }

        // PRIORITY 2: WhatsApp Fallback (if SIM fails or phone disconnected)
        if (waStatus.ready) {
            try {
                const waRes = await whatsAppBridge.sendMessage(cleanPhone, message);
                console.log(`[OTP] Dispatched WhatsApp fallback OTP to ${cleanPhone} in < 1s`);
                gatewayWebSocket.pushMessageLog({ store, channel: 'whatsapp', phone: cleanPhone, status: 'sent', type: 'otp', preview: message });
                return res.status(200).json({
                    success: true,
                    channel: 'whatsapp',
                    fallback: true,
                    message: 'SIM SMS failed; OTP dispatched instantly via WhatsApp fallback (< 1s)',
                    messageId: waRes.messageId || null,
                    attemptsLeft: 3
                });
            } catch (waErr) {
                console.error('[OTP] WhatsApp fallback send error:', waErr.message);
                gatewayWebSocket.pushMessageLog({ store, channel: 'whatsapp', phone: cleanPhone, status: 'failed', type: 'otp', preview: message, error: waErr.message });
                gatewayWebSocket.sendFailureAlert({ store, channel: 'whatsapp', phone: cleanPhone, reason: waErr.message });
            }
        }

        return res.status(503).json({
            success: false,
            error: simError || 'No active gateway available. Please ensure Android phone is connected or link WhatsApp.'
        });
    } catch (err) {
        console.error('[ROUTE ERROR] /api/send-otp:', err.message);
        return res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

/**
 * POST /api/verify-otp
 * Body: { phone: string, otp: string }
 */
router.post('/verify-otp', async (req, res) => {
    try {
        const { phone, otp } = req.body;

        if (!phone || !otp) {
            return res.status(400).json({
                success: false,
                error: 'Missing phone or otp'
            });
        }

        const verification = await verifyOtp(phone, otp);

        if (verification.valid) {
            const cleanPhone = phone.trim();
            const sessionToken = `nof_session_${Date.now()}_${crypto.randomBytes(16).toString('hex')}`;

            return res.status(200).json({
                success: true,
                valid: true,
                message: verification.message,
                sessionToken,
                phone: cleanPhone,
                customerName: 'Valued Customer'
            });
        } else {
            return res.status(400).json({
                success: false,
                valid: false,
                message: verification.message
            });
        }
    } catch (err) {
        console.error('[ROUTE ERROR] /api/verify-otp:', err.message);
        return res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

/**
 * POST /api/send-receipt
 * Body: { phone: string, invoiceNumber: string, customerName?: string, grandTotal?: string | number, invoiceUrl: string }
 */
router.post('/send-receipt', async (req, res) => {
    try {
        const { phone, invoiceNumber, customerName, grandTotal, invoiceUrl, customMessage } = req.body;

        if (!phone || !invoiceNumber) {
            return res.status(400).json({
                success: false,
                error: 'Missing phone or invoiceNumber parameter'
            });
        }

        const cleanPhone = phone.trim();
        const name = customerName ? customerName.trim() : 'Customer';
        const formattedAmount = grandTotal ? ` (₹${Number(grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })})` : '';
        const link = invoiceUrl || `https://bills.5araang.in/?id=${invoiceNumber}`;
        const message = (customMessage && String(customMessage).trim().length > 0)
            ? String(customMessage).trim()
            : `Hi ${name},\nYour receipt for Invoice #${invoiceNumber}${formattedAmount} is ready:\n${link}\n\nThank you for shopping with us!\n\n_Powered by THEPOS_`;

        // Check if WhatsApp Web is connected
        const store = req.body.store || 'newoldfinds';
        const waStatus = await whatsAppBridge.getStatus();
        if (waStatus.ready) {
            try {
                const waRes = await whatsAppBridge.sendMessage(cleanPhone, message);
                console.log(`[RECEIPT] Delivered instant WhatsApp receipt to ${cleanPhone}`);
                gatewayWebSocket.pushMessageLog({ store, channel: 'whatsapp', phone: cleanPhone, status: 'sent', type: 'receipt', preview: message });
                return res.status(200).json({
                    success: true,
                    channel: 'whatsapp',
                    message: 'Receipt delivered instantly via WhatsApp Web',
                    messageId: waRes.messageId || null
                });
            } catch (waErr) {
                console.warn('[RECEIPT] WhatsApp failed, falling back to Android SIM:', waErr.message);
                gatewayWebSocket.pushMessageLog({ store, channel: 'whatsapp', phone: cleanPhone, status: 'failed', type: 'receipt', preview: message, error: waErr.message });
                gatewayWebSocket.sendFailureAlert({ store, channel: 'whatsapp', phone: cleanPhone, reason: waErr.message });
            }
        } else {
            gatewayWebSocket.pushMessageLog({ store, channel: 'whatsapp', phone: cleanPhone, status: 'failed', type: 'receipt', preview: message, error: 'WhatsApp not connected' });
            gatewayWebSocket.sendFailureAlert({ store, channel: 'whatsapp', phone: cleanPhone, reason: 'WhatsApp not connected' });
        }

        const result = await gatewayWebSocket.dispatchSmsRequest({
            phone: cleanPhone,
            message,
            type: 'notification',
            store
        });

        if (result.status === 'sent') {
            return res.status(200).json({
                success: true,
                message: 'Receipt delivered via SIM SMS',
                requestId: result.requestId
            });
        } else if (result.status === 'fallback_whatsapp') {
            return res.status(200).json({
                success: true,
                message: 'SMS delivery failed; WhatsApp notification fallback triggered',
                fallback: true,
                requestId: result.requestId
            });
        } else {
            return res.status(500).json({
                success: false,
                error: 'Failed to send receipt SMS',
                details: result.error,
                requestId: result.requestId
            });
        }
    } catch (err) {
        console.error('[ROUTE ERROR] /api/send-receipt:', err.message);
        return res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

/**
 * POST /api/send-sms
 * Body: { phone: string, message: string }
 */
router.post('/send-sms', async (req, res) => {
    try {
        const { phone, message, store = 'newoldfinds', type = 'notification' } = req.body;

        if (!phone || !message) {
            return res.status(400).json({
                success: false,
                error: 'Missing phone or message parameter'
            });
        }

        const result = await gatewayWebSocket.dispatchSmsRequest({
            phone: phone.trim(),
            message: message.trim(),
            type,
            store
        });

        if (result.status === 'sent') {
            return res.status(200).json({
                success: true,
                message: 'SMS delivered successfully via SIM',
                requestId: result.requestId
            });
        } else if (result.status === 'fallback_whatsapp') {
            return res.status(200).json({
                success: true,
                message: 'SMS delivery failed; WhatsApp notification fallback triggered',
                fallback: true,
                requestId: result.requestId
            });
        } else {
            return res.status(500).json({
                success: false,
                error: 'SMS failed to send',
                details: result.error,
                requestId: result.requestId
            });
        }
    } catch (err) {
        console.error('[ROUTE ERROR] /api/send-sms:', err.message);
        return res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

/**
 * POST /api/internal/log-event
 * Receives WhatsApp/SMS log events from HouseOfDrapes (/drp) on the same VPS
 * and forwards them to the connected Android THEPOS Gateway app + failure alert SMS.
 */
router.post('/internal/log-event', (req, res) => {
    const { store = 'houseofdrapes', channel = 'whatsapp', phone = '', status = 'sent', type = 'notification', preview = '', error = null } = req.body || {};
    gatewayWebSocket.pushMessageLog({ store, channel, phone, status, type, preview, error });
    if (status === 'failed' && error) {
        gatewayWebSocket.sendFailureAlert({ store, channel, phone, reason: error });
    }
    res.json({ ok: true });
});

/**
 * GET /api/status
 * Returns gateway connection health and statistics
 */
router.get('/status', (req, res) => {
    const isConnected = gatewayWebSocket.isGatewayConnected();
    res.json({
        gatewayConnected: isConnected,
        serverTime: new Date().toISOString(),
        pendingCount: gatewayWebSocket.pendingRequests.size
    });
});

module.exports = router;
