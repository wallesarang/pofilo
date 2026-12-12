/**
 * WhatsApp Multi-Device Direct Gateway Engine
 * - adm/          : Unlimited Admin WhatsApp connections (Shared Gateway Pool for Free/Pro users)
 * - wa/<userId>/  : Strictly isolated per-user WhatsApp sessions (BYOD - API key bound exclusively to own device)
 * Powered by @whiskeysockets/baileys with AES-256 encrypted session backup.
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
const { encrypt } = require('./lib/crypto');
const AntiBanQueue = require('./lib/antiBanQueue');

const ADMIN_POOL_DIR = path.join(__dirname, 'adm');
const USER_SESSIONS_DIR = path.join(__dirname, 'wa');

// Legacy directories for one-time non-destructive migration
const LEGACY_SHARED_DIR = path.join(__dirname, 'wa_session');
const LEGACY_POOL_DIR = path.join(__dirname, 'wa_pool');
const LEGACY_SESSIONS_DIR = path.join(__dirname, 'sessions');

if (!fs.existsSync(ADMIN_POOL_DIR)) {
    fs.mkdirSync(ADMIN_POOL_DIR, { recursive: true });
}
if (!fs.existsSync(USER_SESSIONS_DIR)) {
    fs.mkdirSync(USER_SESSIONS_DIR, { recursive: true });
}

/**
 * Strictly sanitize a userId or slotId for safe filesystem directory names.
 * Prevents path traversal and guarantees 1:1 userId -> folder isolation.
 */
function sanitizeId(rawId) {
    if (!rawId) return null;
    const clean = String(rawId).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    if (!clean || clean === '.' || clean === '..') return null;
    return clean;
}

function copyDirIfMissing(srcDir, destDir) {
    try {
        if (!fs.existsSync(srcDir) || fs.existsSync(path.join(destDir, 'creds.json'))) return;
        if (!fs.existsSync(path.join(srcDir, 'creds.json'))) return;
        fs.mkdirSync(destDir, { recursive: true });
        fs.cpSync(srcDir, destDir, { recursive: true, force: false });
        console.log(`[WHATSAPP-GW MIGRATE] Migrated session ${path.basename(srcDir)} -> ${destDir}`);
    } catch (e) {
        console.warn(`[WHATSAPP-GW MIGRATE] Skipped ${srcDir}:`, e.message);
    }
}

class SessionInstance {
    constructor(id, sessionDir, onConnected, onDisconnected) {
        this.id = id;
        this.sessionDir = sessionDir;
        this.sock = null;
        this.saveCreds = null;
        this.ready = false;
        this.connectedPhone = null;
        this.currentQrRaw = null;
        this.currentQrDataUrl = null;
        this.lastQrAt = 0;
        this.isInitializing = false;
        this.isDestroyed = false;
        this.reconnectAttempts = 0;
        this.qrAttempts = 0;
        this.reconnectTimer = null;
        this.totalDispatched = 0;
        this.lastDispatchedAt = 0;
        this.onConnected = onConnected;
        this.onDisconnected = onDisconnected;
        this.queue = new AntiBanQueue();
    }

    hasSavedCreds() {
        return fs.existsSync(path.join(this.sessionDir, 'creds.json'));
    }

