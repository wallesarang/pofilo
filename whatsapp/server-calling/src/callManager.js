/**
 * Baileys + baileys-voip Calling Backend Service
 * Supports:
 *  - Incoming WhatsApp call detection (`calls.on('incoming', ...)`)
 *  - Taking / Accepting calls (`offer.accept()`) + playing OpenRouter AI speech live into the call
 *  - Rejecting calls (`offer.reject()`) + sending OpenRouter AI WhatsApp follow-up text
 *  - Hanging up, muting, speaking mid-call, and placing outbound call-backs (`calls.place(jid)`)
 *  - Local simulation mode (`simulateIncomingCall`) for safe local testing without VPS impact
 */

import { EventEmitter } from 'node:events';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers
} from 'baileys';
import {
  createCallManager,
  createAudioPlayer,
  entersState,
  CallStatus
} from 'baileys-voip';
import {
  parseApiKeys,
  maskApiKey,
  generateCallGreeting,
  generateRejectReply,
  generateConversationalReply
} from './openrouter.js';
import {
  synthesizeSpeechPCM,
  createPcmAudioResource,
  ContinuousCallAudioStream,
  pcmToWavBuffer,
  clampTtsRate,
  DEFAULT_TTS_RATE
} from './tts.js';
import { transcribeAudioWav } from './stt.js';
import { AiCallVoiceLoop } from './aiCallLoop.js';

function cleanPhoneFromJid(jid = '') {
  const s = String(jid || '').split(':')[0].split('@')[0];
  const digits = s.replace(/\D/g, '');
  return digits ? `+${digits}` : jid;
}

function toUserJid(phoneOrJid = '') {
  const raw = String(phoneOrJid || '').trim();
  if (!raw) return '';
  if (raw.includes('@')) return raw;
  const digits = raw.replace(/\D/g, '');
  return digits ? `${digits}@s.whatsapp.net` : '';
}

export class CallingBackend extends EventEmitter {
  constructor(options = {}) {
    super();
    this.sessionDir = options.sessionDir || path.resolve(process.cwd(), 'wa-session');
    this.configFile = options.configFile || path.resolve(process.cwd(), 'calling-config.json');

    this.sock = null;
    this.callMgr = null;
    this.ready = false;
    this.connecting = false;
    this.connectedPhone = null;
    this.qrDataUrl = null;
    this.lastError = null;
    this.reconnectTimer = null;

    // Live call maps: callId -> { record, offer?, call?, player?, simulated? }
    this.ringing = new Map();
    this.active = new Map();
    this.history = [];

    // Voice Call OTP store: normalizedPhone -> { code, email, callId, status, createdAt, expiresAt, attempts, spokenText, ttsDurationMs }
    this.otpCalls = new Map();

    // Standalone desktop mic AI conversation session (for "Talk & Hear AI" testing)
    this.micSessions = new Map();

    // Synced VPS account metadata (lightweight VPS stays online; desktop handles RAM-heavy VoIP calling)
    const env = options.env || process.env;
    this.vpsAccount = {
      baseUrl: env.VPS_BASE_URL || 'https://wapi.5araang.in',
      email: env.VPS_USER_EMAIL || 'sarangwalle@gmail.com',
      userId: env.VPS_USER_ID || '8cda16eb-547a-4c0b-ae4b-e4ff417ed6b7',
      connectedPhone: env.VPS_CONNECTED_PHONE || '+27631380530',
      syncedAt: new Date().toISOString()
    };

    this.config = this.loadConfig(env);
  }

  loadConfig(env = {}) {
    const defaults = {
      mode: ['manual', 'auto_accept', 'auto_reject'].includes(env.DEFAULT_CALL_MODE)
        ? env.DEFAULT_CALL_MODE
        : 'manual',
      autoReplyOnReject: true,
      autoSpeakOnAccept: true,
      businessName: env.BUSINESS_NAME || 'Whape Studio',
      systemPrompt:
        env.CALL_SYSTEM_PROMPT ||
        'You are a warm, concise voice receptionist for Whape Studio. Reply in 1 to 2 natural spoken sentences suitable for reading aloud on a phone call.',
      defaultRejectMessage:
        env.DEFAULT_REJECT_MESSAGE ||
        'Sorry, we missed your call right now. Please send your message here on WhatsApp and we will reply right away!',
      openrouterApiKeys: parseApiKeys(env.OPENROUTER_API_KEY, env.OPENROUTER_API_KEYS),
      openrouterModel: env.OPENROUTER_MODEL || 'openrouter/free',
      groqApiKey: env.GROQ_API_KEY || '',
      openaiApiKey: env.OPENAI_API_KEY || '',
      ttsVoice: env.TTS_VOICE || 'Samantha',
      ttsRate: clampTtsRate(env.TTS_RATE || DEFAULT_TTS_RATE),
      aiConversationEnabled: env.AI_CONVERSATION_ENABLED !== 'false'
    };

    try {
      if (fs.existsSync(this.configFile)) {
        const saved = JSON.parse(fs.readFileSync(this.configFile, 'utf8'));
        return {
          ...defaults,
          ...saved,
          openrouterApiKeys:
            Array.isArray(saved.openrouterApiKeys) && saved.openrouterApiKeys.length > 0
              ? saved.openrouterApiKeys
              : defaults.openrouterApiKeys
        };
      }
    } catch {
      /* ignore corrupt local config */
    }
    return defaults;
  }

