import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { CallingBackend } from '../src/callManager.js';
import { createCallingApp } from '../src/server.js';
import { synthesizeSpeechPCM, createPcmAudioResource, ContinuousCallAudioStream, generateTonePCM, pcmToWavBuffer } from '../src/tts.js';
import { parseApiKeys, maskApiKey } from '../src/openrouter.js';

function makeTempBackend() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whape-calling-test-'));
  return new CallingBackend({
    sessionDir: path.join(dir, 'wa-session'),
    configFile: path.join(dir, 'calling-config.json'),
    env: {
      DEFAULT_CALL_MODE: 'manual',
      BUSINESS_NAME: 'Whape Test Clinic'
    }
  });
}

test('OpenRouter key parsing and secret masking', () => {
  const keys = parseApiKeys('sk-or-v1-abcdef1234567890', 'sk-or-v1-9999888877776666, sk-or-v1-abcdef1234567890');
  assert.equal(keys.length, 2);
  const masked = maskApiKey(keys[0]);
  assert.ok(masked.includes('••••'));
  assert.ok(!masked.includes('abcdef1234'));
});

test('Local TTS synthesizes valid 16kHz s16le PCM & baileys-voip AudioResource', async () => {
  const tts = await synthesizeSpeechPCM('Hello from Whape local Baileys calling.');
  assert.ok(Buffer.isBuffer(tts.pcm));
  assert.ok(tts.pcm.length > 3200, `expected non-trivial PCM buffer, got ${tts.pcm.length} bytes`);
  assert.ok(tts.durationMs > 100);
  const resource = createPcmAudioResource(tts.pcm, { test: true });
  assert.ok(resource);
  resource.destroy();

  const tone = generateTonePCM({ durationMs: 300 });
  assert.equal(tone.length, Math.floor((16000 * 300) / 1000) * 2);
});

test('Manual call lifecycle: simulate incoming -> accept (take call) -> speak -> mute -> hangup', async () => {
  const backend = makeTempBackend();
  const { app } = createCallingApp(backend);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Simulate incoming call
    const simRes = await fetch(`${base}/api/calls/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+919876543210', name: 'Aarav' })
    }).then((r) => r.json());
    assert.equal(simRes.success, true);
    assert.equal(simRes.call.status, 'ringing');
    const callId = simRes.call.id;

    // 2. Verify it appears in ringing list
    const list1 = await fetch(`${base}/api/calls`).then((r) => r.json());
    assert.equal(list1.ringing.length, 1);
    assert.equal(list1.ringing[0].id, callId);

    // 3. Accept / Take the call
    const accRes = await fetch(`${base}/api/calls/${callId}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ useAi: true })
    }).then((r) => r.json());
    assert.equal(accRes.success, true);
    assert.equal(accRes.call.status, 'active');
    assert.ok(accRes.call.lastSpoken?.text.includes('Whape Test Clinic'));

    // 4. Speak mid-call
    const spkRes = await fetch(`${base}/api/calls/${callId}/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Your appointment is confirmed for 4 PM.' })
    }).then((r) => r.json());
    assert.equal(spkRes.success, true);
    assert.equal(spkRes.spoken.text, 'Your appointment is confirmed for 4 PM.');

    // 5. Mute & Hangup
    const muteRes = await fetch(`${base}/api/calls/${callId}/mute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ muted: true })
    }).then((r) => r.json());
    assert.equal(muteRes.call.muted, true);

    const endRes = await fetch(`${base}/api/calls/${callId}/hangup`, { method: 'POST' }).then((r) => r.json());
    assert.equal(endRes.success, true);
    assert.equal(endRes.call.status, 'ended');

    const list2 = await fetch(`${base}/api/calls`).then((r) => r.json());
    assert.equal(list2.active.length, 0);
    assert.equal(list2.history[0].status, 'ended');
  } finally {
    server.close();
  }
});

test('Auto-reject mode automatically declines call and crafts follow-up WhatsApp reply', async () => {
  const backend = makeTempBackend();
  const { app } = createCallingApp(backend);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const cfgRes = await fetch(`${base}/api/calls/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'auto_reject',
        autoReplyOnReject: true,
        defaultRejectMessage: 'Sorry we missed your call — reply here on WhatsApp!'
      })
    }).then((r) => r.json());
    assert.equal(cfgRes.config.mode, 'auto_reject');

    const simRes = await fetch(`${base}/api/calls/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+919111222333', name: 'Priya' })
    }).then((r) => r.json());
    assert.equal(simRes.success, true);

    const calls = await fetch(`${base}/api/calls`).then((r) => r.json());
    assert.equal(calls.ringing.length, 0);
    assert.equal(calls.history[0].status, 'rejected');
    assert.equal(calls.history[0].rejectReply.sent, true);
    assert.ok(calls.history[0].rejectReply.text.length > 5);
  } finally {
    server.close();
  }
});