    clearReconnectTimer() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
    }

    async init() {
        if (this.isInitializing || this.isDestroyed) return;
        this.clearReconnectTimer();
        this.isInitializing = true;

        if (!fs.existsSync(this.sessionDir)) {
            fs.mkdirSync(this.sessionDir, { recursive: true });
        }

        try {
            const { state, saveCreds } = await useMultiFileAuthState(this.sessionDir);
            this.saveCreds = saveCreds;

            const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: [2, 3000, 1015901307] }));

            const sockInstance = makeWASocket({
                version,
                auth: state,
                logger: pino({ level: 'silent' }),
                printQRInTerminal: false,
                browser: Browsers.ubuntu('Chrome'),
                syncFullHistory: false,
                qrTimeout: 45000,
                connectTimeoutMs: 60000,
                defaultQueryTimeoutMs: 0,
                keepAliveIntervalMs: 25000
            });

            this.sock = sockInstance;

            sockInstance.ev.on('creds.update', async () => {
                if (this.sock !== sockInstance) return;
                await saveCreds();
                // Encrypted backup of creds for at-rest security
                try {
                    const credsPath = path.join(this.sessionDir, 'creds.json');
                    if (fs.existsSync(credsPath)) {
                        const raw = fs.readFileSync(credsPath, 'utf8');
                        const enc = encrypt(raw);
                        fs.writeFileSync(path.join(this.sessionDir, 'creds.enc'), JSON.stringify(enc), 'utf8');
                    }
                } catch (_) {
                    /* silent backup */
                }
            });

            sockInstance.ev.on('connection.update', async (update) => {
                // Critical guard: ignore events from superseded/ghost sockets
                if (this.sock !== sockInstance || this.isDestroyed) return;

                const { connection, lastDisconnect, qr } = update;

                if (qr) {
                    this.qrAttempts += 1;
                    this.currentQrRaw = qr;
                    this.lastQrAt = Date.now();
                    this.isInitializing = false;
                    try {
                        this.currentQrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 7 });
                        const qrBuffer = await QRCode.toBuffer(qr, { margin: 2, scale: 7 });
                        fs.writeFileSync(path.join(this.sessionDir, 'qr.png'), qrBuffer);
                        fs.writeFileSync(path.join(this.sessionDir, 'qr.raw'), qr);
                    } catch (qrErr) {
                        console.error(`[WHATSAPP-GW ${this.id}] QR generation error:`, qrErr.message);
                    }
                }

                if (connection === 'close') {
                    const statusCode = lastDisconnect?.error?.output?.statusCode;
                    this.ready = false;
                    this.currentQrRaw = null;
                    this.currentQrDataUrl = null;
                    this.lastQrAt = 0;
                    this.sock = null;
                    this.isInitializing = false;

                    const isRestartRequired = statusCode === DisconnectReason.restartRequired || statusCode === 515;
                    const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
                    const isConnectionReplaced = statusCode === DisconnectReason.connectionReplaced || statusCode === 440;
                    const isRegistered = Boolean(sockInstance?.authState?.creds?.registered) || this.hasSavedCreds();

                    if (isLoggedOut) {
                        console.log(`[WHATSAPP-GW ${this.id}] Logged out (code=401). Cleaning session...`);
                        this.cleanupSession();
                        this.connectedPhone = null;
                        this.reconnectAttempts = 0;
                        this.qrAttempts = 0;
                        if (this.onDisconnected) this.onDisconnected(this.id);
                        return;
                    }

                    // Stop infinite reconnect storms for unscanned QR sessions
                    if (!isRegistered && !isRestartRequired && this.qrAttempts >= 3) {
                        console.log(`[WHATSAPP-GW ${this.id}] QR expired after ${this.qrAttempts} attempts. Pausing until user requests QR again.`);
                        this.qrAttempts = 0;
                        return;
                    }

                    // Never wipe creds on transient errors (500, 405, 408, 428, 440, 515)
                    let delay = 2000;
                    if (isRestartRequired) {
                        delay = 500;
                    } else if (isConnectionReplaced) {
                        delay = 15000;
                    } else {
                        delay = Math.min(30000, 2000 * Math.pow(2, Math.min(this.reconnectAttempts, 4)));
                    }
                    this.reconnectAttempts += 1;

                    console.log(`[WHATSAPP-GW ${this.id}] Disconnected (code=${statusCode}, registered=${isRegistered}). Reconnecting in ${delay}ms...`);
                    this.reconnectTimer = setTimeout(() => {
                        this.reconnectTimer = null;
                        this.init().catch(() => {});
                    }, delay);
                } else if (connection === 'open') {
                    this.ready = true;
                    this.isInitializing = false;
                    this.reconnectAttempts = 0;
                    this.qrAttempts = 0;
                    this.currentQrRaw = null;
                    this.currentQrDataUrl = null;
                    this.lastQrAt = 0;
                    const userJid = sockInstance?.user?.id || '';
                    if (userJid) {
                        this.connectedPhone = userJid.split(':')[0].replace(/\D/g, '');
                        console.log(`[WHATSAPP-GW ${this.id}] Connected! Number: +${this.connectedPhone}`);
                        if (this.onConnected) this.onConnected(this.id, this.connectedPhone);
                    }
                }
            });
        } catch (err) {
            this.isInitializing = false;
            this.reconnectAttempts += 1;
            const delay = Math.min(30000, 3000 * Math.pow(2, Math.min(this.reconnectAttempts, 3)));
            console.error(`[WHATSAPP-GW ${this.id}] Init error: ${err.message}. Retrying in ${delay}ms...`);
            this.reconnectTimer = setTimeout(() => {
                this.reconnectTimer = null;
                this.init().catch(() => {});
            }, delay);
        }
    }

    async ensureReadySocket(waitForQrHandshake = false) {
        if (this.sock && this.sock.ws && this.sock.ws.readyState === 1) {
            if (!waitForQrHandshake || this.currentQrRaw) {
                return this.sock;
            }
        } else if (!this.isInitializing) {
            await this.init();
        }

        const startTime = Date.now();
        while (Date.now() - startTime < 15000) {
            if (this.sock && this.sock.ws && this.sock.ws.readyState === 1) {
                if (!waitForQrHandshake || this.currentQrRaw) {
                    return this.sock;
                }
            }
            await new Promise(resolve => setTimeout(resolve, 250));
        }

        if (!this.sock) {
            throw new Error(`WhatsApp socket could not be established for ${this.id}`);
        }
        return this.sock;
    }

    async getStatus() {
        if (this.currentQrDataUrl && this.lastQrAt && (Date.now() - this.lastQrAt > 55000)) {
            this.currentQrDataUrl = null;
            this.currentQrRaw = null;
        }
        return {
            ready: this.ready,
            phone: this.connectedPhone ? `+${this.connectedPhone}` : null,
            hasQr: Boolean(this.currentQrDataUrl),
            qr: this.currentQrDataUrl || null,
            timestamp: new Date().toISOString()
        };
    }

    async requestPairingCode(phone) {
        if (this.ready) {
            return { success: false, error: `WhatsApp is already connected as +${this.connectedPhone}` };
        }

        let cleanPhone = String(phone).replace(/\D/g, '');
        if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
        if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;

        try {
            this.clearReconnectTimer();
            try {
                if (this.sock) {
                    this.sock.ev.removeAllListeners();
                    this.sock.end(new Error('Reset for pairing code'));
                }
            } catch (_) {}
            this.sock = null;
            this.currentQrRaw = null;
            this.currentQrDataUrl = null;
            this.qrAttempts = 0;
            this.cleanupSession();
            this.isInitializing = false;
            await this.init();

            const sock = await this.ensureReadySocket(true);
            await new Promise(r => setTimeout(r, 400));
            const rawCode = await sock.requestPairingCode(cleanPhone);
            const formatted = rawCode?.match(/.{1,4}/g)?.join('-') || rawCode;
            return {
                success: true,
                code: formatted,
                phone: cleanPhone
            };
        } catch (err) {
            this.cleanupSession();
            this.sock = null;
            this.isInitializing = false;
            return {
                success: false,
                error: err.message || 'Failed to generate pairing code'
            };
        }
    }

    async sendMessage(target, message, options = {}) {
        if (!this.ready || !this.sock) {
            throw new Error('Session is not active or ready.');
        }

        let jid = '';
        let isChannel = false;
        let displayRecipient = '';

        const targetStr = String(target || '').trim();

        if (targetStr.endsWith('@newsletter') || options.isChannel) {
            jid = targetStr.includes('@newsletter') ? targetStr : `${targetStr}@newsletter`;
            isChannel = true;
            displayRecipient = jid;
        } else if (targetStr.endsWith('@g.us')) {
            jid = targetStr;
            displayRecipient = jid;
        } else {
            let cleanPhone = targetStr.replace(/\D/g, '');
            if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
            if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
            jid = `${cleanPhone}@s.whatsapp.net`;
            displayRecipient = `+${cleanPhone}`;
        }

        this.lastDispatchedAt = Date.now();
        const dispatchResult = await this.queue.enqueue({
            getSock: () => this.sock,
            jid,
            message,
            isChannel,
            options
        });
        this.totalDispatched = (this.totalDispatched || 0) + 1;
        this.lastDispatchedAt = Date.now();

        return {
            success: true,
            recipient: displayRecipient,
            jid,
            isChannel,
            messageId: dispatchResult.messageId,
            queueRemaining: dispatchResult.queueRemaining,
            senderPhone: this.connectedPhone ? `+${this.connectedPhone}` : null,
            nodeId: this.id,
            timestamp: dispatchResult.timestamp || new Date().toISOString()
        };
    }

    getQueueStats() {
        return this.queue ? this.queue.getStats() : { pending: 0, isProcessing: false };
    }

    async logout(autoReinit = false) {
        this.clearReconnectTimer();
        try {
            if (!autoReinit) this.isDestroyed = true;
            if (this.sock) {
                this.sock.ev.removeAllListeners();
                await this.sock.logout().catch(() => {});
                this.sock.end(new Error('Manual logout'));
            }
        } catch (_) {
        } finally {
            this.sock = null;
            this.cleanupSession();
            this.ready = false;
            this.connectedPhone = null;
            this.currentQrRaw = null;
            this.currentQrDataUrl = null;
            this.lastQrAt = 0;
            this.qrAttempts = 0;
            this.reconnectAttempts = 0;
            this.isInitializing = false;
            if (this.onDisconnected) this.onDisconnected(this.id);
            if (autoReinit && !this.isDestroyed) {
                this.reconnectTimer = setTimeout(() => {
                    this.reconnectTimer = null;
                    this.init().catch(() => {});
                }, 500);
            }
        }
        return { success: true, message: 'Session disconnected cleanly' };
    }

    cleanupSession() {
        try {
            if (fs.existsSync(this.sessionDir)) {
                fs.rmSync(this.sessionDir, { recursive: true, force: true });
            }
        } catch (e) {
            console.warn(`[WHATSAPP-GW ${this.id}] Cleanup warning:`, e.message);
        }
    }
}

