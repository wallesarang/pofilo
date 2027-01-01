/**
 * Instant Speech-to-Text (STT) for Two-Way AI Calling
 * Priority:
 *  1. Groq Whisper (`whisper-large-v3-turbo`) when GROQ_API_KEY is set (~250ms)
 *  2. OpenAI Whisper (`whisper-1`) when OPENAI_API_KEY is set
 *  3. Local On-Device Whisper (`Xenova/whisper-tiny.en` via @xenova/transformers) — 100% FREE, ~1s, zero API keys!
 *  4. OpenRouter Audio Input fallback
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractWavPcm } from './tts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_DIR = path.resolve(__dirname, '..', '.whisper-cache');

const OPENROUTER_AUDIO_MODELS = [
  'google/gemini-2.0-flash-001',
  'google/gemini-2.5-flash',
  'openai/gpt-4o-audio-preview'
];

let localAsrPromise = null;
let localAsrReady = false;

export function isLocalWhisperReady() {
  return localAsrReady;
}

export async function warmupLocalWhisper() {
  if (!localAsrPromise) {
    localAsrPromise = (async () => {
      const { pipeline, env } = await import('@xenova/transformers');
      env.cacheDir = CACHE_DIR;
      const asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
        quantized: true
      });
      localAsrReady = true;
      console.log('[STT] Local on-device Whisper (Xenova/whisper-tiny.en) ready');
      return asr;
    })().catch((err) => {
      localAsrPromise = null;
      console.warn('[STT] Local Whisper load failed:', err.message);
      return null;
    });
  }
  return localAsrPromise;
}

function cleanTranscriptText(raw = '') {
  const s = String(raw || '')
    .replace(/\[(?:BLANK_AUDIO|SILENCE|MUSIC|NOISE|INAUDIBLE|APPLAUSE|LAUGHTER)\]/gi, '')
    .replace(/\((?:music|silence|applause|laughter|background noise|inaudible|sighs|coughing)\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Filter single punctuation or hallucinated empty markers
  if (!s || /^[^a-zA-Z0-9]+$/.test(s)) return '';
  return s;
}

export async function transcribeWithLocalWhisper(wavBuffer) {
  const asr = await warmupLocalWhisper();
  if (!asr) {
    return { ok: false, text: '', provider: 'local-whisper', error: 'Local Whisper unavailable' };
  }
  try {
    const pcm = Buffer.isBuffer(wavBuffer) && wavBuffer.length >= 44 && wavBuffer.toString('ascii', 0, 4) === 'RIFF'
      ? extractWavPcm(wavBuffer)
      : wavBuffer;
    const sampleCount = Math.floor(pcm.length / 2);
    if (sampleCount < 1600) {
      return { ok: false, text: '', provider: 'local-whisper', error: 'Audio too short' };
    }
    const float32 = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      float32[i] = pcm.readInt16LE(i * 2) / 32768;
    }
    const started = Date.now();
    const out = await asr(float32);
    const cleaned = cleanTranscriptText(out?.text || '');
    if (!cleaned) {
      return { ok: false, text: '', provider: 'local-whisper', error: 'No speech recognized' };
    }
    return {
      ok: true,
      text: cleaned,
      provider: 'local-whisper',
      model: 'Xenova/whisper-tiny.en',
      latencyMs: Date.now() - started
    };
  } catch (err) {
    return { ok: false, text: '', provider: 'local-whisper', error: err?.message || String(err) };
  }
}

async function transcribeWithWhisperEndpoint(url, apiKey, model, wavBuffer) {
  const form = new FormData();
  const blob = new Blob([wavBuffer], { type: 'audio/wav' });
  form.append('file', blob, 'caller.wav');
  form.append('model', model);
  form.append('response_format', 'json');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: controller.signal
    });
    clearTimeout(timer);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
    }
    const text = cleanTranscriptText(data?.text || '');
    if (!text) return { ok: false, error: 'Empty transcription' };
    return { ok: true, text, model };
  } catch (err) {
    clearTimeout(timer);
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function transcribeAudioWav(
  wavBuffer,
  { groqApiKey = '', openaiApiKey = '', openrouterApiKeys = [] } = {}
) {
  if (!Buffer.isBuffer(wavBuffer) || wavBuffer.length < 64) {
    return { ok: false, text: '', provider: 'none', error: 'Audio buffer too short' };
  }

  // 1. Groq Whisper (fastest if key present)
  if (groqApiKey) {
    const r = await transcribeWithWhisperEndpoint(
      'https://api.groq.com/openai/v1/audio/transcriptions',
      groqApiKey,
      'whisper-large-v3-turbo',
      wavBuffer
    );
    if (r.ok) return { ...r, provider: 'groq-whisper' };
  }

  // 2. OpenAI Whisper
  if (openaiApiKey) {
    const r = await transcribeWithWhisperEndpoint(
      'https://api.openai.com/openai/v1/audio/transcriptions',
      openaiApiKey,
      'whisper-1',
      wavBuffer
    );
    if (r.ok) return { ...r, provider: 'openai-whisper' };
  }

  // 3. Local On-Device Whisper (100% free, instant, works with zero API credits!)
  const localRes = await transcribeWithLocalWhisper(wavBuffer);
  if (localRes.ok && localRes.text) {
    return localRes;
  }

  // 4. OpenRouter Audio fallback
  const keys = Array.isArray(openrouterApiKeys) ? openrouterApiKeys.filter(Boolean) : [];
  if (keys.length > 0) {
    const base64Audio = wavBuffer.toString('base64');
    let lastErr = localRes.error || 'OpenRouter audio transcription failed';

    for (const apiKey of keys) {
      for (const model of OPENROUTER_AUDIO_MODELS) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 18000);
        try {
          const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              'HTTP-Referer': 'http://localhost:3200',
              'X-Title': 'Whape Baileys Calling STT'
            },
            body: JSON.stringify({
              model,
              max_tokens: 120,
              temperature: 0,
              messages: [
                {
                  role: 'user',
                  content: [
                    {
                      type: 'text',
                      text: 'Transcribe the exact words spoken in this phone call audio. Return ONLY the plain transcript text. If only silence or noise, return EMPTY.'
                    },
                    {
                      type: 'input_audio',
                      input_audio: {
                        data: base64Audio,
                        format: 'wav'
                      }
                    }
                  ]
                }
              ]
            }),
            signal: controller.signal
          });
          clearTimeout(timer);
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            lastErr = data?.error?.message || `HTTP ${res.status} (${model})`;
            if (res.status === 401 || res.status === 402 || res.status === 403) break;
            continue;
          }
          const txt = cleanTranscriptText(data?.choices?.[0]?.message?.content || '');
          if (txt && txt.toUpperCase() !== 'EMPTY') {
            return { ok: true, text: txt, provider: 'openrouter-audio', model: data?.model || model };
          }
        } catch (err) {
          clearTimeout(timer);
          lastErr = err?.message || String(err);
        }
      }
    }
    return { ok: false, text: '', provider: 'openrouter-audio', error: lastErr };
  }

  return localRes;
}
