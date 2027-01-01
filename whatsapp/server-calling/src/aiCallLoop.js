/**
 * Real-Time Voice Activity Detection (VAD) Loop for Live WhatsApp Calls
 * Subscribes to `call.receiver.subscribe(call.peer)` (s16le, mono, 16 kHz PCM),
 * detects when the caller starts and finishes speaking, ignores AI self-echo while speaking,
 * and emits complete speech utterances for STT + OpenRouter AI + slow TTS reply.
 */

import { EventEmitter } from 'node:events';
import { SAMPLE_RATE } from 'baileys-voip';

export function computePcmRms(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 2) return 0;
  const samples = Math.floor(buf.length / 2);
  let sumSq = 0;
  for (let i = 0; i < samples; i++) {
    const s = buf.readInt16LE(i * 2) / 32768;
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / samples);
}

export class AiCallVoiceLoop extends EventEmitter {
  constructor({
    sampleRate = SAMPLE_RATE || 16000,
    speechThreshold = 0.013,
    minSpeechMs = 300,
    silenceEndMs = 750,
    maxUtteranceMs = 10000
  } = {}) {
    super();
    this.sampleRate = sampleRate;
    this.speechThreshold = speechThreshold;
    this.minSpeechMs = minSpeechMs;
    this.silenceEndMs = silenceEndMs;
    this.maxUtteranceMs = maxUtteranceMs;

    this.enabled = true;
    this.aiSpeakingUntil = 0;
    this.inSpeech = false;
    this.chunks = [];
    this.bufferedBytes = 0;
    this.consecutiveSpeechMs = 0;
    this.silenceMs = 0;
    this.stream = null;
  }

  /**
   * Call this whenever the AI starts speaking into the call so VAD ignores self-echo.
   */
  markAiSpeaking(durationMs = 2000) {
    const until = Date.now() + Math.max(800, Number(durationMs) || 2000) + 400;
    if (until > this.aiSpeakingUntil) {
      this.aiSpeakingUntil = until;
    }
    this.resetBuffer();
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    if (!this.enabled) this.resetBuffer();
  }

  resetBuffer() {
    this.inSpeech = false;
    this.chunks = [];
    this.bufferedBytes = 0;
    this.consecutiveSpeechMs = 0;
    this.silenceMs = 0;
  }

  /**
   * Attach to a live `baileys-voip` Call receiver readable stream.
   * IMPORTANT: Call `subscribe()` with NO jid so it binds to the `FEED` symbol and stays attached
   * even when an outgoing call's `call.peer` switches from user JID to answering device JID.
   */
  attachToCall(call) {
    if (!call?.receiver?.subscribe) return;
    try {
      const stream = call.receiver.subscribe();
      this.stream = stream;
      stream.on('data', (chunk) => {
        if (Buffer.isBuffer(chunk)) {
          this.pushPcmChunk(chunk);
        } else if (chunk instanceof Uint8Array) {
          this.pushPcmChunk(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength));
        }
      });
      stream.on('error', (err) => {
        this.emit('error', err);
      });
      stream.on('end', () => {
        this.flush();
      });
    } catch (err) {
      this.emit('error', err);
    }
  }

  /**
   * Feed a raw s16le mono 16 kHz PCM chunk into the VAD detector.
   */
  pushPcmChunk(chunk) {
    if (!this.enabled || !chunk?.length) return;
    if (Date.now() < this.aiSpeakingUntil) return;

    const frameMs = (chunk.length / 2 / this.sampleRate) * 1000;
    const rms = computePcmRms(chunk);
    const isVoice = rms >= this.speechThreshold;

    if (isVoice) {
      this.silenceMs = 0;
      this.consecutiveSpeechMs += frameMs;
      if (!this.inSpeech && this.consecutiveSpeechMs >= 110) {
        this.inSpeech = true;
        this.emit('speech_start');
      }
      if (this.inSpeech) {
        this.chunks.push(chunk);
        this.bufferedBytes += chunk.length;
      }
    } else if (this.inSpeech) {
      this.chunks.push(chunk);
      this.bufferedBytes += chunk.length;
      this.silenceMs += frameMs;
      if (this.silenceMs >= this.silenceEndMs) {
        this.flush();
        return;
      }
    } else {
      this.consecutiveSpeechMs = 0;
    }

    const totalMs = (this.bufferedBytes / 2 / this.sampleRate) * 1000;
    if (this.inSpeech && totalMs >= this.maxUtteranceMs) {
      this.flush();
    }
  }

  flush() {
    if (!this.inSpeech || this.chunks.length === 0) {
      this.resetBuffer();
      return;
    }
    const pcm = Buffer.concat(this.chunks);
    const durationMs = Math.round((pcm.length / 2 / this.sampleRate) * 1000);
    this.resetBuffer();

    if (durationMs >= this.minSpeechMs) {
      this.emit('utterance', { pcm, durationMs });
    }
  }

  destroy() {
    this.enabled = false;
    this.resetBuffer();
    if (this.stream && typeof this.stream.destroy === 'function') {
      try {
        this.stream.destroy();
      } catch { /* ignore */ }
    }
    this.stream = null;
  }
}