class WhatsAppGatewayService {
    constructor() {
        // 1. Unlimited Admin Gateway Pool stored strictly in adm/ (adm/adm_1, adm/adm_2, ...)
        this.adminPool = new Map();
        this.shared = new SessionInstance('adm_1', path.join(ADMIN_POOL_DIR, 'adm_1'));
        this.adminPool.set('adm_1', this.shared);

        // 2. Strictly isolated per-user sessions stored in wa/<userId>/
        this.userSessions = new Map();

        // Callback hook to sync DB
        this.dbSyncCallback = null;
    }

    setDbHook(callback) {
        this.dbSyncCallback = callback;
    }

    _migrateLegacyFolders() {
        // Migrate legacy wa_session -> adm/adm_1
        copyDirIfMissing(LEGACY_SHARED_DIR, path.join(ADMIN_POOL_DIR, 'adm_1'));

        // Migrate legacy wa_pool/* -> adm/*
        if (fs.existsSync(LEGACY_POOL_DIR)) {
            for (const entry of fs.readdirSync(LEGACY_POOL_DIR, { withFileTypes: true })) {
                if (entry.isDirectory()) {
                    const safeSlot = sanitizeId(entry.name);
                    if (safeSlot) {
                        copyDirIfMissing(path.join(LEGACY_POOL_DIR, entry.name), path.join(ADMIN_POOL_DIR, safeSlot));
                    }
                }
            }
        }

        // Migrate legacy sessions/* -> wa/*
        if (fs.existsSync(LEGACY_SESSIONS_DIR)) {
            for (const entry of fs.readdirSync(LEGACY_SESSIONS_DIR, { withFileTypes: true })) {
                if (entry.isDirectory()) {
                    const safeUser = sanitizeId(entry.name);
                    if (safeUser) {
                        copyDirIfMissing(path.join(LEGACY_SESSIONS_DIR, entry.name), path.join(USER_SESSIONS_DIR, safeUser));
                    }
                }
            }
        }
    }

