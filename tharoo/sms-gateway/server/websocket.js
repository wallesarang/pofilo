/**
 * WebSocket Server Manager for NewOldFinds SMS Gateway
 * Handles persistent gateway device socket on /gateway, ping/pong keepalive,
 * and dispatching requests with request-response matching.
 */

const { WebSocketServer } = require('ws');
const crypto = require('crypto');
const { verifyWebSocketAuth } = require('./middleware/auth');

const SMS_TIMEOUT_MS = parseInt(process.env.SMS_TIMEOUT_MS || '45000', 10);

class GatewayWebSocketManager {
    constructor() {
        this.wss = null;
        this.posWss = null;
        this.connectedSocket = null;
        this.posClients = new Set(); // Desktop & Mobile POS clients listening for UPI payments & live invoices
        this.recentUpiPayments = []; // Rolling buffer of recent UPI payments (last 10 mins)
        this.recentInvoices = []; // Rolling buffer of recent live invoices (last 15 mins)
        this.pendingRequests = new Map(); // requestId -> { resolve, reject, timer }
        this.pingInterval = null;
    }

    init(server) {
        this.wss = new WebSocketServer({ noServer: true });
        this.posWss = new WebSocketServer({ noServer: true });

        server.on('upgrade', (request, socket, head) => {
            const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;

            if (pathname === '/gateway') {
                if (!verifyWebSocketAuth(request)) {
                    console.warn('[WS] Rejected unauthenticated connection attempt');
                    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
                    socket.destroy();
                    return;
                }

                this.wss.handleUpgrade(request, socket, head, (ws) => {
                    this.wss.emit('connection', ws, request);
                });
            } else if (pathname === '/upi-pos') {
                this.posWss.handleUpgrade(request, socket, head, (ws) => {
                    this.posWss.emit('connection', ws, request);
                });
            }
        });

        this.posWss.on('connection', (ws, request) => {
            console.log(`[UPI-POS] POS client connected from ${request.socket.remoteAddress} (total: ${this.posClients.size + 1})`);
            ws.isAlive = true;
            this.posClients.add(ws);

            try {
                ws.send(JSON.stringify({
                    type: 'connected',
                    service: 'NewOldFinds UPI Live Listener',
                    timestamp: Date.now()
                }));
            } catch (_) {}

            ws.on('pong', () => {
                ws.isAlive = true;
            });

            ws.on('message', (data) => {
                try {
                    const msg = JSON.parse(data.toString());
                    if (msg.type === 'ping') {
                        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
                    } else if (msg.type === 'new_invoice' && msg.data) {
                        this.broadcastNewInvoice(msg.data, ws);
                    } else if (msg.type === 'catalog_event' && msg.data) {
                        this.broadcastCatalogEvent(msg.data, ws);
                    }
                } catch (_) {}
            });

            ws.on('close', () => {
                this.posClients.delete(ws);
                console.log(`[UPI-POS] POS client disconnected (remaining: ${this.posClients.size})`);
            });

            ws.on('error', () => {
                this.posClients.delete(ws);
            });
        });

        this.wss.on('connection', (ws, request) => {
            console.log(`[WS] Android Gateway connected from ${request.socket.remoteAddress}`);

            // Replace existing socket if one was active
            if (this.connectedSocket && this.connectedSocket !== ws) {
                try {
                    this.connectedSocket.terminate();
                } catch (e) {}
            }

            this.connectedSocket = ws;
            ws.isAlive = true;

            ws.on('pong', () => {
                ws.isAlive = true;
            });

            ws.on('message', (data) => {
                this.handleMessage(data.toString());
            });

            ws.on('close', (code, reason) => {
                console.log(`[WS] Android Gateway disconnected (code ${code}): ${reason || 'No reason'}`);
                if (this.connectedSocket === ws) {
                    this.connectedSocket = null;
                }
            });

            ws.on('error', (err) => {
                console.error('[WS ERROR] Socket error:', err.message);
            });
        });

        // Ping every 30 seconds to keep connection alive through NAT / routers
        this.pingInterval = setInterval(() => {
            if (this.connectedSocket) {
                if (this.connectedSocket.isAlive === false) {
                    console.warn('[WS] Android Gateway ping timeout; terminating stale connection');
                    this.connectedSocket.terminate();
                    this.connectedSocket = null;
                } else {
                    this.connectedSocket.isAlive = false;
                    this.connectedSocket.ping();
                }
            }

            // Keepalive for Desktop & Mobile POS UPI listeners
            for (const client of this.posClients) {
                if (client.isAlive === false) {
                    this.posClients.delete(client);
                    try { client.terminate(); } catch (_) {}
                } else {
                    client.isAlive = false;
                    try { client.ping(); } catch (_) {}
                }
            }
        }, 30000);
    }

