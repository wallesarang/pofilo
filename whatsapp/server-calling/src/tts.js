/**
 * Local 16 kHz Mono s16le PCM Speech Synthesizer for baileys-voip
 * - On macOS: uses native `/usr/bin/say -r <rate>` + `/usr/bin/afconvert` (zero FFmpeg dependency!)
 * - Default rate is 135 WPM (calm, clear, slower phone cadence instead of fast 185+ WPM default).
 * - Includes `pcmToWavBuffer` so synthesized audio can also play directly in the browser or be sent to STT.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable, PassThrough } from 'node:stream';
import { createAudioResource, StreamType, SAMPLE_RATE, FRAME_MS, FRAME_SAMPLES } from 'baileys-voip';

const execFileAsync = promisify(execFile);

export const DEFAULT_TTS_RATE = 135; // Words per minute (slow, calm, phone-clear)
export const MIN_TTS_RATE = 95;
export const MAX_TTS_RATE = 200;

export function clampTtsRate(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return DEFAULT_TTS_RATE;
  return Math.max(MIN_TTS_RATE, Math.min(MAX_TTS_RATE, Math.round(n)));
}

/**
 * Parses a standard RIFF WAVE buffer and returns the raw PCM bytes inside the `data` chunk.
 */
export function extractWavPcm(wavBuf) {
  if (!Buffer.isBuffer(wavBuf) || wavBuf.length < 44) {
    throw new Error('Invalid WAV buffer');
  }
  if (wavBuf.toString('ascii', 0, 4) !== 'RIFF' || wavBuf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Not a RIFF/WAVE file');
  }
  let offset = 12;
  while (offset + 8 <= wavBuf.length) {
    const chunkId = wavBuf.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    if (chunkId === 'data') {
      return wavBuf.subarray(dataStart, Math.min(wavBuf.length, dataStart + chunkSize));
    }
    offset = dataStart + chunkSize + (chunkSize % 2);
  }
  return wavBuf.subarray(44);
}

/**
 * Wraps raw s16le mono PCM bytes into a standard 44-byte RIFF WAVE buffer.
 */
export function pcmToWavBuffer(pcmBuffer, sampleRate = SAMPLE_RATE || 16000) {
  const dataLen = pcmBuffer.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataLen, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataLen, 40);
  return Buffer.concat([header, pcmBuffer]);
}

/**
 * Generates a gentle pure-JS s16le mono 16 kHz chime PCM buffer (fallback if TTS unavailable).
 */
export function generateTonePCM({ durationMs = 600, freqHz = 523.25, sampleRate = SAMPLE_RATE || 16000 } = {}) {
  const totalSamples = Math.floor((sampleRate * durationMs) / 1000);
  const buf = Buffer.alloc(totalSamples * 2);
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const envelope = Math.min(1, i / 400) * Math.min(1, (totalSamples - i) / 800);
    const sample = Math.sin(2 * Math.PI * freqHz * t) * 0.28 * envelope;
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sample * 32767))), i * 2);
  }
  return buf;
}

/**
 * Synthesizes `text` into raw s16le mono 16 kHz PCM suitable for `baileys-voip` StreamType.Raw.
 * Uses slower default speaking rate (135 WPM) so voice calls sound calm and easy to understand.
 */
export async function synthesizeSpeechPCM(text, { voice = 'Samantha', rate = DEFAULT_TTS_RATE } = {}) {
  const cleanText = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 800);
  const speechRate = clampTtsRate(rate);
  if (!cleanText) {
    return { pcm: generateTonePCM(), engine: 'tone', rate: speechRate, durationMs: 600 };
  }

  if (process.platform === 'darwin') {
    const id = crypto.randomBytes(6).toString('hex');
    const aiffPath = path.join(os.tmpdir(), `whape-call-${id}.aiff`);
    const wavPath = path.join(os.tmpdir(), `whape-call-${id}.wav`);
    try {
      await execFileAsync(
        '/usr/bin/say',
        ['-v', voice || 'Samantha', '-r', String(speechRate), '-o', aiffPath, cleanText],
        { timeout: 20000 }
      );
      await execFileAsync(
        '/usr/bin/afconvert',
        ['-f', 'WAVE', '-d', `LEI16@${SAMPLE_RATE || 16000}`, '-c', '1', aiffPath, wavPath],
        { timeout: 15000 }
      );
      const wavBuf = await fs.readFile(wavPath);
      const pcm = Buffer.from(extractWavPcm(wavBuf));
      const durationMs = Math.round((pcm.length / 2 / (SAMPLE_RATE || 16000)) * 1000);
      return {
        pcm,
        engine: 'macos-say',
        voice: voice || 'Samantha',
        rate: speechRate,
        durationMs
      };
    } catch (err) {
      console.warn('[TTS] macOS say/afconvert fallback:', err.message);
    } finally {
      await fs.unlink(aiffPath).catch(() => {});
      await fs.unlink(wavPath).catch(() => {});
    }
  }

  const pcm = generateTonePCM({ durationMs: 700 });
  return { pcm, engine: 'tone-fallback', rate: speechRate, durationMs: 700 };
}