    async init() {
        this._migrateLegacyFolders();

        // 1. Auto-load ALL saved Admin pool sessions in adm/
        try {
            if (this.shared.hasSavedCreds()) {
                this.shared.init().catch(() => {});
            }

            if (fs.existsSync(ADMIN_POOL_DIR)) {
                const entries = fs.readdirSync(ADMIN_POOL_DIR, { withFileTypes: true });
                for (const entry of entries) {
                    if (entry.isDirectory()) {
                        const slotId = sanitizeId(entry.name);
                        if (!slotId || this.adminPool.has(slotId)) continue;
                        const slotDir = path.join(ADMIN_POOL_DIR, slotId);
                        if (fs.existsSync(path.join(slotDir, 'creds.json'))) {
                            const node = new SessionInstance(slotId, slotDir);
                            this.adminPool.set(slotId, node);
                            node.init().catch(() => {});
                        }
                    }
                }
            }
        } catch (e) {
            console.warn('[WHATSAPP-GW ADM POOL] Auto-load warning:', e.message);
        }

        // 2. Auto-load ALL saved per-user WhatsApp sessions in wa/<userId>/ so they stay online across restarts
        try {
            if (fs.existsSync(USER_SESSIONS_DIR)) {
                const entries = fs.readdirSync(USER_SESSIONS_DIR, { withFileTypes: true });
                for (const entry of entries) {
                    if (entry.isDirectory()) {
                        const safeUserId = sanitizeId(entry.name);
                        if (!safeUserId) continue;
                        const userDir = path.join(USER_SESSIONS_DIR, safeUserId);
                        if (fs.existsSync(path.join(userDir, 'creds.json'))) {
                            this.getUserSession(safeUserId, true);
                        }
                    }
                }
            }
        } catch (e) {
            console.warn('[WHATSAPP-GW USER WA] Auto-load warning:', e.message);
        }
    }

