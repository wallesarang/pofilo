import fs from 'node:fs';
import path from 'node:path';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';

export type WaConnectionState = 'disconnected' | 'connecting' | 'qr_ready' | 'connected';

// Reuse existing wa-auth folder on VPS so current +917034624263 session stays logged in!
const SESSION_DIR = path.resolve(process.cwd(), 'wa-auth');

const MIN_DELAY_MS = Number(process.env.WA_MIN_DELAY_MS || 2800);
const MAX_DELAY_MS = Number(process.env.WA_MAX_DELAY_MS || 5500);
const MAX_PER_HOUR = Number(process.env.WA_MAX_PER_HOUR || 60);
const MAX_PER_DAY = Number(process.env.WA_MAX_PER_DAY || 300);

interface QueueJob {
  to: string;
  message: string;
  priority: boolean;
  resolve: (res: { ok: boolean; queued?: boolean; messageId?: string | null; error?: string }) => void;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function randomBetween(min: number, max: number) {
  return Math.floor(min + Math.random() * (max - min + 1));
}

class WhatsAppDirectService {
  private sock: WASocket | null = null;
  private ready = false;
  private connectedPhone: string | null = null;
  private currentQrRaw: string | null = null;
  private currentQrDataUrl: string | null = null;
  private isInitializing = false;
  private lastError: string | null = null;

  private queue: QueueJob[] = [];
  private processingQueue = false;
  private sentTimestamps: number[] = [];

  constructor() {
    void this.init();
  }

  private pruneHistory() {
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    this.sentTimestamps = this.sentTimestamps.filter((t) => t > dayAgo);
  }

  getStatus() {
    this.pruneHistory();
    const hourAgo = Date.now() - 60 * 60 * 1000;
    const sentLastHour = this.sentTimestamps.filter((t) => t > hourAgo).length;

    const status: WaConnectionState = this.ready
      ? 'connected'
      : this.currentQrDataUrl
        ? 'qr_ready'
        : this.isInitializing
          ? 'connecting'
          : 'disconnected';

    return {
      online: true,
      ready: this.ready,
      status,
      phone: this.connectedPhone ? `+${this.connectedPhone}` : null,
      connectedPhone: this.connectedPhone,
      hasQr: !this.ready && Boolean(this.currentQrDataUrl),
      qr: this.ready ? null : this.currentQrDataUrl,
      qrDataUrl: this.ready ? null : this.currentQrDataUrl,
      lastError: this.ready ? null : this.lastError,
      antiBan: {
        queueLength: this.queue.length,
        sentLastHour,
        sentLast24h: this.sentTimestamps.length,
        hourlyLimit: MAX_PER_HOUR,
        dailyLimit: MAX_PER_DAY,
      },
    };
  }

  async init(): Promise<void> {
    if (this.isInitializing || this.ready) return;
    if (this.sock && this.currentQrDataUrl) return;
    this.isInitializing = true;

    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }

    try {
      const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
      const logger = pino({ level: 'silent' });
      const { version, isLatest } = await fetchLatestBaileysVersion().catch(() => ({
        version: [2, 3000, 1027934701] as [number, number, number],
        isLatest: false,
      }));
      console.log(`[WHATSAPP] Using WA Web version ${version.join('.')} (latest=${isLatest})`);

      const sockInstance = makeWASocket({
        version,
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, logger),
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
        keepAliveIntervalMs: 25000,
      });

      this.sock = sockInstance;

      sockInstance.ev.on('creds.update', saveCreds);

