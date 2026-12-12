import { supabase } from '@/lib/supabase';

const CHANNEL_SEED_FALLBACK = 'sarang-portfolio-secret-key-31773f9e-93b8-430f-982a-df2d432d0264-auth-token';

let cachedChannelName = null;
let cachedWebhookConfig = { ts: 0, value: null };
const WEBHOOK_CACHE_TTL_MS = 60 * 1000;

/**
 * Derive a deterministic, unguessable Supabase Realtime broadcast topic name
 * using Web Crypto (works identically in Edge Runtime and Node.js).
 */
export async function getAdminRealtimeChannel() {
  if (cachedChannelName) return cachedChannelName;

  const seed =
    process.env.JWT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    CHANNEL_SEED_FALLBACK;

  try {
    const data = new TextEncoder().encode(`sarang:live-visitors:v1:${seed}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 24);
    cachedChannelName = `admin-live-visitors-${hex}`;
  } catch {
    cachedChannelName = 'admin-live-visitors-default';
  }

  return cachedChannelName;
}

/**
 * Parse a clean device, OS, and browser summary from a User-Agent string.
 */
export function parseVisitorDevice(ua = '') {
  const raw = String(ua || '');
  const u = raw.toLowerCase();

  let browser = 'Browser';
  if (u.includes('instagram')) browser = 'Instagram App';
  else if (u.includes('fban') || u.includes('fbav')) browser = 'Facebook App';
  else if (u.includes('whatsapp')) browser = 'WhatsApp';
  else if (u.includes('edg/') || u.includes('edga/')) browser = 'Edge';
  else if (u.includes('opr/') || u.includes('opera')) browser = 'Opera';
  else if (u.includes('chrome/') || u.includes('crios/')) browser = 'Chrome';
  else if (u.includes('firefox/') || u.includes('fxios/')) browser = 'Firefox';
  else if (u.includes('safari/')) browser = 'Safari';

  let os = 'Unknown';
  let device = 'Desktop';

  if (u.includes('ipad')) {
    os = 'iPadOS';
    device = 'iPad';
  } else if (u.includes('iphone')) {
    os = 'iOS';
    device = 'iPhone';
  } else if (u.includes('android')) {
    os = 'Android';
    const isMobile = u.includes('mobile');
    const match = raw.match(/\bAndroid\s+[^;]+;\s*([^;)]+)/i);
    const model = match?.[1]?.replace(/\s+build\/[^\s)]+/i, '').trim() || '';
    if (model && model.toLowerCase() !== 'k') {
      device = isMobile ? model : `${model} Tab`;
    } else {
      device = isMobile ? 'Android Phone' : 'Android Tablet';
    }
  } else if (u.includes('macintosh') || u.includes('mac os')) {
    os = 'macOS';
    device = 'Mac';
  } else if (u.includes('windows')) {
    os = 'Windows';
    device = 'Windows PC';
  } else if (u.includes('cros')) {
    os = 'ChromeOS';
    device = 'Chromebook';
  } else if (u.includes('linux')) {
    os = 'Linux';
    device = 'Linux PC';
  }

  return { device, browser, os };
}

export function detectSiteFromPage(page = '/', explicitSite = '') {
  const s = String(explicitSite || '').toLowerCase();
  if (s === 'qrwalla' || s === 'whape' || s === 'tharoo' || s === 'portfolio') return s;

  const p = String(page || '').toLowerCase();
  if (p.startsWith('qrwalla.in')) return 'qrwalla';
  if (p.includes('whape') || p.includes('5175') || p.includes('wapi') || p.includes('wacapi')) return 'whape';
  if (p.startsWith('tharoo')) return 'tharoo';
  return 'portfolio';
}

async function getWebhookConfig(forceFresh = false) {
  const envUrl = (process.env.VISITOR_WEBHOOK_URL || process.env.ANALYTICS_WEBHOOK_URL || '').trim();
  const envSecret = (process.env.VISITOR_WEBHOOK_SECRET || process.env.ANALYTICS_WEBHOOK_SECRET || '').trim();

  if (!forceFresh && cachedWebhookConfig.value !== null && Date.now() - cachedWebhookConfig.ts < WEBHOOK_CACHE_TTL_MS) {
    return cachedWebhookConfig.value;
  }

  let dbConfig = null;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { data } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'visitor_webhook')
        .maybeSingle();
      if (data?.value && typeof data.value === 'object') {
        dbConfig = data.value;
      }
    }
  } catch {
    // Fallback to env-only webhook config
  }

  const resolved = {
    enabled: dbConfig?.enabled !== undefined ? Boolean(dbConfig.enabled) : Boolean(envUrl),
    url: (dbConfig?.url || envUrl || '').trim(),
    secret: (dbConfig?.secret || envSecret || '').trim(),
  };

  cachedWebhookConfig = { ts: Date.now(), value: resolved };
  return resolved;
}

function buildWebhookBody(url, visitor) {
  const location = [visitor.city, visitor.country].filter(Boolean).join(', ') || 'Unknown location';
  const siteLabel = (visitor.site || 'portfolio').toUpperCase();
  const lowerUrl = url.toLowerCase();

  // Discord Webhook embed format
  if (lowerUrl.includes('discord.com/api/webhooks/') || lowerUrl.includes('discordapp.com/api/webhooks/')) {
    return {
      username: '5araang Live Traffic',
      embeds: [
        {
          title: `New Visitor on ${siteLabel}`,
          color: visitor.site === 'qrwalla' ? 0x22c55e : visitor.site === 'whape' ? 0x10b981 : 0xff6b1a,
          fields: [
            { name: 'Page', value: `\`${visitor.page || '/'}\``, inline: true },
            { name: 'From', value: `${location}${visitor.continent ? ` (${visitor.continent})` : ''}`, inline: true },
            { name: 'Source', value: visitor.source || 'Direct', inline: true },
            { name: 'IP', value: `\`${visitor.ip || 'hidden'}\``, inline: true },
            { name: 'Device', value: `${visitor.device} · ${visitor.browser}`, inline: true },
            ...(visitor.referrer && visitor.referrer !== 'Direct'
              ? [{ name: 'Referrer', value: String(visitor.referrer).slice(0, 200), inline: false }]
              : []),
          ],
          timestamp: visitor.created_at,
        },
      ],
    };
  }

  // Slack Webhook format
  if (lowerUrl.includes('hooks.slack.com/')) {
    return {
      text: `*[${siteLabel}]* New visitor from *${location}* (${visitor.ip || 'n/a'}) · \`${visitor.page || '/'}\` · ${visitor.source || 'Direct'} · ${visitor.device} (${visitor.browser})`,
    };
  }

  // Standard JSON Webhook (works with n8n, Make, Zapier, custom VPS, WhatsApp bridge, etc.)
  return {
    event: 'visitor.arrived',
    timestamp: visitor.created_at,
    visitor,
  };
}

