/**
 * WhatsApp Multi-Device Direct Integration for NewOldFinds Gateway
 * Uses @whiskeysockets/baileys (Zero Puppeteer, Zero Chromium, Pure WebSocket).
 * Runs 24/7 directly inside Node.js, stores credentials in ./wa_session.
 */

const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    Browsers
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');
const aiAutoReply = require('./aiAutoReply');

const SESSION_DIR = path.join(__dirname, 'wa_session');

class WhatsAppDirectService {
    constructor() {
        this.sock = null;
        this.saveCreds = null;
        this.ready = false;
        this.connectedPhone = null;
        this.currentQrRaw = null;
        this.currentQrDataUrl = null;
        this.isInitializing = false;
    }

    async init() {
        if (this.isInitializing) return;
        this.isInitializing = true;

        if (!fs.existsSync(SESSION_DIR)) {
            fs.mkdirSync(SESSION_DIR, { recursive: true });
        }

        try {
            const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
            this.saveCreds = saveCreds;

            const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: [2, 3000, 1043857760] }));

            this.sock = makeWASocket({
                version,
                auth: state,
                logger: pino({ level: 'silent' }),
                printQRInTerminal: false,
                browser: Browsers.ubuntu('Chrome'),
                syncFullHistory: false,
                qrTimeout: 180000,
                connectTimeoutMs: 60000,
                defaultQueryTimeoutMs: 0,
                keepAliveIntervalMs: 25000
            });

            const sockInstance = this.sock;

            sockInstance.ev.on('creds.update', saveCreds);

            sockInstance.ev.on('connection.update', async (update) => {
                const { connection, lastDisconnect, qr } = update;

                if (qr) {
                    this.currentQrRaw = qr;
                    try {
                        this.currentQrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 7 });
                        console.log('[WHATSAPP] Pairing QR ready');
                    } catch (e) {
                        console.error('[WHATSAPP] Failed to generate QR data URL:', e.message);
                    }
                }

                if (connection === 'close') {
                    this.ready = false;
                    const statusCode = lastDisconnect?.error?.output?.statusCode;
                    console.log(`[WHATSAPP] Connection closed (status: ${statusCode}). Scheduling reconnect...`);

                    const isRegistered = Boolean(this.sock?.authState?.creds?.registered || sockInstance?.authState?.creds?.registered || this.connectedPhone);

                    // If logged out (401), replaced (440), or if unregistered pairing attempt failed/timed out,
                    // wipe the session directory so fresh pairing attempts aren't poisoned by stale credentials.
                    if (
                        statusCode === DisconnectReason.loggedOut || 
                        statusCode === DisconnectReason.connectionReplaced || 
                        statusCode === 401 || 
                        statusCode === 440 || 
                        (!isRegistered && (statusCode === 408 || statusCode === 428))
                    ) {
                        console.log('[WHATSAPP] Clearing unregistered/invalid/replaced session state...');
                        this.cleanupSession();
                        this.connectedPhone = null;
                    }

                    if (this.sock === sockInstance) {
                        this.sock = null;
                    }
                    this.isInitializing = false;

                    const delay = (statusCode === DisconnectReason.restartRequired) ? 1000 : 3000;
                    setTimeout(() => {
                        this.init().catch(err => console.error('[WHATSAPP RECONNECT ERROR]:', err.message));
                    }, delay);
                } else if (connection === 'open') {
                    this.ready = true;
                    this.isInitializing = false;
                    this.currentQrRaw = null;
                    this.currentQrDataUrl = null;
                    const userJid = this.sock?.user?.id || sockInstance?.user?.id || '';
                    if (userJid) {
                        this.connectedPhone = userJid.split(':')[0].replace(/\D/g, '');
                        console.log(`[WHATSAPP] Successfully connected! Phone: +${this.connectedPhone}`);
                    }
                }
            });

            // Incoming WhatsApp messages -> AI Auto-Reply + Rate Limiter + Official Number Forwarding
            sockInstance.ev.on('messages.upsert', async ({ messages, type }) => {
                if (type !== 'notify' || !Array.isArray(messages)) return;
                for (const m of messages) {
                    await aiAutoReply.handleIncomingMessage(sockInstance, m, this.connectedPhone);
                }
            });

        } catch (err) {
            console.error('[WHATSAPP INIT ERROR]:', err.message);
            this.isInitializing = false;
            setTimeout(() => this.init().catch(() => {}), 5000);
        }
    }

    async ensureReadySocket() {
        if (this.sock && this.sock.ws && this.sock.ws.readyState === 1) {
            return this.sock;
        }

        console.log('[WHATSAPP] Ensuring active socket for pairing...');
        this.isInitializing = false;
        await this.init();

        const startTime = Date.now();
        while (Date.now() - startTime < 12000) {
            if (this.sock && this.sock.ws && this.sock.ws.readyState === 1) {
                return this.sock;
            }
            await new Promise(resolve => setTimeout(resolve, 300));
        }

        if (!this.sock) {
            throw new Error('WhatsApp service could not establish connection');
        }
        return this.sock;
    }

    async getStatus() {
        return {
            online: true,
            ready: this.ready,
            phone: this.connectedPhone ? `+${this.connectedPhone}` : null,
            hasQr: Boolean(this.currentQrDataUrl),
            qr: this.currentQrDataUrl || null
        };
    }

    async requestPairingCode(phone) {
        if (this.ready) {
            return { success: false, error: `Already connected as +${this.connectedPhone}` };
        }

        let cleanPhone = String(phone).replace(/\D/g, '');
        if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
        if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;

        try {
            // If the current socket has an uncompleted pairing or is closed, reset it
            const isRegistered = Boolean(this.sock?.authState?.creds?.registered);
            if (!isRegistered && (!this.sock || !this.sock.ws || this.sock.ws.readyState !== 1)) {
                this.cleanupSession();
                this.isInitializing = false;
                await this.init();
            }

            const sock = await this.ensureReadySocket();
            console.log(`[WHATSAPP] Requesting 8-digit pairing code for ${cleanPhone}...`);
            const rawCode = await sock.requestPairingCode(cleanPhone);
            const code = rawCode?.match(/.{1,4}/g)?.join('-') || rawCode;
            console.log(`[WHATSAPP] Pairing code generated successfully: ${code}`);
            return {
                success: true,
                code: code,
                phone: cleanPhone
            };
        } catch (err) {
            console.error('[WHATSAPP PAIRING CODE ERROR]:', err.message);
            this.cleanupSession();
            this.sock = null;
            this.isInitializing = false;
            setTimeout(() => this.init().catch(() => {}), 1500);
            return {
                success: false,
                error: err.message || 'Failed to request pairing code'
            };
        }
    }

    async sendMessage(phone, message) {
        if (!this.ready || !this.sock) {
            throw new Error('WhatsApp service is not connected');
        }

        let cleanPhone = String(phone).replace(/\D/g, '');
        if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
        const jid = `${cleanPhone}@s.whatsapp.net`;

        const result = await this.sock.sendMessage(jid, { text: message });
        return {
            success: true,
            messageId: result?.key?.id || null
        };
    }

    async logout() {
        try {
            if (this.sock) {
                await this.sock.logout().catch(() => {});
            }
        } finally {
            this.cleanupSession();
            this.ready = false;
            this.connectedPhone = null;
            this.isInitializing = false;
            setTimeout(() => this.init(), 1000);
        }
        return { success: true, message: 'Logged out successfully' };
    }

    cleanupSession() {
        try {
            if (fs.existsSync(SESSION_DIR)) {
                fs.rmSync(SESSION_DIR, { recursive: true, force: true });
            }
        } catch (e) {
            console.warn('[WHATSAPP] Cleanup error:', e.message);
        }
    }
}

const whatsAppService = new WhatsAppDirectService();
// Initialize immediately on server startup
whatsAppService.init();

module.exports = whatsAppService;
