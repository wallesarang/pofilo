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
        this.connectedSocket = null;
        this.pendingRequests = new Map(); // requestId -> { resolve, reject, timer }
        this.pingInterval = null;
    }

    init(server) {
        this.wss = new WebSocketServer({ noServer: true });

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
            }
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
                    return;
                }
                this.connectedSocket.isAlive = false;
                this.connectedSocket.ping();
            }
        }, 30000);
    }

    async handleMessage(messageText) {
        try {
            const result = JSON.parse(messageText);

            // Handle incoming UPI Payment notification from Android NotificationListener
            if (result.type === 'payment_received' || result.event === 'payment_received') {
                const paymentData = result.data || result;
                console.log(`[WS PAYMENT NOTIFICATION RECEIVED]:`, paymentData);

                // Forward to Whape payment verification engine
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
                    console.error('[WS PAYMENT FORWARD ERROR]:', err.message);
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
     * Push a real-time WhatsApp/SMS log event to the connected Android THEPOS Gateway app
     * Zero HTTP polling needed on the phone!
     */
    pushMessageLog({ store = 'newoldfinds', channel = 'whatsapp', phone = '', status = 'sent', type = 'notification', preview = '', error = null }) {
        if (!this.connectedSocket || this.connectedSocket.readyState !== 1) return false;
        try {
            const payload = {
                event: 'message_log',
                requestId: `log_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
                store,
                channel,
                phone: String(phone || ''),
                status,
                type,
                preview: String(preview || '').slice(0, 90),
                error: error ? String(error).slice(0, 140) : null,
                timestamp: Date.now()
            };
            this.connectedSocket.send(JSON.stringify(payload));
            return true;
        } catch (err) {
            console.warn('[WS] Failed to push message_log:', err.message);
            return false;
        }
    }

    /**
     * Dispatch a failure alert SMS to the owner's alert phone (7034624263) via the connected Android phone
     */
    sendFailureAlert({ store = 'newoldfinds', channel = 'whatsapp', phone = '', reason = 'Unknown error' }) {
        const alertPhone = (process.env.ALERT_SMS_PHONE || '7034624263').trim();
        if (!alertPhone || !this.isGatewayConnected()) return;
        const cleanTarget = String(phone || '').replace(/\D/g, '');
        const cleanAlert = alertPhone.replace(/\D/g, '');
        if (cleanTarget && cleanAlert && cleanTarget.endsWith(cleanAlert.slice(-10))) return; // Prevent alert loop

        const storeLabel = store === 'houseofdrapes' ? 'HouseOfDrapes' : 'NewOldFinds';
        const shortReason = String(reason || 'Unknown error').replace(/\s+/g, ' ').slice(0, 110);
        const alertMsg = `THEPOS ALERT [${storeLabel} ${channel.toUpperCase()} FAIL] To:${phone || 'N/A'} {${shortReason}}`;
        this.dispatchSmsRequest({
            phone: alertPhone,
            message: alertMsg,
            type: 'alert',
            store
        }).catch((e) => console.warn('[WS ALERT] Could not send failure alert SMS:', e.message));
    }

    /**
     * Dispatch an SMS request to the connected Android device
     * @param {Object} params - { phone, message, type, store }
     * @returns {Promise<Object>} SmsResult { requestId, phone, status, error }
     */
    dispatchSmsRequest({ phone, message, type = 'otp', store = 'newoldfinds' }) {
        return new Promise((resolve, reject) => {
            if (!this.connectedSocket || this.connectedSocket.readyState !== 1) {
                return reject(new Error('Android SMS Gateway device is currently OFFLINE'));
            }

            const requestId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            const smsRequest = {
                requestId,
                phone,
                message,
                type,
                store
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
    }
}

const gatewayWebSocketManager = new GatewayWebSocketManager();
module.exports = gatewayWebSocketManager;
