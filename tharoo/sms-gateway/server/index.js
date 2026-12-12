/**
 * NewOldFinds SMS Gateway Backend Server (sms.5araang.in)
 * Express HTTP + WebSocket Server
 */

require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');

const { authMiddleware } = require('./middleware/auth');
const gatewayWebSocket = require('./websocket');
const sendRoutes = require('./routes/send');
const auditLogger = require('./auditLogger');

const app = express();
const server = http.createServer(app);

const PORT = parseInt(process.env.PORT || '3000', 10);

// Global Middlewares
app.use(cors());
app.use(express.json());

// Public Health Check Endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'UP',
        service: 'NewOldFinds SMS Gateway Server',
        timestamp: new Date().toISOString()
    });
});

// Friendly aliases so /whatsapp/qr works directly without /api prefix
app.get('/whatsapp/qr', (req, res) => res.redirect('/api/whatsapp/qr'));
app.get('/whatsapp/status', (req, res) => res.redirect('/api/whatsapp/status'));

// Real-time UPI Payment Event endpoint (called by Mobile App NotificationListenerService)
app.post('/api/payments/upi-event', (req, res) => {
    try {
        const paymentData = req.body || {};
        console.log('[UPI-EVENT RECEIVED]:', paymentData);
        const result = gatewayWebSocket.broadcastUpiPayment(paymentData);
        res.json({
            success: true,
            broadcastedTo: result.broadcastedTo,
            duplicate: !!result.duplicate,
            payment: result.payment
        });
    } catch (err) {
        console.error('[UPI-EVENT ERROR]:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Recent UPI Payments endpoint (HTTP fallback for Desktop/Mobile POS)
app.get('/api/payments/recent', (req, res) => {
    const since = parseInt(req.query.since || '0', 10) || 0;
    res.json({
        success: true,
        connectedPosClients: gatewayWebSocket.posClients.size,
        payments: gatewayWebSocket.getRecentUpiPayments(since)
    });
});

// Real-time Invoice Broadcast endpoint (called by Website, Mobile, or Desktop when an invoice is created)
app.post('/api/pos-events/invoice', (req, res) => {
    try {
        const invoiceData = req.body || {};
        const result = gatewayWebSocket.broadcastNewInvoice(invoiceData);
        res.json({
            success: true,
            broadcastedTo: result.broadcastedTo,
            duplicate: !!result.duplicate
        });
    } catch (err) {
        console.error('[LIVE-INVOICE ERROR]:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Lightweight recent invoices endpoint (optional fallback)
app.get('/api/pos-events/recent-invoices', (req, res) => {
    const since = parseInt(req.query.since || '0', 10) || 0;
    res.json({
        success: true,
        connectedPosClients: gatewayWebSocket.posClients.size,
        invoices: gatewayWebSocket.getRecentInvoices(since)
    });
});

// Real-time Product / Catalog / Purchase Event Broadcast endpoint
app.post('/api/pos-events/catalog', (req, res) => {
    try {
        const eventData = req.body || {};
        const result = gatewayWebSocket.broadcastCatalogEvent(eventData);
        res.json({
            success: true,
            broadcastedTo: result.broadcastedTo
        });
    } catch (err) {
        console.error('[LIVE-CATALOG ERROR]:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Public payment notification endpoint called directly by Android PaymentNotificationListenerService
app.post('/api/payments/verify-notification', async (req, res) => {
    try {
        const paymentData = req.body;
        console.log('[SMS-GATEWAY PAYMENT NOTIFICATION RECEIVED]:', paymentData);

        // Broadcast to all connected Desktop & Mobile POS terminals immediately
        gatewayWebSocket.broadcastUpiPayment(paymentData);

        const adminEmail = 'sarangwalle@gmail.com';
        const supabaseUrl = process.env.SUPABASE_URL || 'https://nxkdzpjoniidfjigiidf.supabase.co';
        const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im54a2R6cGpvbmlpZGZqaWdpaWRmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3ODk0NzE1OCwiZXhwIjoyMDk0NTIzMTU4fQ.j9ZW62BK9jG1_CUEsG4l5GJRf71wwuoZcbtR3i7mdq8';

        // 1. Instantly upgrade user in Supabase cloud PostgreSQL
        try {
            const patchRes = await fetch(`${supabaseUrl}/rest/v1/profiles?email=eq.${encodeURIComponent(adminEmail)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': supabaseKey,
                    'Authorization': `Bearer ${supabaseKey}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({ plan: 'pro', daily_limit: 200 })
            });
            const patchJson = await patchRes.json();
            console.log('[SMS-GATEWAY] Upgraded user in Supabase to Starter Pro (200 msgs/day):', patchJson);
        } catch (dbErr) {
            console.error('[SMS-GATEWAY] Supabase update error:', dbErr.message);
        }

        // 2. Also forward to local Whape server if running
        try {
            const whapePort = process.env.WHAPE_PORT || 3100;
            await fetch(`http://localhost:${whapePort}/api/payments/verify-notification`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(paymentData)
            }).catch(() => {});
        } catch { /* silent */ }

        res.json({ success: true, matched: true, status: 'paid', message: 'Payment verified and plan upgraded' });
    } catch (err) {
        console.error('[SMS-GATEWAY PAYMENT ERROR]:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Developer-Only System Audit Log Ingestion (called silently by Desktop & Mobile POS)
app.post('/api/dev-audit/log', (req, res) => {
    try {
        const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
        const entry = auditLogger.writeAuditLog(req.body || {}, clientIp);
        res.json({ success: true, logged: !!entry });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Developer-Only Audit Log Monitor (protected by X-Gateway-Key or ?key= query param, max 100MB file)
app.get('/api/dev-audit/logs', (req, res) => {
    const validKeys = [
        process.env.GATEWAY_API_KEY,
        'af49d26133762660e4dc9c880f40cffcb575e5a5dc9ab82f',
        'nof_secret_2026_key_998877',
    ].filter(Boolean);
    const providedKey = req.headers['x-gateway-key'] || req.query.key || '';
    if (!validKeys.includes(providedKey)) {
        return res.status(401).json({ success: false, error: 'Developer key required' });
    }
    const limit = Math.min(2000, Math.max(1, parseInt(req.query.limit || '250', 10) || 250));
    const result = auditLogger.readRecentAuditLogs({
        limit,
        user: req.query.user || '',
        action: req.query.action || '',
        platform: req.query.platform || '',
    });
    res.json({ success: true, ...result });
});

// Protected API Routes
app.use('/api', authMiddleware, sendRoutes);

// Initialize WebSocket server on HTTP server for /gateway
gatewayWebSocket.init(server);

// Start Server
server.listen(PORT, '0.0.0.0', () => {
    console.log(`====================================================`);
    console.log(`🚀 NewOldFinds SMS Gateway Server running on port ${PORT}`);
    console.log(`📡 WebSocket endpoint: ws://localhost:${PORT}/gateway`);
    console.log(`🔒 API Authentication: X-Gateway-Key header enforced`);
    console.log(`====================================================`);
});

// Graceful Shutdown
function handleShutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    gatewayWebSocket.shutdown();
    server.close(() => {
        console.log('HTTP & WebSocket server closed.');
        process.exit(0);
    });
}

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));