    getReadyAdminSessions() {
        const list = [];
        for (const session of this.adminPool.values()) {
            if (session && session.ready && session.sock && !session.isDestroyed) {
                list.push(session);
            }
        }
        return list;
    }

    pickBestAdminSession() {
        const readyNodes = this.getReadyAdminSessions();
        if (readyNodes.length === 0) return null;
        if (readyNodes.length === 1) return readyNodes[0];

        const now = Date.now();
        const minPending = Math.min(...readyNodes.map(n => n.getQueueStats().pending));
        const lowestQueueNodes = readyNodes.filter(n => n.getQueueStats().pending === minPending);

        const idleNodes = lowestQueueNodes.filter(
            n => !n.getQueueStats().isProcessing && (now - (n.lastDispatchedAt || 0) > 8000)
        );

        const pool = idleNodes.length > 0 ? idleNodes : lowestQueueNodes;
        const randomIndex = Math.floor(Math.random() * pool.length);
        return pool[randomIndex];
    }

    getAdminPoolStatus() {
        const nodes = [];
        for (const s of this.adminPool.values()) {
            if (s.isDestroyed) continue;
            const q = s.getQueueStats();
            nodes.push({
                id: s.id,
                ready: Boolean(s.ready),
                phone: s.connectedPhone ? `+${s.connectedPhone}` : null,
                pendingQueue: q.pending || 0,
                isProcessing: Boolean(q.isProcessing),
                totalDispatched: s.totalDispatched || 0,
                lastDispatchedAt: s.lastDispatchedAt || null,
                hasQr: Boolean(s.currentQrDataUrl),
                qr: s.currentQrDataUrl || null
            });
        }
        const readyNodes = nodes.filter(n => n.ready);
        return {
            ready: readyNodes.length > 0,
            connectedPhone: readyNodes[0]?.phone || null,
            connectedPhones: readyNodes.map(n => n.phone),
            totalConnected: readyNodes.length,
            totalNodes: nodes.length,
            nodes
        };
    }

    /**
     * Unlimited Admin WhatsApp slots inside adm/
     */
    getOrCreateAdminSlot(slotId) {
        const safeSlot = sanitizeId(slotId);
        if (safeSlot && safeSlot !== 'new' && this.adminPool.has(safeSlot)) {
            return this.adminPool.get(safeSlot);
        }

        // Reuse an existing unconnected slot before creating a new directory
        for (const s of this.adminPool.values()) {
            if (!s.ready && !s.isDestroyed) {
                return s;
            }
        }

        let idx = this.adminPool.size + 1;
        let newSlotId = `adm_${idx}`;
        while (this.adminPool.has(newSlotId)) {
            idx++;
            newSlotId = `adm_${idx}`;
        }
        const slotDir = path.join(ADMIN_POOL_DIR, newSlotId);
        const newSession = new SessionInstance(newSlotId, slotDir);
        this.adminPool.set(newSlotId, newSession);
        newSession.init().catch(() => {});
        return newSession;
    }

    /**
     * Get or initialize a user's strictly isolated WhatsApp session inside wa/<userId>/
     */
    getUserSession(userId, autoInit = true) {
        const safeId = sanitizeId(userId);
        if (!safeId) return null;

        if (!this.userSessions.has(safeId)) {
            const userDir = path.join(USER_SESSIONS_DIR, safeId);
            const session = new SessionInstance(
                safeId,
                userDir,
                (id, phone) => {
                    if (this.dbSyncCallback) {
                        this.dbSyncCallback(id, { hasOwnDevice: true, phone, mode: 'own' });
                    }
                },
                (id) => {
                    if (this.dbSyncCallback) {
                        this.dbSyncCallback(id, { hasOwnDevice: false, phone: null, mode: 'shared' });
                    }
                }
            );
            this.userSessions.set(safeId, session);
            if (autoInit) {
                session.init().catch(() => {});
            }
        } else if (autoInit) {
            const existing = this.userSessions.get(safeId);
            if (!existing.sock && !existing.isInitializing && !existing.isDestroyed) {
                existing.qrAttempts = 0;
                existing.init().catch(() => {});
            }
        }
        return this.userSessions.get(safeId);
    }

