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
    makeCacheableSignalKeyStore,
    Browsers
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');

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

            const logger = pino({ level: 'silent' });
            const { version, isLatest } = await fetchLatestBaileysVersion().catch(() => ({
                version: [2, 3000, 1027934701],
                isLatest: false
            }));
            console.log(`[WHATSAPP] Using WA Web version ${version.join('.')} (latest=${isLatest})`);

            this.sock = makeWASocket({
                version,
                auth: {
                    creds: state.creds,
                    keys: makeCacheableSignalKeyStore(state.keys, logger)
                },
                logger,
                printQRInTerminal: false,
                browser: Browsers.macOS('Desktop'),
                syncFullHistory: false,
                markOnlineOnConnect: false,
                generateHighQualityLinkPreview: false,
                qrTimeout: 45000,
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

                    const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
                    const isBadSession = statusCode === DisconnectReason.badSession || statusCode === 500;

                    // Only wipe session if explicitly logged out or session is fatally corrupted
                    if (isLoggedOut || isBadSession) {
                        console.log('[WHATSAPP] Session logged out or corrupted. Clearing session state...');
                        this.cleanupSession();
                        this.connectedPhone = null;
                        this.currentQrRaw = null;
                        this.currentQrDataUrl = null;
                    }

                    if (this.sock === sockInstance) {
                        this.sock = null;
                    }
                    this.isInitializing = false;

                    const delay = (statusCode === DisconnectReason.restartRequired) ? 500 : 2500;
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
            // If the current socket is closed, ensure active socket without wiping creds
            if (!this.sock || !this.sock.ws || this.sock.ws.readyState !== 1) {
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
