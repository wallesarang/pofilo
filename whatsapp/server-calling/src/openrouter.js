/**
 * OpenRouter AI Call Engine
 * Uses user's OpenRouter API key(s) with automatic multi-key & model failover
 * to generate spoken voice greetings (when taking a call) and smart WhatsApp
 * follow-up replies (when rejecting or missing a call).
 */

const DEFAULT_FALLBACK_MODELS = [
  'openrouter/free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemma-3-27b-it:free',
  'qwen/qwen3-4b:free',
  'openai/gpt-4o-mini'
];

export function parseApiKeys(singleKey = '', multiKeys = '') {
  const raw = [singleKey, multiKeys]
    .filter(Boolean)
    .join(',')
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set(raw)];
}

export function maskApiKey(key = '') {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 10) return '••••••••';
  return `${s.slice(0, 6)}••••${s.slice(-4)}`;
}

export async function callOpenRouter({
  apiKeys = [],
  model = 'openai/gpt-4o-mini',
  systemPrompt = '',
  userPrompt = '',
  maxTokens = 120,
  timeoutMs = 15000
}) {
  const keys = Array.isArray(apiKeys) ? apiKeys.filter(Boolean) : parseApiKeys(apiKeys);
  if (keys.length === 0) {
    return {
      ok: false,
      error: 'No OpenRouter API key configured',
      provider: 'fallback',
      model: '',
      text: ''
    };
  }

  const modelsToTry = [
    ...(model ? [model.trim()] : []),
    ...DEFAULT_FALLBACK_MODELS
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  const started = Date.now();
  let lastError = 'OpenRouter request failed';

  for (const apiKey of keys) {
    for (const mdl of modelsToTry) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            'HTTP-Referer': 'http://localhost:3200',
            'X-Title': 'Whape Baileys Calling'
          },
          body: JSON.stringify({
            model: mdl,
            max_tokens: maxTokens,
            temperature: 0.6,
            messages: [
              ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
              { role: 'user', content: userPrompt }
            ]
          }),
          signal: controller.signal
        });
        clearTimeout(timer);

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          lastError = data?.error?.message || `HTTP ${res.status} (${mdl})`;
          // On 401 invalid key, break inner model loop and try next API key
          if (res.status === 401 || res.status === 403) break;
          continue;
        }

        const text = String(data?.choices?.[0]?.message?.content || '')
          .replace(/[*_`#]+/g, '')
          .trim();
        if (text) {
          return {
            ok: true,
            provider: 'openrouter',
            model: data?.model || mdl,
            latencyMs: Date.now() - started,
            text
          };
        }
      } catch (err) {
        clearTimeout(timer);
        lastError = err?.name === 'AbortError' ? `Timeout (${mdl})` : err?.message || String(err);
      }
    }
  }

  return {
    ok: false,
    provider: 'fallback',
    model: '',
    latencyMs: Date.now() - started,
    error: lastError,
    text: ''
  };
}

export async function generateCallGreeting({
  callerName = '',
  callerPhone = '',
  isVideo = false,
  customPrompt = '',
  businessName = 'Whape Studio',
  systemPrompt = '',
  apiKeys = [],
  model = 'openai/gpt-4o-mini'
}) {
  const sys =
    systemPrompt ||
    `You are a friendly, clear phone receptionist for ${businessName}. Respond in 1 to 2 natural spoken sentences with no markdown, emojis, or symbols.`;

  const prompt = customPrompt
    ? customPrompt
    : `A caller${callerName ? ` named ${callerName}` : ''}${callerPhone ? ` (${callerPhone})` : ''} just called on WhatsApp (${isVideo ? 'video' : 'voice'} call) and we answered. Greet them warmly on behalf of ${businessName} and let them know how we can help.`;

  const ai = await callOpenRouter({
    apiKeys,
    model,
    systemPrompt: sys,
    userPrompt: prompt,
    maxTokens: 100
  });

  if (ai.ok && ai.text) {
    return ai;
  }

  const fallback = callerName
    ? `Hello ${callerName}, thank you for calling ${businessName}. Our team is connecting with you right now.`
    : `Hello, thank you for calling ${businessName}. Please stay on the line or send us a WhatsApp message and we will help you right away.`;

  return {
    ...ai,
    text: fallback
  };
}

export async function generateRejectReply({
  callerName = '',
  callerPhone = '',
  reason = 'busy',
  businessName = 'Whape Studio',
  systemPrompt = '',
  defaultRejectMessage = 'Sorry, we cannot take your call right now. Please reply here on WhatsApp and we will get back to you shortly!',
  apiKeys = [],
  model = 'openai/gpt-4o-mini'
}) {
  const sys =
    systemPrompt ||
    `You are a helpful WhatsApp assistant for ${businessName}. Write a brief, polite WhatsApp text reply (1-2 sentences) after declining an incoming phone call.`;

  const prompt = `We just declined an incoming WhatsApp call from ${callerName || callerPhone || 'a customer'} (reason: ${reason}). Write a short polite WhatsApp follow-up message asking how we can help via chat or when to call back.`;

  const ai = await callOpenRouter({
    apiKeys,
    model,
    systemPrompt: sys,
    userPrompt: prompt,
    maxTokens: 100
  });

  if (ai.ok && ai.text) {
    return ai;
  }

  return {
    ...ai,
    text: defaultRejectMessage
  };
}

/**
 * Multi-turn conversational AI call reply (Caller speaks -> AI hears -> AI speaks back).
 * Keeps replies short, warm, and natural for spoken voice playback.
 */
export async function generateConversationalReply({
  userText = '',
  history = [],
  callerName = '',
  businessName = 'Whape',
  systemPrompt = '',
  apiKeys = [],
  model = 'openrouter/free'
}) {
  const cleanUser = String(userText || '').trim();
  const keys = Array.isArray(apiKeys) ? apiKeys.filter(Boolean) : parseApiKeys(apiKeys);

  const sys =
    (systemPrompt ||
      `You are a calm, helpful live AI voice assistant for ${businessName}.`) +
    ' Speak naturally in 1 to 2 short clear sentences. Never use markdown, bullet points, emojis, or asterisks because your reply will be spoken aloud on a phone call.';

  const recentTurns = (Array.isArray(history) ? history : [])
    .slice(-8)
    .filter((t) => t?.text && (t.role === 'user' || t.role === 'assistant'))
    .map((t) => ({ role: t.role, content: String(t.text).slice(0, 400) }));

  if (keys.length > 0 && cleanUser) {
    const modelsToTry = [
      ...(model ? [model.trim()] : []),
      ...DEFAULT_FALLBACK_MODELS
    ].filter((v, i, arr) => v && arr.indexOf(v) === i);

    const started = Date.now();
    let lastError = 'OpenRouter request failed';

    for (const apiKey of keys) {
      for (const mdl of modelsToTry) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              'HTTP-Referer': 'http://localhost:3200',
              'X-Title': 'Whape Baileys AI Call'
            },
            body: JSON.stringify({
              model: mdl,
              max_tokens: 110,
              temperature: 0.6,
              messages: [
                { role: 'system', content: sys },
                ...recentTurns,
                { role: 'user', content: cleanUser }
              ]
            }),
            signal: controller.signal
          });
          clearTimeout(timer);
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            lastError = data?.error?.message || `HTTP ${res.status} (${mdl})`;
            if (res.status === 401 || res.status === 402 || res.status === 403) break;
            continue;
          }
          const text = String(data?.choices?.[0]?.message?.content || '')
            .replace(/[*_`#]+/g, '')
            .trim();
          if (text) {
            return {
              ok: true,
              provider: 'openrouter',
              model: data?.model || mdl,
              latencyMs: Date.now() - started,
              text
            };
          }
        } catch (err) {
          clearTimeout(timer);
          lastError = err?.message || String(err);
        }
      }
    }

    return {
      ok: false,
      provider: 'fallback',
      model: '',
      latencyMs: Date.now() - started,
      error: lastError,
      text: buildSmartVoiceFallback(cleanUser, callerName, businessName)
    };
  }

  return {
    ok: false,
    provider: 'fallback',
    model: '',
    latencyMs: 0,
    error: keys.length === 0 ? 'No OpenRouter API key configured' : 'Empty user speech',
    text: buildSmartVoiceFallback(cleanUser, callerName, businessName)
  };
}

function buildSmartVoiceFallback(userText, callerName, businessName) {
  const q = String(userText || '').toLowerCase();
  const who = callerName ? ` ${callerName}` : '';
  if (!q) {
    return `Hello${who}, I am listening on ${businessName}. How can I help you today?`;
  }
  if (/\b(hi|hello|hey|good morning|good evening)\b/.test(q)) {
    return `Hello${who}! Welcome to ${businessName}. Tell me what you need and I will help you right away.`;
  }
  if (/\b(price|cost|plan|rate|charge|fee)\b/.test(q)) {
    return `Sure${who}. For ${businessName}, we have a Free plan, Starter at 99 rupees per month, and Pro at 299 rupees per month. Would you like details on any of these?`;
  }
  if (/\b(book|slot|appointment|schedule|meeting)\b/.test(q)) {
    return `I can help book your slot right away${who}. Please tell me your preferred date and time.`;
  }
  if (/\b(bye|thanks|thank you|goodbye|done)\b/.test(q)) {
    return `Thank you for calling ${businessName}${who}. Have a wonderful day!`;
  }
  return `I heard you say, ${userText}. Thank you for sharing that with ${businessName}. How else can I assist you right now?`;
}
