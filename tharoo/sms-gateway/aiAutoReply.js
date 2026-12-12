/**
 * AI WhatsApp Auto-Reply + Rate Limiter + Official Store Number Forwarding
 * Uses BazaarLink AI (qwen/qwen3.7-flash:free) + store_knowledge.md
 */

const fs = require('fs');
const path = require('path');

const KNOWLEDGE_PATH = path.join(__dirname, 'store_knowledge.md');
const AI_ENDPOINT = process.env.BAZAARLINK_API_URL || 'https://api.bazaarlink.ai/v1/chat/completions';
const AI_API_KEY = process.env.BAZAARLINK_API_KEY || '';
const AI_MODEL = process.env.BAZAARLINK_MODEL || 'qwen/qwen3.7-flash:free';

// Backup AI: OpenRouter (free models ONLY — key strictly from .env)
const BACKUP_AI_ENDPOINT = process.env.OPENROUTER_API_URL || 'https://openrouter.ai/api/v1/chat/completions';
const BACKUP_AI_API_KEY = process.env.OPENROUTER_API_KEY || '';
const BACKUP_AI_MODEL = process.env.OPENROUTER_MODEL || 'openrouter/free';

// Official store number for forwarding escalations & rate-limited chats
const OFFICIAL_STORE_PHONE = (process.env.OFFICIAL_STORE_PHONE || '918921919076').replace(/\D/g, '');
const OFFICIAL_STORE_DISPLAY = process.env.OFFICIAL_STORE_DISPLAY || '+91 89219 19076';

// Rate limit: max 10 AI replies per customer per 10-minute window
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_AI_REPLIES_PER_WINDOW = 10;
const FORWARD_COOLDOWN_MS = 5 * 60 * 1000;

// In-memory tracker per sender phone
const senderState = new Map();

function loadStoreKnowledge() {
    try {
        if (fs.existsSync(KNOWLEDGE_PATH)) {
            return fs.readFileSync(KNOWLEDGE_PATH, 'utf8');
        }
    } catch (_) { }
    return 'You are the WhatsApp assistant for NewOldFinds | NOF, Puthiyara, Kozhikode 673004. Phone: +91 89219 19076. Open Mon-Sat 11 AM-10 PM, Sun 1-10 PM. Reply briefly in English.';
}

function extractTextFromMessage(msg) {
    const m = msg?.message;
    if (!m) return '';
    return (
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage?.caption ||
        m.videoMessage?.caption ||
        m.buttonsResponseMessage?.selectedDisplayText ||
        m.listResponseMessage?.title ||
        ''
    ).trim();
}

async function callChatCompletion({ endpoint, apiKey, model, systemPrompt, userText, extraHeaders = {} }) {
    const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            ...extraHeaders,
        },
        body: JSON.stringify({
            model,
            temperature: 0.3,
            max_tokens: 220,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userText },
            ],
        }),
    });

    if (!res.ok) {
        throw new Error(`AI HTTP ${res.status}`);
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error('Empty AI reply');
    return reply;
}

async function askAIWithBackup(userText) {
    const systemPrompt = loadStoreKnowledge();
    try {
        return await callChatCompletion({
            endpoint: AI_ENDPOINT,
            apiKey: AI_API_KEY,
            model: AI_MODEL,
            systemPrompt,
            userText,
        });
    } catch (primaryErr) {
        console.warn('[AI-REPLY] Primary (BazaarLink) failed, switching to OpenRouter free backup:', primaryErr.message);
        return await callChatCompletion({
            endpoint: BACKUP_AI_ENDPOINT,
            apiKey: BACKUP_AI_API_KEY,
            model: BACKUP_AI_MODEL,
            systemPrompt,
            userText,
            extraHeaders: {
                'HTTP-Referer': 'https://sms.5araang.in',
                'X-Title': 'NewOldFinds WhatsApp Assistant',
            },
        });
    }
}