    hasUserSessionOnDisk(userId) {
        const safeId = sanitizeId(userId);
        if (!safeId) return false;
        return fs.existsSync(path.join(USER_SESSIONS_DIR, safeId, 'creds.json'));
    }

    /**
     * Strict status isolation:
     * - When userId is provided: returns ONLY that user's own wa/<userId> status. Never leaks Admin's phone.
     * - When userId is omitted: returns Admin pool status (for /api/admin and /api/v1/status).
     */
    async getStatus(userId = null) {
        if (userId) {
            const safeId = sanitizeId(userId);
            if (!safeId) {
                return { mode: 'shared', isBYOD: false, ready: false, phone: null, hasQr: false, qr: null, timestamp: new Date().toISOString() };
            }

            if (this.userSessions.has(safeId)) {
                const userSession = this.userSessions.get(safeId);
                const userStatus = await userSession.getStatus();
                return {
                    mode: userStatus.ready ? 'own' : (userSession.hasSavedCreds() ? 'own' : 'shared'),
                    isBYOD: userStatus.ready || userSession.hasSavedCreds(),
                    ...userStatus
                };
            }

            if (this.hasUserSessionOnDisk(safeId)) {
                const session = this.getUserSession(safeId, true);
                const userStatus = await session.getStatus();
                return {
                    mode: 'own',
                    isBYOD: true,
                    ...userStatus
                };
            }

            const poolStatus = this.getAdminPoolStatus();
            return {
                mode: 'shared',
                isBYOD: false,
                ready: false,
                phone: null,
                hasQr: false,
                qr: null,
                sharedGatewayReady: poolStatus.ready,
                timestamp: new Date().toISOString()
            };
        }

        const poolStatus = this.getAdminPoolStatus();
        const sharedStatus = await this.shared.getStatus();
        return {
            mode: 'shared',
            isBYOD: false,
            ...sharedStatus,
            ready: poolStatus.ready,
            phone: poolStatus.connectedPhone || sharedStatus.phone,
            connectedPhones: poolStatus.connectedPhones,
            totalConnected: poolStatus.totalConnected,
            nodes: poolStatus.nodes
        };
    }

    async requestUserPairingCode(userId, phone) {
        const session = this.getUserSession(userId, false);
        if (!session) return { success: false, error: 'Invalid user ID' };
        return session.requestPairingCode(phone);
    }

    async getUserQr(userId) {
        const session = this.getUserSession(userId, true);
        if (!session) return { success: false, error: 'Could not initialize user session' };

        if (session.ready) {
            return {
                success: true,
                ready: true,
                phone: session.connectedPhone ? `+${session.connectedPhone}` : null,
                qr: null
            };
        }

        let attempts = 0;
        while (!session.currentQrDataUrl && !session.ready && attempts < 28) {
            await new Promise(r => setTimeout(r, 350));
            attempts++;
        }

        const qrRawPath = path.join(session.sessionDir, 'qr.raw');
        if (!session.currentQrDataUrl && fs.existsSync(qrRawPath)) {
            try {
                const rawQr = fs.readFileSync(qrRawPath, 'utf8').trim();
                if (rawQr) {
                    session.currentQrDataUrl = await QRCode.toDataURL(rawQr, { margin: 2, scale: 7 });
                }
            } catch (_) {}
        }

        const qrPath = path.join(session.sessionDir, 'qr.png');
        const hasFile = fs.existsSync(qrPath);

        return {
            success: true,
            ready: session.ready,
            phone: session.connectedPhone ? `+${session.connectedPhone}` : null,
            qr: session.currentQrDataUrl || null,
            hasQrFile: hasFile,
            storedOnVps: true
        };
    }