  saveConfig(patch = {}) {
    if (patch.mode && ['manual', 'auto_accept', 'auto_reject'].includes(patch.mode)) {
      this.config.mode = patch.mode;
    }
    if (typeof patch.autoReplyOnReject === 'boolean') {
      this.config.autoReplyOnReject = patch.autoReplyOnReject;
    }
    if (typeof patch.autoSpeakOnAccept === 'boolean') {
      this.config.autoSpeakOnAccept = patch.autoSpeakOnAccept;
    }
    if (typeof patch.businessName === 'string' && patch.businessName.trim()) {
      this.config.businessName = patch.businessName.trim().slice(0, 120);
    }
    if (typeof patch.systemPrompt === 'string') {
      this.config.systemPrompt = patch.systemPrompt.trim().slice(0, 2000);
    }
    if (typeof patch.defaultRejectMessage === 'string' && patch.defaultRejectMessage.trim()) {
      this.config.defaultRejectMessage = patch.defaultRejectMessage.trim().slice(0, 1000);
    }
    if (typeof patch.openrouterModel === 'string' && patch.openrouterModel.trim()) {
      this.config.openrouterModel = patch.openrouterModel.trim().slice(0, 120);
    }
    if (typeof patch.ttsVoice === 'string' && patch.ttsVoice.trim()) {
      this.config.ttsVoice = patch.ttsVoice.trim().slice(0, 60);
    }
    if (patch.ttsRate !== undefined) {
      this.config.ttsRate = clampTtsRate(patch.ttsRate);
    }
    if (typeof patch.aiConversationEnabled === 'boolean') {
      this.config.aiConversationEnabled = patch.aiConversationEnabled;
    }
    if (typeof patch.groqApiKey === 'string' && patch.groqApiKey.trim()) {
      this.config.groqApiKey = patch.groqApiKey.trim();
    }
    if (typeof patch.openrouterApiKey === 'string' && patch.openrouterApiKey.trim()) {
      this.config.openrouterApiKeys = parseApiKeys(patch.openrouterApiKey, '');
    } else if (Array.isArray(patch.openrouterApiKeys)) {
      this.config.openrouterApiKeys = patch.openrouterApiKeys.map((k) => String(k).trim()).filter(Boolean);
    }

    try {
      fs.writeFileSync(this.configFile, JSON.stringify(this.config, null, 2), { mode: 0o600 });
    } catch {
      /* ignore write errors in test temp dirs */
    }
    const safe = this.getSafeConfig();
    this.broadcast('config_updated', safe);
    return safe;
  }

  getSafeConfig() {
    const keys = this.config.openrouterApiKeys || [];
    return {
      mode: this.config.mode,
      autoReplyOnReject: this.config.autoReplyOnReject,
      autoSpeakOnAccept: this.config.autoSpeakOnAccept,
      businessName: this.config.businessName,
      systemPrompt: this.config.systemPrompt,
      defaultRejectMessage: this.config.defaultRejectMessage,
      openrouterModel: this.config.openrouterModel,
      ttsVoice: this.config.ttsVoice,
      ttsRate: clampTtsRate(this.config.ttsRate),
      aiConversationEnabled: this.config.aiConversationEnabled !== false,
      hasGroqKey: Boolean(this.config.groqApiKey),
      hasOpenrouterKey: keys.length > 0,
      openrouterKeyCount: keys.length,
      openrouterKeyMasks: keys.map(maskApiKey)
    };
  }

  broadcast(type, payload) {
    this.emit('event', {
      type,
      timestamp: new Date().toISOString(),
      payload
    });
  }

  getStatus() {
    return {
      ready: this.ready,
      connecting: this.connecting,
      phone: this.connectedPhone ? `+${this.connectedPhone}` : null,
      qr: this.qrDataUrl,
      lastError: this.lastError,
      ringingCount: this.ringing.size,
      activeCount: this.active.size,
      historyCount: this.history.length,
      vpsAccount: this.vpsAccount
    };
  }

  async syncFromVps({ baseUrl, jwtToken, email, userId, connectedPhone } = {}) {
    const targetBase = String(baseUrl || this.vpsAccount.baseUrl || 'https://wapi.5araang.in').replace(/\/+$/, '');
    this.vpsAccount.baseUrl = targetBase;
    if (email) this.vpsAccount.email = String(email).trim().toLowerCase();
    if (userId) this.vpsAccount.userId = String(userId).trim();
    if (connectedPhone) this.vpsAccount.connectedPhone = String(connectedPhone).trim();

    let vpsLive = false;
    try {
      const h = await fetch(`${targetBase}/health`, { signal: AbortSignal.timeout(4500) });
      vpsLive = h.ok;
    } catch {
      vpsLive = false;
    }

    if (jwtToken) {
      try {
        const res = await fetch(`${targetBase}/api/user/stats`, {
          headers: { Authorization: `Bearer ${jwtToken}` },
          signal: AbortSignal.timeout(6000)
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data?.profile?.email) this.vpsAccount.email = data.profile.email;
          if (data?.profile?.id) this.vpsAccount.userId = data.profile.id;
          if (data?.profile?.connected_phone) this.vpsAccount.connectedPhone = data.profile.connected_phone;
        }
      } catch {
        /* non-fatal */
      }
    }

    this.vpsAccount.vpsOnline = vpsLive;
    this.vpsAccount.syncedAt = new Date().toISOString();
    this.broadcast('vps_synced', this.vpsAccount);
    return this.vpsAccount;
  }

  async linkVpsWhatsApp({ method = 'pairing', phone = '' } = {}) {
    const targetPhone = String(phone || this.vpsAccount.connectedPhone || '').replace(/\D/g, '');
    if (method === 'pairing' && targetPhone.length >= 10) {
      const pair = await this.requestPairingCode(targetPhone);
      return {
        method: 'pairing',
        phone: pair.phone,
        code: pair.code,
        vpsEmail: this.vpsAccount.email,
        note: 'Open WhatsApp on this phone -> Linked Devices -> Link a Device -> Link with phone number instead -> enter this code. Your VPS WhatsApp stays online simultaneously.'
      };
    }
    const status = await this.connect();
    return {
      method: 'qr',
      phone: targetPhone ? `+${targetPhone}` : null,
      status,
      vpsEmail: this.vpsAccount.email
    };
  }