async function handleIncomingMessage(sock, msg, connectedPhone) {
    try {
        if (!sock || !msg || !msg.key) return;
        if (msg.key.fromMe) return;

        const remoteJid = msg.key.remoteJid || '';
        // Ignore groups, status broadcasts, newsletters
        if (
            !remoteJid ||
            remoteJid.endsWith('@g.us') ||
            remoteJid.endsWith('@broadcast') ||
            remoteJid.endsWith('@newsletter') ||
            remoteJid === 'status@broadcast'
        ) {
            return;
        }

        // Baileys v7 often delivers direct chats as @lid with phone in remoteJidAlt / participantAlt
        const altJid = msg.key.remoteJidAlt || msg.key.participantAlt || '';
        const phoneSource = altJid.endsWith('@s.whatsapp.net') ? altJid : remoteJid;
        const senderPhone = phoneSource.split('@')[0].split(':')[0].replace(/\D/g, '');
        if (!senderPhone || senderPhone.length < 6) return;

        // Never auto-reply to our own connected bot number or the official store number (prevents loops)
        if (senderPhone === OFFICIAL_STORE_PHONE || (connectedPhone && senderPhone === connectedPhone)) {
            return;
        }

        const text = extractTextFromMessage(msg);
        if (!text) return;

        console.log(`[AI-REPLY] Incoming from ${senderPhone} (${remoteJid}): "${text}"`);

        const now = Date.now();
        let state = senderState.get(senderPhone);
        if (!state || (now - state.windowStart) > RATE_WINDOW_MS) {
            state = { count: 0, windowStart: now, lastForwardedAt: 0 };
        }
        state.count += 1;
        senderState.set(senderPhone, state);

        // Rate limit exceeded (> 3 messages in 10 mins) -> forward to official store number
        if (state.count > MAX_AI_REPLIES_PER_WINDOW) {
            const shouldNotify = (now - state.lastForwardedAt) > FORWARD_COOLDOWN_MS;
            if (shouldNotify) {
                state.lastForwardedAt = now;
                senderState.set(senderPhone, state);

                // Forward customer message to official store WhatsApp number
                try {
                    const officialJid = `${OFFICIAL_STORE_PHONE}@s.whatsapp.net`;
                    const fwdMsg =
                        `📩 *Customer Message Forwarded*\n\n` +
                        `👤 From: +${senderPhone}\n` +
                        `💬 Message: "${text}"\n\n` +
                        `_Forwarded from NewOldFinds WhatsApp Bot._`;
                    await sock.sendMessage(officialJid, { text: fwdMsg });
                    console.log(`[AI-REPLY] Forwarded +${senderPhone} to official number +${OFFICIAL_STORE_PHONE}`);
                } catch (fwdErr) {
                    console.warn('[AI-REPLY] Forward failed:', fwdErr.message);
                }

                // Send polite handoff reply to official store number (no mention of rate limit)
                const handoffMsg =
                    `For further assistance, please contact our official store number directly: *${OFFICIAL_STORE_DISPLAY}* 📞\n\n` +
                    `We've also shared your message with our team at *NewOldFinds | NOF*.\n` +
                    `📍 Location: https://maps.google.com/?q=NewOldFinds+NOF+Puthiyara+Kozhikode+673004\n\n` +
                    `_Powered by THEPOS_`;
                await sock.sendMessage(remoteJid, { text: handoffMsg });
            }
            return;
        }

        // Within rate limit -> generate short AI reply in English (Primary: BazaarLink, Backup: OpenRouter free)
        let aiReply = '';
        try {
            aiReply = await askAIWithBackup(text);
        } catch (aiErr) {
            console.warn(`[AI-REPLY] AI fallback for +${senderPhone}:`, aiErr.message);
            aiReply =
                `Hi! Welcome to *NewOldFinds | NOF* (Puthiyara, Kozhikode). 👋\n` +
                `🕒 Mon–Sat: 11 AM–10 PM | Sun: 1–10 PM\n` +
                `📍 https://maps.google.com/?q=NewOldFinds+NOF+Puthiyara+Kozhikode+673004\n` +
                `📞 Official Contact: *${OFFICIAL_STORE_DISPLAY}*`;
        }

        // Clean WhatsApp formatting (convert **bold** -> *bold* and keep @newoldfinds_ unwrapped)
        aiReply = aiReply
            .replace(/\*\*([^*]+)\*\*/g, '*$1*')
            .replace(/[*_]+(@newoldfinds_)[*_]+/gi, '$1');

        const finalReply = `${aiReply}\n\n_Powered by THEPOS_`;

        await sock.sendMessage(remoteJid, { text: finalReply });
        console.log(`[AI-REPLY] Replied to +${senderPhone} (${state.count}/${MAX_AI_REPLIES_PER_WINDOW})`);
    } catch (err) {
        console.warn('[AI-REPLY] Handler error:', err.message);
    }
}

module.exports = { handleIncomingMessage };