/**
 * Push a live visitor event over:
 *  1) Supabase Realtime WSS (via REST broadcast API — 0 Vercel Node CPU, <50ms to admin browser)
 *  2) Optional Webhook URL (Discord / Slack / custom endpoint configured in Admin Settings or env)
 */
export async function broadcastLiveVisitor(rawVisit, options = {}) {
  const { forceFreshWebhook = false } = options;
  const nowIso = rawVisit.created_at || new Date().toISOString();
  const ua = rawVisit.useragent || rawVisit.user_agent || '';
  const { device, browser, os } = parseVisitorDevice(ua);
  const site = detectSiteFromPage(rawVisit.page, rawVisit.site);

  const visitor = {
    id:
      rawVisit.id ||
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `vis_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`),
    site,
    page: rawVisit.page || '/',
    ip: rawVisit.ip || '',
    city: rawVisit.city || '',
    region: rawVisit.region || '',
    country: rawVisit.country || '',
    continent: rawVisit.continent || '',
    source: rawVisit.source || 'Direct',
    referrer: rawVisit.referrer || '',
    useragent: ua,
    device: rawVisit.device || device,
    browser,
    os,
    created_at: nowIso,
    createdAt: nowIso,
    isTest: Boolean(rawVisit.isTest),
  };

  const result = {
    wssSent: false,
    webhookSent: false,
    webhookStatus: null,
    webhookError: null,
    visitor,
  };

  const tasks = [];

  // 1. Supabase Realtime REST Broadcast → pushes immediately over WSS to all subscribed admin dashboards
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (supabaseUrl && serviceKey) {
    tasks.push(
      (async () => {
        try {
          const topic = await getAdminRealtimeChannel();
          const res = await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
            method: 'POST',
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messages: [
                {
                  topic,
                  event: 'visitor',
                  payload: visitor,
                },
              ],
            }),
            signal: AbortSignal.timeout(2500),
          });
          result.wssSent = res.ok;
        } catch {
          result.wssSent = false;
        }
      })()
    );
  }

  // 2. Optional external Webhook (Discord / Slack / custom HTTP webhook)
  tasks.push(
    (async () => {
      try {
        const webhook = await getWebhookConfig(forceFreshWebhook);
        if (!webhook?.enabled || !webhook?.url) return;

        const headers = { 'Content-Type': 'application/json', 'User-Agent': '5araang-Live-Webhook/1.0' };
        if (webhook.secret) {
          headers['X-Webhook-Secret'] = webhook.secret;
        }

        const res = await fetch(webhook.url, {
          method: 'POST',
          headers,
          body: JSON.stringify(buildWebhookBody(webhook.url, visitor)),
          signal: AbortSignal.timeout(3000),
        });
        result.webhookStatus = res.status;
        result.webhookSent = res.ok;
        if (!res.ok) {
          result.webhookError = `HTTP ${res.status}`;
        }
      } catch (err) {
        result.webhookSent = false;
        result.webhookError = err?.message || 'Webhook request failed';
      }
    })()
  );

  await Promise.allSettled(tasks);
  return result;
}