  // ---------------- VOICE CALL OTP (REPLACES TEXT/EMAIL OTP WITH A WHATSAPP CALL) ----------------

  formatOtpForSpeech(code) {
    return String(code).split('').join(', ');
  }

  async triggerVoiceCallOtp({ phone = '', email = '', purpose = 'verification', customCode = '', simulate = false } = {}) {
    const targetPhone = cleanPhoneFromJid(phone || this.vpsAccount.connectedPhone || '');
    const digits = targetPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      throw new Error('Enter a valid phone number with country code (e.g. +27631380530 or +919876543210).');
    }

    const now = Date.now();
    const prev = this.otpCalls.get(digits);
    if (prev && now - prev.createdAtMs < 15000 && !simulate) {
      const retryAfter = Math.ceil((15000 - (now - prev.createdAtMs)) / 1000);
      throw new Error(`Please wait ${retryAfter}s before requesting another OTP call.`);
    }

    const code = /^\d{6}$/.test(String(customCode || ''))
      ? String(customCode)
      : String(crypto.randomInt(100000, 999999));
    const spokenDigits = String(code).split('').join(' [[slnc 320]] ');
    const plainDigits = this.formatOtpForSpeech(code);
    const ttsScript = `Hello. Your ${this.config.businessName || 'Whape'} ${purpose} code is [[slnc 300]] ${spokenDigits}. [[slnc 500]] Repeating again: [[slnc 300]] ${spokenDigits}. Valid for ten minutes.`;
    const spokenText = `Hello. Your ${this.config.businessName || 'Whape'} ${purpose} code is ${plainDigits}. Repeating again: ${plainDigits}. Valid for ten minutes.`;

    const otpRate = Math.min(clampTtsRate(this.config.ttsRate), 120);
    const tts = await synthesizeSpeechPCM(ttsScript, { voice: this.config.ttsVoice, rate: otpRate });

    const useSimulated = Boolean(simulate || !this.ready || !this.callMgr);
    const otpEntry = {
      phone: `+${digits}`,
      email: String(email || '').trim().toLowerCase(),
      code,
      purpose,
      status: useSimulated ? 'simulated_spoken' : 'calling',
      simulated: useSimulated,
      callId: '',
      spokenText,
      ttsEngine: tts.engine,
      ttsDurationMs: tts.durationMs,
      createdAt: new Date(now).toISOString(),
      createdAtMs: now,
      expiresAt: new Date(now + 10 * 60 * 1000).toISOString(),
      expiresAtMs: now + 10 * 60 * 1000,
      attempts: 0,
      verified: false
    };

    if (!useSimulated) {
      const jid = `${digits}@s.whatsapp.net`;
      const call = await this.callMgr.place(jid, { video: false });
      const player = createAudioPlayer();
      const audioStream = new ContinuousCallAudioStream();
      otpEntry.callId = call.id;

      const record = {
        id: call.id,
        from: jid,
        caller: jid,
        phone: `+${digits}`,
        name: 'Voice OTP Call',
        isVideo: false,
        isGroup: false,
        direction: 'outgoing_otp',
        status: 'offering',
        simulated: false,
        createdAt: otpEntry.createdAt,
        transcript: []
      };
      this.active.set(call.id, { record, call, player, audioStream, simulated: false });
      this.recordHistory(record);
      this.broadcast('otp_call_placed', { phone: otpEntry.phone, callId: call.id, status: 'calling' });

      call.on('stateChange', (_from, to) => {
        if (to.status === CallStatus.Active) {
          otpEntry.status = 'answered_speaking';
          record.status = 'active';
          call.subscribe(player);
          player.play(audioStream.createResource({ otpCall: true }));
          if (tts.pcm?.length) {
            audioStream.enqueuePcm(tts.pcm);
          }
          record.transcript.push({
            role: 'assistant',
            text: '[6-digit Voice OTP spoken aloud]',
            ttsEngine: tts.engine,
            durationMs: tts.durationMs,
            at: new Date().toISOString()
          });
          this.broadcast('otp_call_spoken', { phone: otpEntry.phone, callId: call.id, durationMs: tts.durationMs });
          // Auto-hangup shortly after finishing speaking the OTP twice
          setTimeout(() => {
            if (this.active.has(call.id)) {
              this.hangupCall(call.id).catch(() => {});
            }
          }, Math.max(4500, (tts.durationMs || 5000) + 1800));
        } else if (to.status === CallStatus.Ended) {
          if (otpEntry.status === 'calling') otpEntry.status = 'missed';
          else otpEntry.status = 'completed';
          this.finalizeActiveCall(call.id, to.endReason || 'otp_completed');
        }
      });
    } else {
      otpEntry.callId = `otp_sim_${crypto.randomBytes(4).toString('hex')}`;
      this.recordHistory({
        id: otpEntry.callId,
        from: `${digits}@s.whatsapp.net`,
        caller: `${digits}@s.whatsapp.net`,
        phone: otpEntry.phone,
        name: 'Voice OTP Call (Local Preview)',
        isVideo: false,
        isGroup: false,
        direction: 'outgoing_otp',
        status: 'completed',
        simulated: true,
        createdAt: otpEntry.createdAt,
        endedAt: new Date().toISOString(),
        lastSpoken: {
          role: 'assistant',
          text: spokenText,
          provider: 'voice-otp',
          ttsEngine: tts.engine,
          durationMs: tts.durationMs
        }
      });
      this.broadcast('otp_call_spoken', {
        phone: otpEntry.phone,
        callId: otpEntry.callId,
        simulated: true,
        durationMs: tts.durationMs
      });
    }