      sockInstance.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr && !this.ready) {
          this.currentQrRaw = qr;
          try {
            this.currentQrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 7 });
            console.log('[WHATSAPP] Pairing QR ready');
          } catch (e: any) {
            console.error('[WHATSAPP] Failed to generate QR data URL:', e?.message);
          }
        }

        if (connection === 'close') {
          this.ready = false;
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
          console.log(`[WHATSAPP] Connection closed (status: ${statusCode}). Scheduling reconnect...`);

          const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
          const isBadSession = statusCode === DisconnectReason.badSession || statusCode === 500;

          if (isLoggedOut || isBadSession) {
            console.log('[WHATSAPP] Session logged out or corrupted. Clearing session state...');
            this.cleanupSession();
            this.connectedPhone = null;
            this.currentQrRaw = null;
            this.currentQrDataUrl = null;
            this.lastError = 'Session logged out. Scan QR or use Pairing Code to reconnect.';
          }

          if (this.sock === sockInstance) {
            this.sock = null;
          }
          this.isInitializing = false;

          const delay = statusCode === DisconnectReason.restartRequired ? 500 : 2500;
          setTimeout(() => {
            this.init().catch((err) => console.error('[WHATSAPP RECONNECT ERROR]:', err.message));
          }, delay);
        } else if (connection === 'open') {
          this.ready = true;
          this.isInitializing = false;
          this.currentQrRaw = null;
          this.currentQrDataUrl = null;
          this.lastError = null;
          const userJid = this.sock?.user?.id || sockInstance?.user?.id || '';
          if (userJid) {
            this.connectedPhone = userJid.split(':')[0].replace(/\D/g, '');
            console.log(`[WHATSAPP] Successfully connected! Phone: +${this.connectedPhone}`);
          }
          void this.processQueue();
        }
      });
    } catch (err: any) {
      console.error('[WHATSAPP INIT ERROR]:', err?.message);
      this.lastError = err?.message || 'Initialization error';
      this.isInitializing = false;
      setTimeout(() => this.init().catch(() => {}), 5000);
    }
  }

  async connect(): Promise<void> {
    if (this.ready) return;
    await this.init();
  }

  private async ensureReadySocket(): Promise<WASocket> {
    if (this.sock && (this.sock.ws as any)?.readyState === 1) {
      return this.sock;
    }
    this.isInitializing = false;
    await this.init();

    const startTime = Date.now();
    while (Date.now() - startTime < 12000) {
      if (this.sock && (this.sock.ws as any)?.readyState === 1) {
        return this.sock;
      }
      await sleep(300);
    }
    if (!this.sock) {
      throw new Error('WhatsApp service could not establish connection');
    }
    return this.sock;
  }

  async requestPairingCode(phone: string): Promise<{ ok: boolean; code?: string; phone?: string; error?: string }> {
    if (this.ready) {
      return { ok: false, error: `Already connected as +${this.connectedPhone}` };
    }
    let cleanPhone = String(phone).replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
    if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;

    try {
      const sock = await this.ensureReadySocket();
      const rawCode = await sock.requestPairingCode(cleanPhone);
      const code = rawCode?.match(/.{1,4}/g)?.join('-') || rawCode;
      return { ok: true, code, phone: cleanPhone };
    } catch (err: any) {
      this.cleanupSession();
      this.sock = null;
      this.isInitializing = false;
      setTimeout(() => this.init().catch(() => {}), 1500);
      return { ok: false, error: err?.message || 'Failed to request pairing code' };
    }
  }

  async sendMessage(
    phone: string,
    message: string,
    priority = false
  ): Promise<{ ok: boolean; queued?: boolean; messageId?: string | null; error?: string }> {
    if (!this.ready || !this.sock) {
      return { ok: false, error: 'WhatsApp service is not connected' };
    }

    return new Promise((resolve) => {
      const job: QueueJob = { to: phone, message, priority, resolve };
      if (priority) {
        this.queue.unshift(job);
      } else {
        this.queue.push(job);
      }
      void this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processingQueue) return;
    this.processingQueue = true;

    try {
      while (this.queue.length > 0 && this.ready && this.sock) {
        const job = this.queue.shift()!;
        let cleanPhone = String(job.to).replace(/\D/g, '');
        if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
        if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
        const jid = `${cleanPhone}@s.whatsapp.net`;

        try {
          if (!job.priority) {
            await this.sock.sendPresenceUpdate('composing', jid).catch(() => {});
            await sleep(randomBetween(700, 1400));
            await this.sock.sendPresenceUpdate('paused', jid).catch(() => {});
          }
          const result = await this.sock.sendMessage(jid, { text: job.message });
          this.sentTimestamps.push(Date.now());
          job.resolve({ ok: true, queued: true, messageId: result?.key?.id || null });
        } catch (err: any) {
          job.resolve({ ok: false, error: err?.message || 'Failed to send WhatsApp message' });
        }

        if (this.queue.length > 0) {
          await sleep(randomBetween(MIN_DELAY_MS, MAX_DELAY_MS));
        }
      }
    } finally {
      this.processingQueue = false;
    }
  }

  async logout(): Promise<void> {
    try {
      if (this.sock) {
        await this.sock.logout().catch(() => {});
      }
    } finally {
      this.cleanupSession();
      this.sock = null;
      this.ready = false;
      this.connectedPhone = null;
      this.currentQrRaw = null;
      this.currentQrDataUrl = null;
      this.isInitializing = false;
      setTimeout(() => this.init().catch(() => {}), 1000);
    }
  }

  private cleanupSession() {
    try {
      if (fs.existsSync(SESSION_DIR)) {
        fs.rmSync(SESSION_DIR, { recursive: true, force: true });
      }
    } catch (e: any) {
      console.warn('[WHATSAPP] Cleanup error:', e?.message);
    }
  }
}

export const whatsappManager = new WhatsAppDirectService();