    async refreshUserQr(userId) {
        const safeId = sanitizeId(userId);
        if (!safeId) return { success: false, error: 'Valid User ID is required' };

        if (this.userSessions.has(safeId)) {
            const session = this.userSessions.get(safeId);
            session.clearReconnectTimer();
            try {
                if (session.sock) {
                    session.sock.ev.removeAllListeners();
                    session.sock.end(new Error('Session restart requested'));
                }
            } catch (_) {}
            session.sock = null;
            session.ready = false;
            session.connectedPhone = null;
            session.currentQrDataUrl = null;
            session.currentQrRaw = null;
            session.isInitializing = false;
            this.userSessions.delete(safeId);
        }

        const userDir = path.join(USER_SESSIONS_DIR, safeId);
        try {
            if (fs.existsSync(userDir)) {
                fs.rmSync(userDir, { recursive: true, force: true });
            }
        } catch (e) {
            console.warn(`[WHATSAPP-GW ${safeId}] Disk wipe warning:`, e.message);
        }

        this.getUserSession(safeId, true);
        return await this.getUserQr(safeId);
    }

    async disconnectUser(userId) {
        const safeId = sanitizeId(userId);
        if (!safeId) return { success: false, error: 'Valid User ID is required' };

        if (this.userSessions.has(safeId)) {
            const session = this.userSessions.get(safeId);
            await session.logout(false);
            this.userSessions.delete(safeId);
        } else {
            const userDir = path.join(USER_SESSIONS_DIR, safeId);
            if (fs.existsSync(userDir)) {
                fs.rmSync(userDir, { recursive: true, force: true });
            }
        }
        return { success: true, message: 'Disconnected own device successfully' };
    }

    /**
     * Strict Message Routing:
     * 1. If user has their own WhatsApp in wa/<userId>/ (or options.forceOwnDevice):
     *    -> ONLY send via their own wa/<userId>/ session. NEVER fall back to Admin or another user.
     * 2. If user does NOT have their own WhatsApp (Shared Free/Pro user or Admin dispatch):
     *    -> Route via Admin's unlimited adm/ pool.
     */
    async sendMessage(userId, phone, message, options = {}) {
        const safeId = sanitizeId(userId);
        let userSession = safeId ? this.userSessions.get(safeId) : null;
        const hasOwnOnDisk = safeId ? this.hasUserSessionOnDisk(safeId) : false;

        // Lazy-load user's own session from wa/<userId>/ if present on disk
        if (!userSession && hasOwnOnDisk) {
            userSession = this.getUserSession(safeId, true);
        }

        const mustUseOwnDevice = Boolean(options.forceOwnDevice || hasOwnOnDisk || (userSession && userSession.ready));

        if (mustUseOwnDevice) {
            if (userSession && userSession.ready && userSession.sock) {
                const result = await userSession.sendMessage(phone, message, {
                    ...options,
                    route: 'own_device',
                    minDelayMs: 2000,
                    maxDelayMs: 2500,
                    simulateTyping: true
                });
                return {
                    ...result,
                    senderMode: 'own_device',
                    rateLimitApplied: 'none_direct_send'
                };
            }
            const err = new Error('Your personal WhatsApp session is disconnected. Please scan QR in your workspace to reconnect.');
            err.errorCode = 231;
            err.code = 'WHATSAPP_DISCONNECTED';
            err.contactUrl = 'https://whape.5araang.in/workspace';
            throw err;
        }

        // Shared Gateway Mode: dispatch via Admin's unlimited adm/ pool
        const chosenAdminNode = this.pickBestAdminSession();
        if (chosenAdminNode && chosenAdminNode.ready && chosenAdminNode.sock) {
            const result = await chosenAdminNode.sendMessage(phone, message, {
                ...options,
                route: 'shared_admin_gateway',
                minDelayMs: Math.max(4000, options.minDelayMs || 4000),
                maxDelayMs: Math.max(5000, options.maxDelayMs || 5000),
                simulateTyping: true
            });
            return {
                ...result,
                senderMode: 'shared_admin_gateway',
                routedViaPhone: chosenAdminNode.connectedPhone ? `+${chosenAdminNode.connectedPhone}` : null,
                routedViaNode: chosenAdminNode.id,
                activePoolSize: this.getReadyAdminSessions().length,
                rateLimitApplied: 'smart_idle_pool_load_balanced'
            };
        }

        // No WhatsApp session is connected — fail cleanly instead of fake simulated delivery
        const err = new Error('WhatsApp service is currently disconnected. Please reconnect in your dashboard or contact support.');
        err.errorCode = 231;
        err.code = 'WHATSAPP_DISCONNECTED';
        err.contactUrl = 'https://whape.5araang.in/workspace';
        throw err;
    }