    this.otpCalls.set(digits, otpEntry);

    return {
      phone: otpEntry.phone,
      callId: otpEntry.callId,
      status: otpEntry.status,
      simulated: otpEntry.simulated,
      ttsEngine: otpEntry.ttsEngine,
      ttsDurationMs: otpEntry.ttsDurationMs,
      expiresAt: otpEntry.expiresAt,
      // Only expose previewCode when running in local simulated mode (never on live WhatsApp calls)
      ...(otpEntry.simulated ? { previewCode: code } : {})
    };
  }

  verifyVoiceCallOtp({ phone = '', code = '' } = {}) {
    const digits = cleanPhoneFromJid(phone || this.vpsAccount.connectedPhone || '').replace(/\D/g, '');
    const cleanCode = String(code || '').replace(/\D/g, '');
    if (digits.length < 10 || cleanCode.length !== 6) {
      return { valid: false, error: 'Phone number and 6-digit OTP code are required.' };
    }
    const entry = this.otpCalls.get(digits);
    if (!entry) {
      return { valid: false, error: 'No active Voice OTP call found for this number. Request a new call.' };
    }
    if (Date.now() > entry.expiresAtMs) {
      this.otpCalls.delete(digits);
      return { valid: false, error: 'Voice OTP code expired. Please request a new call.' };
    }
    if (entry.attempts >= 5) {
      this.otpCalls.delete(digits);
      return { valid: false, error: 'Too many invalid attempts. Request a new Voice OTP call.' };
    }
    entry.attempts += 1;
    const ok = crypto.timingSafeEqual(Buffer.from(cleanCode), Buffer.from(entry.code));
    if (!ok) {
      return { valid: false, error: 'Invalid 6-digit code. Listen again or request a new OTP call.' };
    }
    entry.verified = true;
    entry.status = 'verified';
    this.otpCalls.delete(digits);
    this.broadcast('otp_verified', { phone: entry.phone, verifiedAt: new Date().toISOString() });
    return { valid: true, phone: entry.phone, email: entry.email };
  }

  getCallsSnapshot() {
    return {
      ringing: [...this.ringing.values()].map((e) => e.record),
      active: [...this.active.values()].map((e) => e.record),
      history: this.history.slice(0, 50)
    };
  }

  recordHistory(rec) {
    const idx = this.history.findIndex((h) => h.id === rec.id);
    if (idx >= 0) {
      this.history[idx] = { ...this.history[idx], ...rec };
    } else {
      this.history.unshift({ ...rec });
      if (this.history.length > 100) this.history.length = 100;
    }
  }

  // ---------------- BAILEYS CONNECTION ----------------

  async connect() {
    if (this.connecting || this.ready) return this.getStatus();
    this.connecting = true;
    this.lastError = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    fs.mkdirSync(this.sessionDir, { recursive: true, mode: 0o700 });

    try {
      const { state, saveCreds } = await useMultiFileAuthState(this.sessionDir);
      const { version } = await fetchLatestBaileysVersion().catch(() => ({
        version: [2, 3000, 1020000000]
      }));

      const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: Browsers.macOS('Desktop'),
        syncFullHistory: false,
        markOnlineOnConnect: false,
        keepAliveIntervalMs: 25000
      });

      this.sock = sock;
      this.attachCallManager(sock);

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        if (this.sock !== sock) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          this.connecting = false;
          this.qrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 6 }).catch(() => null);
          this.broadcast('wa_qr', { qr: this.qrDataUrl });
        }

        if (connection === 'open') {
          this.ready = true;
          this.connecting = false;
          this.qrDataUrl = null;
          this.lastError = null;
          const jid = sock.user?.id || '';
          this.connectedPhone = jid.split(':')[0].replace(/\D/g, '') || null;
          console.log(`[CALLING-WA] Connected locally as +${this.connectedPhone}`);
          this.broadcast('wa_connected', this.getStatus());
        }

        if (connection === 'close') {
          const code = lastDisconnect?.error?.output?.statusCode;
          this.ready = false;
          this.connecting = false;
          this.qrDataUrl = null;
          const loggedOut = code === DisconnectReason.loggedOut || code === 401;
          this.lastError = loggedOut ? 'Logged out from WhatsApp' : `Disconnected (code=${code || 'unknown'})`;
          this.broadcast('wa_disconnected', this.getStatus());

          if (loggedOut) {
            await this.cleanupSession();
            this.connectedPhone = null;
            return;
          }
          if (code === DisconnectReason.restartRequired || code === 515) {
            this.reconnectTimer = setTimeout(() => this.connect().catch(() => {}), 800);
          }
        }
      });

      return this.getStatus();
    } catch (err) {
      this.connecting = false;
      this.lastError = err.message;
      throw err;
    }
  }

  async requestPairingCode(phone) {
    const clean = String(phone || '').replace(/\D/g, '');
    if (clean.length < 10) throw new Error('Enter a valid phone number with country code (e.g. 919876543210)');
    if (this.ready) throw new Error(`Already connected as +${this.connectedPhone}`);
    if (!this.sock) await this.connect();
    await new Promise((r) => setTimeout(r, 1200));
    const code = await this.sock.requestPairingCode(clean);
    const formatted = code?.match(/.{1,4}/g)?.join('-') || code;
    return { phone: `+${clean}`, code: formatted };
  }

  async disconnect(wipeSession = false) {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      if (this.callMgr) await this.callMgr.destroy();
    } catch { /* ignore */ }
    this.callMgr = null;

    try {
      if (this.sock) {
        if (wipeSession && this.ready) {
          await this.sock.logout().catch(() => {});
        }
        this.sock.end(new Error('Manual local disconnect'));
      }
    } catch { /* ignore */ }
    this.sock = null;
    this.ready = false;
    this.connecting = false;
    this.qrDataUrl = null;
    if (wipeSession) {
      await this.cleanupSession();
      this.connectedPhone = null;
    }
    this.broadcast('wa_disconnected', this.getStatus());
    return this.getStatus();
  }

  async cleanupSession() {
    try {
      fs.rmSync(this.sessionDir, { recursive: true, force: true });
    } catch { /* ignore */ }
  }

  // ---------------- BAILEYS-VOIP CALL MANAGER ----------------

  attachCallManager(sock) {
    try {
      if (this.callMgr) {
        this.callMgr.destroy().catch(() => {});
      }
    } catch { /* ignore */ }

    const calls = createCallManager(sock);
    this.callMgr = calls;

    calls.on('error', (err) => {
      console.error('[CALLING-VOIP] error:', err?.message || err);
      this.broadcast('call_error', { error: err?.message || String(err) });
    });

    calls.on('incoming', (offer) => {
      this.handleIncomingOffer(offer, false).catch((err) => {
        console.error('[CALLING-VOIP] incoming handler error:', err?.message || err);
      });
    });

    calls.on('missed', (callId, reason, info) => {
      const entry = this.ringing.get(callId);
      const record = entry?.record || {
        id: callId,
        from: info?.from || '',
        phone: cleanPhoneFromJid(info?.from || ''),
        direction: 'incoming',
        createdAt: new Date().toISOString()
      };
      record.status = 'missed';
      record.endReason = reason || 'missed';
      record.endedAt = new Date().toISOString();
      this.ringing.delete(callId);
      this.recordHistory(record);
      this.broadcast('call_missed', record);
    });

    calls.on('endedElsewhere', (callId, outcome) => {
      const entry = this.ringing.get(callId);
      if (entry) {
        entry.record.status = outcome === 'accepted' ? 'accepted_elsewhere' : 'rejected_elsewhere';
        entry.record.endedAt = new Date().toISOString();
        this.ringing.delete(callId);
        this.recordHistory(entry.record);
        this.broadcast('call_ended_elsewhere', entry.record);
      }
    });
  }

  async handleIncomingOffer(offer, simulated = false) {
    const callerJid = offer.callerPn || offer.caller || offer.from || '';
    const record = {
      id: offer.id,
      from: offer.from || callerJid,
      caller: offer.caller || callerJid,
      phone: cleanPhoneFromJid(callerJid),
      name: offer.name || '',
      isVideo: Boolean(offer.isVideo),
      isGroup: Boolean(offer.isGroup),
      direction: 'incoming',
      status: 'ringing',
      simulated,
      modeApplied: this.config.mode,
      createdAt: new Date().toISOString(),
      transcript: []
    };

    this.ringing.set(offer.id, { record, offer, simulated });
    this.recordHistory(record);
    this.broadcast('call_incoming', record);
    console.log(
      `[CALLING] Incoming ${record.isVideo ? 'video' : 'voice'} call (${record.id}) from ${record.name || record.phone} [mode=${this.config.mode}]`
    );

    if (this.config.mode === 'auto_accept') {
      await this.acceptCall(offer.id, { useAi: true });
    } else if (this.config.mode === 'auto_reject') {
      await this.rejectCall(offer.id, {
        sendReply: this.config.autoReplyOnReject,
        useAi: true,
        reason: 'auto_reject'
      });
    }

    return record;
  }

  // ---------------- TAKE / ACCEPT CALL ----------------

  async acceptCall(callId, { speakText = '', useAi = true, video = false } = {}) {
    const entry = this.ringing.get(callId);
    if (!entry) {
      throw new Error(`No ringing call found with id ${callId}`);
    }

    const { offer, record, simulated } = entry;
    this.ringing.delete(callId);

    record.status = 'connecting';
    record.acceptedAt = new Date().toISOString();
    this.broadcast('call_connecting', record);

    let call = null;
    let player = null;
    let audioStream = null;

    try {
      if (simulated) {
        call = {
          id: callId,
          muted: false,
          hangup: async () => {},
          setMuted: (m) => { call.muted = Boolean(m); },
          subscribe: () => {}
        };
      } else {
        call = await offer.accept(video && record.isVideo ? { video: true } : {});
        await entersState(call, CallStatus.Active, 30_000);
        player = createAudioPlayer();
        audioStream = new ContinuousCallAudioStream();
        call.subscribe(player);
        // Keep continuous 60ms RTP silence/speech stream running so WhatsApp never shows "Reconnecting..."
        player.play(audioStream.createResource({ callId }));

        call.on('stateChange', (_from, to) => {
          if (to.status === CallStatus.Ended) {
            this.finalizeActiveCall(callId, to.endReason || 'ended');
          }
        });
      }

      record.status = 'active';
      record.aiConversation = this.config.aiConversationEnabled !== false;

      let voiceLoop = null;
      if (!simulated && call?.receiver?.subscribe) {
        voiceLoop = new AiCallVoiceLoop();
        voiceLoop.setEnabled(record.aiConversation);
        voiceLoop.on('speech_start', () => {
          this.broadcast('call_listening', { callId, listening: true });
        });
        voiceLoop.on('utterance', ({ pcm, durationMs }) => {
          console.log(`[CALLING-AI ${callId}] Captured ${durationMs}ms of caller speech — transcribing...`);
          this.handleAiVoiceTurn(callId, { pcmBuffer: pcm, audioDurationMs: durationMs })
            .then((res) => {
              if (res?.ok) {
                console.log(`[CALLING-AI ${callId}] Heard (${res.sttProvider}): "${res.heard}" -> Replied: "${res.reply}"`);
              } else if (res?.error) {
                console.log(`[CALLING-AI ${callId}] STT skipped: ${res.error}`);
              }
            })
            .catch((err) => {
              console.warn(`[CALLING-AI ${callId}] turn error:`, err.message);
            });
        });
        voiceLoop.attachToCall(call);
      }

      this.active.set(callId, { record, call, player, audioStream, voiceLoop, simulated });
      this.recordHistory(record);
      this.broadcast('call_active', record);

      // Speak AI greeting (via OpenRouter API key) or custom message into the call at slow clear rate
      if (speakText || (useAi && this.config.autoSpeakOnAccept)) {
        const aiResult = speakText
          ? { ok: true, provider: 'custom', model: 'manual', text: speakText }
          : await generateCallGreeting({
              callerName: record.name,
              callerPhone: record.phone,
              isVideo: record.isVideo,
              businessName: this.config.businessName,
              systemPrompt: this.config.systemPrompt,
              apiKeys: this.config.openrouterApiKeys,
              model: this.config.openrouterModel
            });

        const tts = await synthesizeSpeechPCM(aiResult.text, {
          voice: this.config.ttsVoice,
          rate: clampTtsRate(this.config.ttsRate)
        });
        if (voiceLoop) voiceLoop.markAiSpeaking(tts.durationMs);
        if (audioStream && tts.pcm?.length) {
          audioStream.enqueuePcm(tts.pcm);
        } else if (player && tts.pcm?.length) {
          player.play(createPcmAudioResource(tts.pcm, { text: aiResult.text }));
        }

        const spokenEvent = {
          role: 'assistant',
          text: aiResult.text,
          provider: aiResult.provider,
          model: aiResult.model || '',
          ttsEngine: tts.engine,
          ttsRate: tts.rate,
          durationMs: tts.durationMs,
          at: new Date().toISOString()
        };
        record.transcript.push(spokenEvent);
        record.lastSpoken = spokenEvent;
        this.recordHistory(record);
        this.broadcast('call_spoke', { callId, spoken: spokenEvent });
      }

      return record;
    } catch (err) {
      if (call?.hangup) await call.hangup().catch(() => {});
      record.status = 'failed';
      record.error = err.message;
      record.endedAt = new Date().toISOString();
      this.active.delete(callId);
      this.recordHistory(record);
      this.broadcast('call_failed', record);
      throw err;
    }
  }

  // ---------------- REJECT CALL (+ OPTIONAL OPENROUTER FOLLOW-UP) ----------------

  async rejectCall(callId, { sendReply = true, customReply = '', useAi = true, reason = 'declined' } = {}) {
    const entry = this.ringing.get(callId);
    if (!entry) {
      throw new Error(`No ringing call found with id ${callId}`);
    }

    const { offer, record, simulated } = entry;
    this.ringing.delete(callId);

    if (!simulated) {
      await offer.reject();
    }

    record.status = 'rejected';
    record.endReason = reason;
    record.endedAt = new Date().toISOString();

    if (sendReply) {
      const replyRes = customReply
        ? { ok: true, provider: 'custom', model: 'manual', text: customReply }
        : useAi
          ? await generateRejectReply({
              callerName: record.name,
              callerPhone: record.phone,
              reason,
              businessName: this.config.businessName,
              systemPrompt: this.config.systemPrompt,
              defaultRejectMessage: this.config.defaultRejectMessage,
              apiKeys: this.config.openrouterApiKeys,
              model: this.config.openrouterModel
            })
          : { ok: true, provider: 'default', model: '', text: this.config.defaultRejectMessage };

      record.rejectReply = {
        text: replyRes.text,
        provider: replyRes.provider,
        model: replyRes.model || '',
        sent: false
      };

      if (!simulated && this.sock && this.ready) {
        const targetJid = toUserJid(record.caller || record.from);
        if (targetJid) {
          await this.sock.sendMessage(targetJid, { text: replyRes.text }).catch((e) => {
            record.rejectReply.error = e.message;
          });
          if (!record.rejectReply.error) record.rejectReply.sent = true;
        }
      } else if (simulated) {
        record.rejectReply.sent = true;
        record.rejectReply.simulated = true;
      }
    }

    this.recordHistory(record);
    this.broadcast('call_rejected', record);
    return record;
  }

  // ---------------- SPEAK MID-CALL / HANGUP / MUTE ----------------

  async speakInCall(callId, { text = '', aiPrompt = '' } = {}) {
    const entry = this.active.get(callId);
    if (!entry) throw new Error(`No active call found with id ${callId}`);

    let spokenText = String(text || '').trim();
    let provider = 'custom';
    let model = 'manual';

    if (!spokenText && aiPrompt) {
      const aiRes = await generateCallGreeting({
        callerName: entry.record.name,
        callerPhone: entry.record.phone,
        customPrompt: aiPrompt,
        businessName: this.config.businessName,
        systemPrompt: this.config.systemPrompt,
        apiKeys: this.config.openrouterApiKeys,
        model: this.config.openrouterModel
      });
      spokenText = aiRes.text;
      provider = aiRes.provider;
      model = aiRes.model || '';
    }

    if (!spokenText) throw new Error('Provide text or aiPrompt to speak into the call');

    const tts = await synthesizeSpeechPCM(spokenText, {
      voice: this.config.ttsVoice,
      rate: clampTtsRate(this.config.ttsRate)
    });
    if (entry.voiceLoop) entry.voiceLoop.markAiSpeaking(tts.durationMs);
    if (entry.audioStream && tts.pcm?.length) {
      entry.audioStream.enqueuePcm(tts.pcm);
    } else if (entry.player && tts.pcm?.length) {
      entry.player.play(createPcmAudioResource(tts.pcm, { text: spokenText }));
    }

    const spokenEvent = {
      role: 'assistant',
      text: spokenText,
      provider,
      model,
      ttsEngine: tts.engine,
      ttsRate: tts.rate,
      durationMs: tts.durationMs,
      at: new Date().toISOString()
    };
    entry.record.transcript.push(spokenEvent);
    entry.record.lastSpoken = spokenEvent;
    this.recordHistory(entry.record);
    this.broadcast('call_spoke', { callId, spoken: spokenEvent });
    return {
      ...spokenEvent,
      audioWavBase64: pcmToWavBuffer(tts.pcm).toString('base64')
    };
  }

  // ---------------- TWO-WAY CONVERSATIONAL AI CALL TURN (SPEAK -> AI HEARS -> AI SPEAKS BACK) ----------------

  setCallAiMode(callId, enabled) {
    const entry = this.active.get(callId);
    if (!entry) throw new Error(`No active call found with id ${callId}`);
    entry.record.aiConversation = Boolean(enabled);
    if (entry.voiceLoop) entry.voiceLoop.setEnabled(entry.record.aiConversation);
    this.broadcast('call_ai_mode', { callId, aiConversation: entry.record.aiConversation });
    return entry.record;
  }

  async handleAiVoiceTurn(
    callId,
    { text = '', audioBase64 = '', pcmBuffer = null, callerName = '', returnAudio = true } = {}
  ) {
    const activeEntry = callId ? this.active.get(callId) : null;
    const sessionKey = activeEntry ? callId : String(callId || 'desktop_mic');

    let transcriptList;
    let speakerName = callerName || '';
    if (activeEntry) {
      transcriptList = activeEntry.record.transcript;
      speakerName = speakerName || activeEntry.record.name || '';
    } else {
      if (!this.micSessions.has(sessionKey)) {
        this.micSessions.set(sessionKey, []);
      }
      transcriptList = this.micSessions.get(sessionKey);
    }

    // 1. Resolve caller speech text (from direct text, base64 WAV, or live PCM buffer)
    let heardText = String(text || '').trim();
    let sttProvider = heardText ? 'speech-text' : 'none';
    let sttError = '';

    if (!heardText && (pcmBuffer || audioBase64)) {
      const wavBuf = pcmBuffer
        ? pcmToWavBuffer(pcmBuffer)
        : Buffer.from(String(audioBase64).replace(/^data:audio\/[^;]+;base64,/, ''), 'base64');
      const stt = await transcribeAudioWav(wavBuf, {
        groqApiKey: this.config.groqApiKey,
        openaiApiKey: this.config.openaiApiKey,
        openrouterApiKeys: this.config.openrouterApiKeys
      });
      sttProvider = stt.provider;
      if (stt.ok && stt.text) {
        heardText = stt.text;
      } else {
        sttError = stt.error || 'Could not transcribe audio';
      }
    }

    if (!heardText) {
      return {
        ok: false,
        heard: '',
        sttProvider,
        error: sttError || 'No speech detected'
      };
    }

    const userTurn = {
      role: 'user',
      text: heardText,
      sttProvider,
      at: new Date().toISOString()
    };
    transcriptList.push(userTurn);
    if (transcriptList.length > 40) transcriptList.splice(0, transcriptList.length - 40);

    this.broadcast('call_heard', { callId: sessionKey, turn: userTurn });

    // 2. Generate conversational AI reply (OpenRouter -> smart voice fallback)
    const aiRes = await generateConversationalReply({
      userText: heardText,
      history: transcriptList.slice(0, -1),
      callerName: speakerName,
      businessName: this.config.businessName,
      systemPrompt: this.config.systemPrompt,
      apiKeys: this.config.openrouterApiKeys,
      model: this.config.openrouterModel
    });

    // 3. Synthesize slow, calm 16 kHz mono PCM voice reply
    const ttsRate = clampTtsRate(this.config.ttsRate);
    const tts = await synthesizeSpeechPCM(aiRes.text, {
      voice: this.config.ttsVoice,
      rate: ttsRate
    });

    // 4. Play live into active WhatsApp call if applicable
    if (activeEntry) {
      if (activeEntry.voiceLoop) activeEntry.voiceLoop.markAiSpeaking(tts.durationMs);
      if (activeEntry.audioStream && tts.pcm?.length) {
        activeEntry.audioStream.enqueuePcm(tts.pcm);
      } else if (activeEntry.player && tts.pcm?.length) {
        activeEntry.player.play(createPcmAudioResource(tts.pcm, { text: aiRes.text }));
      }
    }

    const assistantTurn = {
      role: 'assistant',
      text: aiRes.text,
      provider: aiRes.provider,
      model: aiRes.model || '',
      ttsEngine: tts.engine,
      ttsRate: tts.rate,
      durationMs: tts.durationMs,
      at: new Date().toISOString()
    };
    transcriptList.push(assistantTurn);

    if (activeEntry) {
      activeEntry.record.lastSpoken = assistantTurn;
      this.recordHistory(activeEntry.record);
    }

    this.broadcast('call_spoke', { callId: sessionKey, spoken: assistantTurn });

    return {
      ok: true,
      sessionId: sessionKey,
      heard: heardText,
      sttProvider,
      reply: aiRes.text,
      provider: aiRes.provider,
      model: aiRes.model || '',
      aiError: aiRes.ok ? '' : aiRes.error || '',
      tts: {
        engine: tts.engine,
        voice: tts.voice || this.config.ttsVoice,
        rate: tts.rate,
        durationMs: tts.durationMs,
        pcmBytes: tts.pcm.length
      },
      ...(returnAudio ? { audioWavBase64: pcmToWavBuffer(tts.pcm).toString('base64') } : {}),
      transcript: transcriptList.slice(-16)
    };
  }

  clearMicSession(sessionId = 'desktop_mic') {
    this.micSessions.delete(String(sessionId || 'desktop_mic'));
  }

  async muteCall(callId, muted = true) {
    const entry = this.active.get(callId);
    if (!entry) throw new Error(`No active call found with id ${callId}`);
    if (entry.call?.setMuted) entry.call.setMuted(Boolean(muted));
    entry.record.muted = Boolean(muted);
    this.broadcast('call_muted', { callId, muted: entry.record.muted });
    return entry.record;
  }

  async hangupCall(callId) {
    const entry = this.active.get(callId);
    if (!entry) throw new Error(`No active call found with id ${callId}`);
    if (entry.call?.hangup) {
      await entry.call.hangup().catch(() => {});
    }
    return this.finalizeActiveCall(callId, 'local_hangup');
  }

  finalizeActiveCall(callId, reason = 'ended') {
    const entry = this.active.get(callId);
    if (!entry) return null;
    if (entry.voiceLoop) entry.voiceLoop.destroy();
    if (entry.audioStream) entry.audioStream.destroy();
    if (entry.player) {
      try { entry.player.stop(); } catch { /* ignore */ }
    }
    this.active.delete(callId);
    entry.record.status = 'ended';
    entry.record.endReason = reason;
    entry.record.endedAt = new Date().toISOString();
    this.recordHistory(entry.record);
    this.broadcast('call_ended', entry.record);
    return entry.record;
  }

  // ---------------- PLACE OUTBOUND CALL / CALL-BACK ----------------

  async placeCall(phone, { video = false, speakText = '', useAi = true } = {}) {
    const jid = toUserJid(phone);
    if (!jid) throw new Error('Valid recipient phone number is required');
    if (!this.ready || !this.callMgr) {
      throw new Error('WhatsApp is not connected locally yet. Scan the QR code first, or use Simulate Call to test offline.');
    }

    const call = await this.callMgr.place(jid, { video: Boolean(video) });
    const player = createAudioPlayer();
    const audioStream = new ContinuousCallAudioStream();
    const record = {
      id: call.id,
      from: jid,
      caller: jid,
      phone: cleanPhoneFromJid(jid),
      name: '',
      isVideo: Boolean(video),
      isGroup: false,
      direction: 'outgoing',
      status: 'offering',
      aiConversation: this.config.aiConversationEnabled !== false,
      simulated: false,
      createdAt: new Date().toISOString(),
      transcript: []
    };

    const entry = { record, call, player, audioStream, voiceLoop: null, simulated: false };
    this.active.set(call.id, entry);
    this.recordHistory(record);
    this.broadcast('call_outgoing', record);

    call.on('stateChange', (_from, to) => {
      if (to.status === CallStatus.Active) {
        record.status = 'active';
        record.acceptedAt = new Date().toISOString();
        call.subscribe(player);
        // Start continuous 60 ms keep-alive RTP stream immediately so WhatsApp NEVER shows "Reconnecting..."
        player.play(audioStream.createResource({ callId: call.id }));

        // Attach two-way AI voice listening loop on outbound calls too!
        if (call?.receiver?.subscribe && !entry.voiceLoop) {
          const voiceLoop = new AiCallVoiceLoop();
          voiceLoop.setEnabled(record.aiConversation);
          voiceLoop.on('speech_start', () => {
            this.broadcast('call_listening', { callId: call.id, listening: true });
          });
          voiceLoop.on('utterance', ({ pcm, durationMs }) => {
            console.log(`[CALLING-AI ${call.id}] Captured ${durationMs}ms of callee speech — transcribing...`);
            this.handleAiVoiceTurn(call.id, { pcmBuffer: pcm, audioDurationMs: durationMs })
              .then((res) => {
                if (res?.ok) {
                  console.log(`[CALLING-AI ${call.id}] Heard (${res.sttProvider}): "${res.heard}" -> Replied: "${res.reply}"`);
                } else if (res?.error) {
                  console.log(`[CALLING-AI ${call.id}] STT skipped: ${res.error}`);
                }
              })
              .catch((err) => {
                console.warn(`[CALLING-AI ${call.id}] turn error:`, err.message);
              });
          });
          voiceLoop.attachToCall(call);
          entry.voiceLoop = voiceLoop;
        }

        this.broadcast('call_active', record);
        if (speakText || useAi) {
          this.speakInCall(call.id, {
            text: speakText,
            aiPrompt: speakText
              ? ''
              : `We just called ${record.phone} back on behalf of ${this.config.businessName}. Greet them warmly in 1-2 spoken sentences.`
          }).catch(() => {});
        }
      } else if (to.status === CallStatus.Ended) {
        this.finalizeActiveCall(call.id, to.endReason || 'ended');
      }
    });

    return record;
  }

  // ---------------- LOCAL CALL SIMULATION ----------------

  async simulateIncomingCall({ phone = '+919876543210', name = 'Test Caller', isVideo = false } = {}) {
    const id = `sim_${crypto.randomBytes(5).toString('hex')}`;
    const jid = toUserJid(phone);
    const mockOffer = {
      id,
      from: jid,
      caller: jid,
      callerPn: jid,
      name,
      isVideo: Boolean(isVideo),
      isGroup: false,
      accept: async () => ({ id, hangup: async () => {}, setMuted: () => {}, subscribe: () => {} }),
      reject: async () => {}
    };
    return this.handleIncomingOffer(mockOffer, true);
  }
}