    /**
     * Broadcast an incoming UPI payment notification to all connected Desktop & Mobile POS terminals
     */
    broadcastUpiPayment(paymentData) {
        const amount = parseFloat(paymentData?.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            return { broadcastedTo: 0, payment: null };
        }

        const now = Date.now();
        const normalized = {
            id: paymentData.id || `upi_${now}_${crypto.randomBytes(3).toString('hex')}`,
            amount,
            source: (paymentData.source || 'upi').toString(),
            sender: (paymentData.sender || '').toString(),
            reference: paymentData.reference ? paymentData.reference.toString() : null,
            rawText: (paymentData.rawText || '').toString(),
            packageName: (paymentData.packageName || '').toString(),
            timestamp: Number(paymentData.timestamp) || now
        };

        // Prune events older than 10 minutes
        this.recentUpiPayments = this.recentUpiPayments.filter((p) => now - p.timestamp < 10 * 60 * 1000);

        // Deduplicate identical amount + source within 5 seconds
        const isDuplicate = this.recentUpiPayments.some(
            (p) => Math.abs(p.amount - normalized.amount) < 0.01 &&
                p.source === normalized.source &&
                Math.abs(p.timestamp - normalized.timestamp) < 5000
        );
        if (isDuplicate) {
            console.log(`[UPI-POS] Ignored duplicate UPI event ₹${normalized.amount} (${normalized.source})`);
            return { broadcastedTo: 0, payment: normalized, duplicate: true };
        }

        this.recentUpiPayments.unshift(normalized);
        if (this.recentUpiPayments.length > 25) {
            this.recentUpiPayments.length = 25;
        }

        const payload = JSON.stringify({
            type: 'upi_payment_received',
            data: normalized
        });

        let sentCount = 0;
        for (const client of this.posClients) {
            if (client.readyState === 1) {
                try {
                    client.send(payload);
                    sentCount++;
                } catch (_) {}
            }
        }

        console.log(`[UPI-POS] Broadcasted ₹${normalized.amount} (${normalized.source}) to ${sentCount} POS client(s)`);
        return { broadcastedTo: sentCount, payment: normalized };
    }

    getRecentUpiPayments(sinceMs = 0) {
        const now = Date.now();
        this.recentUpiPayments = this.recentUpiPayments.filter((p) => now - p.timestamp < 10 * 60 * 1000);
        if (sinceMs > 0) {
            return this.recentUpiPayments.filter((p) => p.timestamp > sinceMs);
        }
        return this.recentUpiPayments;
    }

    /**
     * Broadcast a newly created invoice to all connected Phone & Desktop POS clients
     * so dashboards update instantaneously without heavy DB reloads.
     */
    broadcastNewInvoice(invoiceData, excludeSocket = null) {
        if (!invoiceData || (!invoiceData.id && !invoiceData.invoice_number && !invoiceData.invoiceNumber)) {
            return { broadcastedTo: 0, invoice: null };
        }

        const now = Date.now();
        const invoiceId = (invoiceData.id || invoiceData.invoice_number || invoiceData.invoiceNumber).toString();

        // Prune invoices older than 15 minutes
        this.recentInvoices = this.recentInvoices.filter((entry) => now - entry._ts < 15 * 60 * 1000);

        // Deduplicate by invoice id
        if (this.recentInvoices.some((entry) => entry._id === invoiceId)) {
            return { broadcastedTo: 0, invoice: invoiceData, duplicate: true };
        }

        this.recentInvoices.unshift({ _id: invoiceId, _ts: now, data: invoiceData });
        if (this.recentInvoices.length > 40) {
            this.recentInvoices.length = 40;
        }

        const payload = JSON.stringify({
            type: 'new_invoice',
            timestamp: now,
            data: invoiceData
        });

        let sentCount = 0;
        for (const client of this.posClients) {
            if (client !== excludeSocket && client.readyState === 1) {
                try {
                    client.send(payload);
                    sentCount++;
                } catch (_) {}
            }
        }

        console.log(`[LIVE-INVOICE] Broadcasted invoice ${invoiceId} to ${sentCount} client(s)`);
        return { broadcastedTo: sentCount, invoice: invoiceData };
    }

    getRecentInvoices(sinceMs = 0) {
        const now = Date.now();
        this.recentInvoices = this.recentInvoices.filter((entry) => now - entry._ts < 15 * 60 * 1000);
        const list = sinceMs > 0
            ? this.recentInvoices.filter((entry) => entry._ts > sinceMs)
            : this.recentInvoices;
        return list.map((entry) => entry.data);
    }