/**
 * Wraps raw 16 kHz mono s16le PCM into a `baileys-voip` AudioResource (no FFmpeg needed).
 */
export function createPcmAudioResource(pcmBuffer, metadata = {}) {
  const stream = Readable.from([pcmBuffer]);
  return createAudioResource(stream, {
    inputType: StreamType.Raw,
    metadata
  });
}

/**
 * Continuous 60 ms keep-alive PCM stream for live WhatsApp calls.
 * Prevents `AudioPlayer` from going Idle after speech finishes (which stops RTP packets
 * and causes WhatsApp mobile to show "Reconnecting...").
 * Emits queued speech PCM immediately with < 120 ms latency, and emits quiet silence frames
 * whenever nothing is speaking so the VoIP media relay stays rock-solid Active.
 */
export class ContinuousCallAudioStream {
  constructor() {
    this.frameBytes = (FRAME_SAMPLES || 960) * 2; // 1920 bytes = 60 ms @ 16 kHz s16le mono
    this.silenceFrame = Buffer.alloc(this.frameBytes);
    this.stream = new PassThrough();
    this.queue = [];
    this.offset = 0;
    this.closed = false;
    this.timer = null;

    // Seed 2 initial frames so AudioPlayer enters Playing immediately on play()
    this.stream.write(this.silenceFrame);
    this.stream.write(this.silenceFrame);

    this.nextTick = performance.now() + (FRAME_MS || 60);
    this.schedule();
  }

  createResource(metadata = {}) {
    return createAudioResource(this.stream, {
      inputType: StreamType.Raw,
      metadata
    });
  }

  /**
   * Queue raw 16 kHz s16le mono PCM speech to be played immediately on the next 60 ms frame.
   */
  enqueuePcm(pcmBuffer, { interrupt = false } = {}) {
    if (this.closed || !Buffer.isBuffer(pcmBuffer) || pcmBuffer.length === 0) return;
    if (interrupt) {
      this.queue = [];
      this.offset = 0;
    }
    // Pad tail to exact 60 ms boundary so frames stay aligned
    const rem = pcmBuffer.length % this.frameBytes;
    if (rem !== 0) {
      const padded = Buffer.alloc(pcmBuffer.length + (this.frameBytes - rem));
      pcmBuffer.copy(padded);
      this.queue.push(padded);
    } else {
      this.queue.push(pcmBuffer);
    }
  }

  nextFrame() {
    if (this.queue.length === 0) {
      return this.silenceFrame;
    }
    const head = this.queue[0];
    const end = this.offset + this.frameBytes;
    const slice = head.subarray(this.offset, Math.min(end, head.length));
    this.offset = end;
    if (this.offset >= head.length) {
      this.queue.shift();
      this.offset = 0;
    }
    if (slice.length === this.frameBytes) return slice;
    const out = Buffer.alloc(this.frameBytes);
    slice.copy(out);
    return out;
  }

  schedule() {
    if (this.closed) return;
    const delay = Math.max(5, Math.round(this.nextTick - performance.now()));
    this.timer = setTimeout(() => {
      if (this.closed) return;
      try {
        this.stream.write(this.nextFrame());
      } catch {
        this.destroy();
        return;
      }
      const step = FRAME_MS || 60;
      this.nextTick += step;
      const now = performance.now();
      if (now - this.nextTick > step * 3) {
        this.nextTick = now + step;
      }
      this.schedule();
    }, delay);
  }

  destroy() {
    if (this.closed) return;
    this.closed = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.queue = [];
    this.offset = 0;
    try {
      this.stream.end();
      this.stream.destroy();
    } catch { /* ignore */ }
  }
}
