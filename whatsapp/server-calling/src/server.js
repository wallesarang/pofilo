/**
 * Local Baileys Calling REST + SSE Server (LOCAL TESTING ONLY — NOT DEPLOYED TO VPS)
 */

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { CallingBackend } from './callManager.js';
import { generateCallGreeting } from './openrouter.js';
import { synthesizeSpeechPCM, pcmToWavBuffer, clampTtsRate } from './tts.js';
import { transcribeAudioWav, warmupLocalWhisper, isLocalWhisperReady } from './stt.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export function createCallingApp(callingInstance) {
  const calling =
    callingInstance ||
    new CallingBackend({
      sessionDir: path.join(ROOT_DIR, 'wa-session'),
      configFile: path.join(ROOT_DIR, 'calling-config.json'),
      env: process.env
    });

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '6mb' }));
  app.use(express.static(path.join(ROOT_DIR, 'public')));

  // Health
  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      service: 'whape-baileys-calling-local',
      localWhisperReady: isLocalWhisperReady(),
      wa: calling.getStatus(),
      config: calling.getSafeConfig(),
      timestamp: new Date().toISOString()
    });
  });

  // Instant Voice-to-Text endpoint (WAV/PCM base64 -> plain text via local Whisper)
  app.post('/api/stt', async (req, res) => {
    try {
      const b64 = String(req.body?.audioBase64 || '').replace(/^data:audio\/[^;]+;base64,/, '').trim();
      if (!b64) {
        res.status(400).json({ success: false, error: 'audioBase64 is required' });
        return;
      }
      const wavBuf = Buffer.from(b64, 'base64');
      const stt = await transcribeAudioWav(wavBuf, {
        groqApiKey: calling.config.groqApiKey,
        openaiApiKey: calling.config.openaiApiKey,
        openrouterApiKeys: calling.config.openrouterApiKeys
      });
      if (!stt.ok) {
        res.status(400).json({ success: false, error: stt.error, provider: stt.provider });
        return;
      }
      res.json({ success: true, text: stt.text, provider: stt.provider, latencyMs: stt.latencyMs || 0 });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ---------------- WHATSAPP LOCAL SESSION ----------------

  app.get('/api/wa/status', (_req, res) => {
    res.json({ success: true, status: calling.getStatus() });
  });

  app.post('/api/wa/connect', async (_req, res) => {
    try {
      const status = await calling.connect();
      res.json({ success: true, status });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/wa/pairing-code', async (req, res) => {
    try {
      const result = await calling.requestPairingCode(req.body?.phone);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  app.post('/api/wa/disconnect', async (req, res) => {
    try {
      const wipe = Boolean(req.body?.wipeSession);
      const status = await calling.disconnect(wipe);
      res.json({ success: true, status });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ---------------- CALL CONFIG & OPENROUTER KEY ----------------

  app.get('/api/calls/config', (_req, res) => {
    res.json({ success: true, config: calling.getSafeConfig() });
  });

  app.put('/api/calls/config', (req, res) => {
    const saved = calling.saveConfig(req.body || {});
    res.json({ success: true, config: saved });
  });

  app.post('/api/calls/test-ai', async (req, res) => {
    try {
      const callerName = req.body?.callerName || 'Sarang';
      const prompt = req.body?.prompt || '';
      const ai = await generateCallGreeting({
        callerName,
        customPrompt: prompt,
        businessName: calling.config.businessName,
        systemPrompt: calling.config.systemPrompt,
        apiKeys: calling.config.openrouterApiKeys,
        model: calling.config.openrouterModel
      });
      const tts = await synthesizeSpeechPCM(ai.text, {
        voice: calling.config.ttsVoice,
        rate: clampTtsRate(calling.config.ttsRate)
      });
      res.json({
        success: true,
        ai,
        tts: {
          engine: tts.engine,
          voice: tts.voice || '',
          rate: tts.rate,
          pcmBytes: tts.pcm.length,
          durationMs: tts.durationMs
        },
        audioWavBase64: pcmToWavBuffer(tts.pcm).toString('base64')
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ---------------- VPS ACCOUNT BRIDGE (DESKTOP RAM FOR CALLS, VPS FOR ACCOUNT) ----------------

  app.get('/api/vps/info', async (_req, res) => {
    const info = await calling.syncFromVps();
    res.json({ success: true, vps: info, wa: calling.getStatus() });
  });

  app.post('/api/vps/sync', async (req, res) => {
    try {
      const info = await calling.syncFromVps(req.body || {});
      res.json({ success: true, vps: info });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  app.post('/api/vps/link-device', async (req, res) => {
    try {
      const result = await calling.linkVpsWhatsApp({
        method: req.body?.method || 'pairing',
        phone: req.body?.phone || ''
      });
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // ---------------- VOICE CALL OTP (REPLACES TEXT/EMAIL OTP WITH WHATSAPP VOICE CALL) ----------------

  app.post('/api/otp/call', async (req, res) => {
    try {
      const result = await calling.triggerVoiceCallOtp({
        phone: req.body?.phone || '',
        email: req.body?.email || '',
        purpose: req.body?.purpose || 'login verification',
        customCode: req.body?.code || '',
        simulate: Boolean(req.body?.simulate)
      });
      res.json({ success: true, otpCall: result });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  app.post('/api/otp/verify', (req, res) => {
    const result = calling.verifyVoiceCallOtp({
      phone: req.body?.phone || '',
      code: req.body?.code || ''
    });
    if (!result.valid) {
      res.status(400).json({ success: false, verified: false, error: result.error });
      return;
    }
    res.json({ success: true, verified: true, phone: result.phone, email: result.email });
  });

  // ---------------- LIVE CALLS & ACTIONS ----------------

  app.get('/api/calls', (_req, res) => {
    res.json({
      success: true,
      ...calling.getCallsSnapshot(),
      wa: calling.getStatus()
    });
  });

  app.get('/api/calls/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const send = (evt) => {
      res.write(`event: ${evt.type}\n`);
      res.write(`data: ${JSON.stringify(evt)}\n\n`);
    };

    send({
      type: 'snapshot',
      timestamp: new Date().toISOString(),
      payload: {
        wa: calling.getStatus(),
        config: calling.getSafeConfig(),
        ...calling.getCallsSnapshot()
      }
    });

    const onEvent = (evt) => send(evt);
    calling.on('event', onEvent);

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      calling.off('event', onEvent);
    });
  });

  // Take / Accept ringing call
  app.post('/api/calls/:callId/accept', async (req, res) => {
    try {
      const record = await calling.acceptCall(req.params.callId, {
        speakText: req.body?.speakText || '',
        useAi: req.body?.useAi !== false,
        video: Boolean(req.body?.video)
      });
      res.json({ success: true, call: record });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Reject ringing call (+ optional OpenRouter WhatsApp follow-up reply)
  app.post('/api/calls/:callId/reject', async (req, res) => {
    try {
      const record = await calling.rejectCall(req.params.callId, {
        sendReply: req.body?.sendReply !== false,
        customReply: req.body?.customReply || '',
        useAi: req.body?.useAi !== false,
        reason: req.body?.reason || 'declined'
      });
      res.json({ success: true, call: record });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Speak text or OpenRouter AI response live into active call
  app.post('/api/calls/:callId/speak', async (req, res) => {
    try {
      const spoken = await calling.speakInCall(req.params.callId, {
        text: req.body?.text || '',
        aiPrompt: req.body?.aiPrompt || ''
      });
      res.json({ success: true, spoken });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Two-way AI Voice Call turn on an active WhatsApp call (caller audio/text -> AI speaks back slowly)
  app.post('/api/calls/:callId/turn', async (req, res) => {
    try {
      const turn = await calling.handleAiVoiceTurn(req.params.callId, {
        text: req.body?.text || '',
        audioBase64: req.body?.audioBase64 || '',
        callerName: req.body?.callerName || '',
        returnAudio: req.body?.returnAudio !== false
      });
      if (!turn.ok) {
        res.status(400).json({ success: false, error: turn.error, turn });
        return;
      }
      res.json({ success: true, ...turn });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Toggle live two-way AI listening on an active WhatsApp call
  app.post('/api/calls/:callId/ai-mode', (req, res) => {
    try {
      const record = calling.setCallAiMode(req.params.callId, Boolean(req.body?.enabled));
      res.json({ success: true, call: record });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Interactive Desktop Mic AI Call ("I speak -> hear AI speak back slowly")
  app.post('/api/calls/ai-talk', async (req, res) => {
    try {
      const turn = await calling.handleAiVoiceTurn(req.body?.sessionId || 'desktop_mic', {
        text: req.body?.text || '',
        audioBase64: req.body?.audioBase64 || '',
        callerName: req.body?.callerName || '',
        returnAudio: true
      });
      if (!turn.ok) {
        res.status(400).json({ success: false, error: turn.error, turn });
        return;
      }
      res.json({ success: true, ...turn });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  app.post('/api/calls/ai-talk/reset', (req, res) => {
    calling.clearMicSession(req.body?.sessionId || 'desktop_mic');
    res.json({ success: true });
  });

  // Mute / Unmute active call
  app.post('/api/calls/:callId/mute', async (req, res) => {
    try {
      const record = await calling.muteCall(req.params.callId, Boolean(req.body?.muted));
      res.json({ success: true, call: record });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Hangup active call
  app.post('/api/calls/:callId/hangup', async (req, res) => {
    try {
      const record = await calling.hangupCall(req.params.callId);
      res.json({ success: true, call: record });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Place outbound WhatsApp call / call-back
  app.post('/api/calls/place', async (req, res) => {
    try {
      const record = await calling.placeCall(req.body?.phone, {
        video: Boolean(req.body?.video),
        speakText: req.body?.speakText || '',
        useAi: req.body?.useAi !== false
      });
      res.json({ success: true, call: record });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Simulate an incoming call locally for testing Take / Reject / OpenRouter AI / TTS
  app.post('/api/calls/simulate', async (req, res) => {
    try {
      const record = await calling.simulateIncomingCall({
        phone: req.body?.phone || '+919876543210',
        name: req.body?.name || 'Local Test Caller',
        isVideo: Boolean(req.body?.isVideo)
      });
      res.json({ success: true, call: record });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  return { app, calling };
}

// Start standalone local server when invoked directly
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const PORT = parseInt(process.env.PORT || '3200', 10);
  const { app, calling } = createCallingApp();

  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log('==========================================================');
    console.log(`Whape Baileys Calling Backend (LOCAL ONLY)`);
    console.log(`Test Console : http://localhost:${PORT}`);
    console.log(`SSE Events   : http://localhost:${PORT}/api/calls/events`);
    console.log(`Health Check : http://localhost:${PORT}/health`);
    console.log('==========================================================');

    // Pre-warm local on-device Whisper STT so incoming WhatsApp caller voice transcribes instantly
    warmupLocalWhisper().catch(() => {});

    // Auto-resume saved local WhatsApp session on startup so you don't have to re-pair
    if (fs.existsSync(path.join(ROOT_DIR, 'wa-session', 'creds.json'))) {
      calling.connect().catch((err) => {
        console.warn('[CALLING-WA] Auto-resume failed:', err.message);
      });
    }
  });

  const shutdown = async () => {
    await calling.disconnect(false).catch(() => {});
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