    async sendChannel(userId, channelJid, message, options = {}) {
        return this.sendMessage(userId, channelJid, message, { ...options, isChannel: true });
    }

    async broadcast(userId, recipients, message, options = {}) {
        if (!Array.isArray(recipients) || recipients.length === 0) {
            throw new Error('Recipients must be a non-empty array of phone numbers or channels.');
        }

        const results = [];
        for (const recipient of recipients) {
            try {
                const res = await this.sendMessage(userId, recipient, message, options);
                results.push({
                    recipient,
                    success: true,
                    messageId: res.messageId,
                    isChannel: res.isChannel
                });
            } catch (err) {
                results.push({
                    recipient,
                    success: false,
                    error: err.message
                });
            }
        }

        return {
            success: true,
            total: recipients.length,
            sent: results.filter(r => r.success).length,
            failed: results.filter(r => !r.success).length,
            results,
            timestamp: new Date().toISOString()
        };
    }

    getQueueStats(userId) {
        const safeId = sanitizeId(userId);
        const userSession = safeId ? this.userSessions.get(safeId) : null;
        if (userSession) return userSession.getQueueStats();
        return this.shared.getQueueStats();
    }

    // Admin pool pairing, QR, and logout (supports unlimited WhatsApp nodes in adm/)
    async requestPairingCode(phone, slotId = null) {
        const safeSlot = sanitizeId(slotId);
        const target = (safeSlot && safeSlot !== 'new' && this.adminPool.has(safeSlot))
            ? this.adminPool.get(safeSlot)
            : (this.shared.ready ? this.getOrCreateAdminSlot('new') : this.shared);
        const res = await target.requestPairingCode(phone);
        return { ...res, slotId: target.id };
    }

    async logout(slotId = null) {
        const safeSlot = sanitizeId(slotId);
        if (safeSlot && this.adminPool.has(safeSlot) && safeSlot !== 'adm_1') {
            const target = this.adminPool.get(safeSlot);
            await target.logout(false);
            this.adminPool.delete(safeSlot);
            return { success: true, slotId: safeSlot, message: `Node ${safeSlot} disconnected and removed from adm/ pool` };
        }
        return this.shared.logout(false);
    }

    async getSharedQr(forceRefresh = false, slotId = null) {
        const safeSlot = sanitizeId(slotId);
        const target = (safeSlot && safeSlot !== 'new' && this.adminPool.has(safeSlot))
            ? this.adminPool.get(safeSlot)
            : (this.shared.ready ? this.getOrCreateAdminSlot('new') : this.shared);

        if (target.ready) {
            return {
                success: true,
                slotId: target.id,
                ready: true,
                phone: target.connectedPhone ? `+${target.connectedPhone}` : null,
                qr: null,
                pool: this.getAdminPoolStatus()
            };
        }

        const isQrStale = !target.currentQrDataUrl ||
            !target.lastQrAt ||
            (Date.now() - target.lastQrAt > 45000);

        if (forceRefresh || isQrStale || !target.sock) {
            target.clearReconnectTimer();
            try {
                if (target.sock) {
                    target.sock.ev.removeAllListeners();
                    target.sock.end(new Error('Refreshing admin QR'));
                }
            } catch (_) {}
            target.sock = null;
            target.ready = false;
            target.currentQrRaw = null;
            target.currentQrDataUrl = null;
            target.lastQrAt = 0;
            target.qrAttempts = 0;
            if (forceRefresh) {
                target.cleanupSession();
            }
            target.isInitializing = false;
            target.init().catch(() => {});
        }

        let attempts = 0;
        while (!target.currentQrDataUrl && !target.ready && attempts < 26) {
            await new Promise(r => setTimeout(r, 350));
            attempts++;
        }

        return {
            success: true,
            slotId: target.id,
            ready: target.ready,
            phone: target.connectedPhone ? `+${target.connectedPhone}` : null,
            qr: target.currentQrDataUrl || null,
            pool: this.getAdminPoolStatus()
        };
    }

    async refreshSharedQr(slotId = null) {
        return this.getSharedQr(true, slotId);
    }

    get ready() {
        return this.getReadyAdminSessions().length > 0;
    }

    get connectedPhone() {
        const readyNodes = this.getReadyAdminSessions();
        return readyNodes[0]?.connectedPhone || null;
    }
}

const whatsAppService = new WhatsAppGatewayService();
whatsAppService.init();

module.exports = whatsAppService;