test('Voice Call OTP generates 6-digit spoken OTP, synthesizes PCM, and verifies correctly', async () => {
  const backend = makeTempBackend();
  const { app } = createCallingApp(backend);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. VPS account info is exposed cleanly
    const vpsRes = await fetch(`${base}/api/vps/info`).then((r) => r.json());
    assert.equal(vpsRes.success, true);
    assert.equal(vpsRes.vps.email, 'sarangwalle@gmail.com');
    assert.equal(vpsRes.vps.connectedPhone, '+27631380530');

    // 2. Trigger Voice Call OTP
    const otpRes = await fetch(`${base}/api/otp/call`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+27631380530', email: 'sarangwalle@gmail.com', simulate: true })
    }).then((r) => r.json());
    assert.equal(otpRes.success, true);
    assert.equal(otpRes.otpCall.phone, '+27631380530');
    assert.match(otpRes.otpCall.previewCode, /^\d{6}$/);
    assert.ok(otpRes.otpCall.ttsDurationMs > 500);

    // 3. Wrong code is rejected
    const badRes = await fetch(`${base}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+27631380530', code: '000000' })
    }).then((r) => r.json());
    assert.equal(badRes.verified, false);

    // 4. Correct spoken OTP verifies cleanly
    const goodRes = await fetch(`${base}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+27631380530', code: otpRes.otpCall.previewCode })
    }).then((r) => r.json());
    assert.equal(goodRes.success, true);
    assert.equal(goodRes.verified, true);
  } finally {
    server.close();
  }
});

test('Slow TTS rate makes speech slower & two-way AI call returns playable WAV audio', async () => {
  // 1. Verify slower rate (115 WPM) produces noticeably longer audio than fast rate (195 WPM)
  const sample = 'Hello, welcome to Whape. How can I help you today?';
  const slow = await synthesizeSpeechPCM(sample, { rate: 115 });
  const fast = await synthesizeSpeechPCM(sample, { rate: 195 });
  assert.equal(slow.rate, 115);
  assert.equal(fast.rate, 195);
  if (slow.engine === 'macos-say' && fast.engine === 'macos-say') {
    assert.ok(
      slow.durationMs > fast.durationMs,
      `expected slow (${slow.durationMs}ms) > fast (${fast.durationMs}ms)`
    );
  }

  // 2. Verify two-way AI voice turn endpoint returns AI reply + WAV audio + rolling transcript
  const backend = makeTempBackend();
  const { app } = createCallingApp(backend);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const cfg = await fetch(`${base}/api/calls/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttsRate: 125 })
    }).then((r) => r.json());
    assert.equal(cfg.config.ttsRate, 125);

    const turnRes = await fetch(`${base}/api/calls/ai-talk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hi, what are your prices?' })
    }).then((r) => r.json());
    assert.equal(turnRes.success, true);
    assert.equal(turnRes.heard, 'Hi, what are your prices?');
    assert.ok(turnRes.reply.length > 10);
    assert.equal(turnRes.tts.rate, 125);
    assert.ok(turnRes.audioWavBase64 && turnRes.audioWavBase64.length > 100);
    assert.equal(turnRes.transcript.length, 2);
  } finally {
    server.close();
  }
});

test('ContinuousCallAudioStream keeps emitting 60ms RTP frames after speech ends (no Reconnecting)', async () => {
  const keepAlive = new ContinuousCallAudioStream();
  const resource = keepAlive.createResource({ test: true });
  try {
    // Enqueue 120ms of tone PCM, wait 260ms, and confirm resource stays active (never ended)
    keepAlive.enqueuePcm(generateTonePCM({ durationMs: 120 }));
    await new Promise((r) => setTimeout(r, 260));
    assert.equal(resource.ended, false);
    assert.equal(resource.readable, true);
    let readFrames = 0;
    while (resource.read()) readFrames++;
    assert.ok(readFrames >= 4, `expected >= 4 continuous 60ms frames, got ${readFrames}`);
    // Wait another 140ms — silence keep-alive frames must still keep arriving
    await new Promise((r) => setTimeout(r, 140));
    assert.equal(resource.ended, false);
    assert.ok(resource.read(), 'expected keep-alive silence frame after speech ended');
  } finally {
    keepAlive.destroy();
    resource.destroy();
  }
});

test('Local on-device Whisper STT transcribes spoken WAV audio & feeds AI turn without API credits', async () => {
  const backend = makeTempBackend();
  const { app } = createCallingApp(backend);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const tts = await synthesizeSpeechPCM('Hello, what are your prices today?', { rate: 140 });
    const wavB64 = pcmToWavBuffer(tts.pcm).toString('base64');

    const sttRes = await fetch(`${base}/api/stt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64: wavB64 })
    }).then((r) => r.json());
    assert.equal(sttRes.success, true);
    assert.equal(sttRes.provider, 'local-whisper');
    assert.match(sttRes.text.toLowerCase(), /price/);

    // Full end-to-end audio-in -> Whisper STT -> AI reply -> slow WAV audio-out
    const turnRes = await fetch(`${base}/api/calls/ai-talk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64: wavB64 })
    }).then((r) => r.json());
    assert.equal(turnRes.success, true);
    assert.equal(turnRes.sttProvider, 'local-whisper');
    assert.match(turnRes.heard.toLowerCase(), /price/);
    assert.ok(turnRes.reply.length > 10);
    assert.ok(turnRes.audioWavBase64.length > 100);
  } finally {
    server.close();
  }
});