    /**
     * Broadcast a lightweight product / catalog / purchase change to all connected
     * Phone & Desktop terminals so UI updates instantaneously with zero manual refresh.
     */
    broadcastCatalogEvent(eventData, excludeSocket = null) {
        if (!eventData || !eventData.action) {
            return { broadcastedTo: 0 };
        }

        const now = Date.now();
        const payload = JSON.stringify({
            type: 'catalog_event',
            timestamp: now,
            data: eventData
        });

        let sentCount = 0;
        for (const client of this.posClients) {
            if (client !== excludeSocket && client.readyState === 1) {
                try {
                    client.send(payload);
                    sentCount++;
                } catch (_) {}
            }
        }

        console.log(`[LIVE-CATALOG] Broadcasted ${eventData.action} to ${sentCount} client(s)`);
        return { broadcastedTo: sentCount };
    }

    async handleMessage(messageText) {
        try {
            const result = JSON.parse(messageText);

            // Handle incoming UPI Payment notification from Android NotificationListener
            if (result.type === 'payment_received' || result.event === 'payment_received') {
                const paymentData = result.data || result;
                console.log(`====================================================`);
                console.log(`💰 [WS PAYMENT NOTIFICATION RECEIVED ON VPS]:`, paymentData);
                console.log(`====================================================`);

                // Broadcast immediately to all connected Desktop & Mobile POS terminals
                this.broadcastUpiPayment(paymentData);

                // 1. Immediately update Supabase cloud PostgreSQL to upgrade user to Starter Pro (200/day)
                const adminEmail = 'sarangwalle@gmail.com';
                const supabaseUrl = process.env.SUPABASE_URL || 'https://nxkdzpjoniidfjigiidf.supabase.co';
                const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im54a2R6cGpvbmlpZGZqaWdpaWRmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3ODk0NzE1OCwiZXhwIjoyMDk0NTIzMTU4fQ.j9ZW62BK9jG1_CUEsG4l5GJRf71wwuoZcbtR3i7mdq8';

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
                    console.log(`[VPS AUTO-UPGRADE SUCCESS] User ${adminEmail} upgraded to Starter Pro in Supabase:`, patchJson);
                } catch (dbErr) {
                    console.error('[VPS SUPABASE ERROR]:', dbErr.message);
                }

                // 2. Forward to Whape payment verification engine if running locally
                try {
                    const whapePort = process.env.WHAPE_PORT || 3100;
                    const res = await fetch(`http://localhost:${whapePort}/api/payments/verify-notification`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(paymentData)
                    });
                    const resJson = await res.json();
                    console.log(`[WS PAYMENT FORWARDED TO WHAPE]:`, resJson);
                } catch (err) {
                    // silent if local whape port not running on vps
                }
                return;
            }

            console.log(`[WS RECEIVED] Result for requestId=${result.requestId}, status=${result.status}`);

            if (result.requestId && this.pendingRequests.has(result.requestId)) {
                const pending = this.pendingRequests.get(result.requestId);
                clearTimeout(pending.timer);
                this.pendingRequests.delete(result.requestId);
                pending.resolve(result);
            }
        } catch (e) {
            console.error('[WS ERROR] Failed to parse message from Android Gateway:', messageText, e.message);
        }
    }

    /**
     * Dispatch an SMS request to the connected Android device
     * @param {Object} params - { phone, message, type }
     * @returns {Promise<Object>} SmsResult { requestId, phone, status, error }
     */
    dispatchSmsRequest({ phone, message, type = 'otp' }) {
        return new Promise((resolve, reject) => {
            if (!this.connectedSocket || this.connectedSocket.readyState !== 1) {
                return reject(new Error('Android SMS Gateway device is currently OFFLINE'));
            }

            const requestId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            const smsRequest = {
                requestId,
                phone,
                message,
                type
            };

            const timer = setTimeout(() => {
                if (this.pendingRequests.has(requestId)) {
                    this.pendingRequests.delete(requestId);
                    reject(new Error(`Timeout waiting for Android SMS response (${SMS_TIMEOUT_MS / 1000}s)`));
                }
            }, SMS_TIMEOUT_MS);

            this.pendingRequests.set(requestId, { resolve, reject, timer });

            try {
                this.connectedSocket.send(JSON.stringify(smsRequest));
                console.log(`[WS SENT] Dispatched requestId=${requestId} to phone=${phone} (${type})`);
            } catch (err) {
                clearTimeout(timer);
                this.pendingRequests.delete(requestId);
                reject(err);
            }
        });
    }

    isGatewayConnected() {
        return this.connectedSocket !== null && this.connectedSocket.readyState === 1;
    }

    shutdown() {
        if (this.pingInterval) clearInterval(this.pingInterval);
        for (const [requestId, pending] of this.pendingRequests.entries()) {
            clearTimeout(pending.timer);
            pending.reject(new Error('Gateway server shutting down'));
        }
        this.pendingRequests.clear();
        if (this.connectedSocket) {
            this.connectedSocket.terminate();
        }
        for (const client of this.posClients) {
            try { client.terminate(); } catch (_) {}
        }
        this.posClients.clear();
    }
}

const gatewayWebSocketManager = new GatewayWebSocketManager();
module.exports = gatewayWebSocketManager;
