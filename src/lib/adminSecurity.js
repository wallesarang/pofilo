import crypto from 'crypto';
import { getClientIp, normalizeIp } from './getClientIp.js';

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
export const FAILURE_EMAIL_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes per IP after initial warnings
export const MAX_AUDIT_ENTRIES = 100;
export const LOGIN_AUDIT_SETTINGS_KEY = 'admin_login_audit';
const MAX_TRACKED_IPS = 2000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const loginAttempts = new Map();
const failureEmailTimestamps = new Map();

/**
 * Constant-time string comparison.
 * Both inputs are SHA-256 digested first so differing lengths do not leak timing info.
 */
export function timingSafeEqualString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (!a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Escape HTML special characters before interpolating user/untrusted data into HTML emails.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitize an identifier before using it in a Supabase/PostgREST filter string.
 */
export function sanitizePostgrestId(value) {
  const str = String(value ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(str)) return null;
  return str;
}

/**
 * Guard proxy sub-paths against path traversal or unexpected prefixes.
 */
export function isSafeSubPath(subPath) {
  if (typeof subPath !== 'string' || !subPath) return false;
  if (subPath.includes('\0') || subPath.startsWith('/') || subPath.includes('\\')) return false;
  const segments = subPath.split('/');
  return segments.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..' && /^[a-zA-Z0-9._-]+$/.test(seg));
}

/**
 * Remove sensitive credentials from remote_connect_settings before public exposure.
 */
export function scrubRemoteConnectSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return {
    apkUrl: typeof value.apkUrl === 'string' ? value.apkUrl : '',
    cnameDomain: typeof value.cnameDomain === 'string' ? value.cnameDomain : '',
    deviceName: typeof value.deviceName === 'string' ? value.deviceName : '',
  };
}

function pruneMap(map, now, maxAgeMs) {
  if (map.size < MAX_TRACKED_IPS) return;
  for (const [key, entry] of map.entries()) {
    const ts = typeof entry === 'number' ? entry : (entry?.lockedUntil || entry?.windowStart || 0);
    if (now - ts > maxAgeMs) map.delete(key);
  }
  while (map.size >= MAX_TRACKED_IPS) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export function resetLoginRateLimits() {
  loginAttempts.clear();
  failureEmailTimestamps.clear();
}

export function checkLoginRateLimit(rawIp, now = Date.now()) {
  const key = normalizeIp(rawIp) || 'unknown';
  const entry = loginAttempts.get(key);
  if (!entry) {
    return { allowed: true, locked: false, attempts: 0, remaining: MAX_LOGIN_ATTEMPTS, retryAfterSeconds: 0 };
  }

  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      allowed: false,
      locked: true,
      attempts: entry.count,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
    };
  }

  if (now - entry.windowStart > LOGIN_WINDOW_MS || (entry.lockedUntil && entry.lockedUntil <= now)) {
    loginAttempts.delete(key);
    return { allowed: true, locked: false, attempts: 0, remaining: MAX_LOGIN_ATTEMPTS, retryAfterSeconds: 0 };
  }

  return {
    allowed: true,
    locked: false,
    attempts: entry.count,
    remaining: Math.max(0, MAX_LOGIN_ATTEMPTS - entry.count),
    retryAfterSeconds: 0,
  };
}

export function recordLoginFailure(rawIp, now = Date.now()) {
  const key = normalizeIp(rawIp) || 'unknown';
  pruneMap(loginAttempts, now, LOGIN_WINDOW_MS + LOGIN_LOCKOUT_MS);

  const existing = loginAttempts.get(key);
  if (!existing || now - existing.windowStart > LOGIN_WINDOW_MS || (existing.lockedUntil && existing.lockedUntil <= now)) {
    const entry = { count: 1, windowStart: now, lockedUntil: 0 };
    loginAttempts.set(key, entry);
    return { locked: false, attempts: 1, remaining: MAX_LOGIN_ATTEMPTS - 1, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  if (existing.count >= MAX_LOGIN_ATTEMPTS) {
    existing.lockedUntil = now + LOGIN_LOCKOUT_MS;
    return {
      locked: true,
      attempts: existing.count,
      remaining: 0,
      retryAfterSeconds: Math.ceil(LOGIN_LOCKOUT_MS / 1000),
    };
  }

  return {
    locked: false,
    attempts: existing.count,
    remaining: MAX_LOGIN_ATTEMPTS - existing.count,
    retryAfterSeconds: 0,
  };
}

export function clearLoginFailures(rawIp) {
  const key = normalizeIp(rawIp) || 'unknown';
  loginAttempts.delete(key);
  failureEmailTimestamps.delete(key);
}

/**
 * Extract safe, non-secret metadata from an incoming request for audit logs & alerts.
 */
export function extractRequestMeta(request, now = new Date()) {
  const ip = normalizeIp(getClientIp(request)) || 'unknown';
  const userAgent = String(request?.headers?.get?.('user-agent') || 'Unknown').slice(0, 300);
  const country = String(
    request?.headers?.get?.('cf-ipcountry') ||
    request?.headers?.get?.('x-vercel-ip-country') ||
    ''
  ).trim();
  const rawCity = String(
    request?.headers?.get?.('cf-ipcity') ||
    request?.headers?.get?.('x-vercel-ip-city') ||
    ''
  ).trim();
  let city = rawCity;
  try {
    city = decodeURIComponent(rawCity);
  } catch {
    // Keep raw city value
  }
  const region = String(request?.headers?.get?.('x-vercel-ip-country-region') || '').trim();
  const location = [city, region, country].filter(Boolean).join(', ') || 'Unknown location';
  const iso = now.toISOString();
  const istDate = new Date(now.getTime() + IST_OFFSET_MS);
  const istTime = `${istDate.toISOString().replace('T', ' ').slice(0, 19)} IST`;

  return { ip, userAgent, country, city, region, location, timestamp: iso, istTime };
}

/**
 * Best-effort same-origin verification for cookie-authenticated mutations.
 * Allows requests with no Origin header (e.g., direct curl/server calls),
 * blocks cross-origin browser requests.
 */
export function isSameOriginRequest(request) {
  const origin = request?.headers?.get?.('origin');
  if (!origin) return true;
  const host = (request?.headers?.get?.('x-forwarded-host') || request?.headers?.get?.('host') || '').split(',')[0].trim().toLowerCase();
  if (!host) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === host;
  } catch {
    return false;
  }
}

export function shouldSendFailureEmail(rawIp, status, attempts = 1, now = Date.now()) {
  if (status === 'success' || status === 'locked' || status === 'password_check_failed') return true;
  if (attempts <= 3) return true;

  const key = normalizeIp(rawIp) || 'unknown';
  const lastSent = failureEmailTimestamps.get(key) || 0;
  if (now - lastSent >= FAILURE_EMAIL_COOLDOWN_MS) {
    return true;
  }
  return false;
}

export function buildLoginAlertEmail({ status, meta, attempts = 1, reason = '' }) {
  const safeIp = escapeHtml(meta?.ip || 'unknown');
  const safeLocation = escapeHtml(meta?.location || 'Unknown location');
  const safeUa = escapeHtml(meta?.userAgent || 'Unknown');
  const safeIst = escapeHtml(meta?.istTime || new Date().toISOString());
  const safeReason = escapeHtml(reason || '');

  const config = {
    success: {
      subject: `Admin Login Detected — ${meta?.ip || 'unknown'}`,
      badge: 'SUCCESSFUL LOGIN',
      color: '#22c55e',
      heading: 'Admin panel sign-in succeeded',
      note: 'If this was you, no action is needed. If you do not recognize this sign-in, rotate ADMIN_PASSWORD and JWT_SECRET immediately.',
    },
    locked: {
      subject: `Admin Login Locked Out (${attempts} failed attempts) — ${meta?.ip || 'unknown'}`,
      badge: 'IP LOCKED OUT',
      color: '#ef4444',
      heading: 'Repeated failed admin login attempts blocked',
      note: `This IP has been temporarily locked out for ${Math.round(LOGIN_LOCKOUT_MS / 60000)} minutes.`,
    },
    password_check_failed: {
      subject: `Admin Password Change Failed — ${meta?.ip || 'unknown'}`,
      badge: 'FAILED PASSWORD CHECK',
      color: '#f97316',
      heading: 'Incorrect current password submitted in admin panel',
      note: 'Someone with an active admin session submitted the wrong current password.',
    },
    failed: {
      subject: `Failed Admin Login Attempt (#${attempts}) — ${meta?.ip || 'unknown'}`,
      badge: 'FAILED LOGIN',
      color: '#f59e0b',
      heading: 'Unsuccessful admin sign-in attempt',
      note: 'Verify whether this was a typo. Repeated attempts trigger an automatic temporary lockout.',
    },
  }[status] || {
    subject: `Admin Security Event — ${meta?.ip || 'unknown'}`,
    badge: 'SECURITY EVENT',
    color: '#ff6b1a',
    heading: 'Admin security event recorded',
    note: 'Review the details below.',
  };

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background: #0c0c0c; color: #f4f4f5; padding: 32px; border-radius: 16px; border: 1px solid #262626;">
      <span style="display: inline-block; background: ${config.color}22; color: ${config.color}; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; padding: 5px 10px; border-radius: 999px; border: 1px solid ${config.color}55;">
        ${escapeHtml(config.badge)}
      </span>
      <h2 style="margin: 16px 0 8px; font-size: 20px; color: #ffffff;">${escapeHtml(config.heading)}</h2>
      <p style="margin: 0 0 20px; color: #a1a1aa; font-size: 14px; line-height: 1.6;">${escapeHtml(config.note)}</p>
      <table style="width: 100%; border-collapse: collapse; background: #141414; border: 1px solid #262626; border-radius: 10px; overflow: hidden; font-size: 13px;">
        <tr><td style="padding: 10px 14px; color: #71717a; border-bottom: 1px solid #222;">Time (IST)</td><td style="padding: 10px 14px; color: #f4f4f5; border-bottom: 1px solid #222;">${safeIst}</td></tr>
        <tr><td style="padding: 10px 14px; color: #71717a; border-bottom: 1px solid #222;">IP Address</td><td style="padding: 10px 14px; color: #f4f4f5; font-family: monospace; border-bottom: 1px solid #222;">${safeIp}</td></tr>
        <tr><td style="padding: 10px 14px; color: #71717a; border-bottom: 1px solid #222;">Location</td><td style="padding: 10px 14px; color: #f4f4f5; border-bottom: 1px solid #222;">${safeLocation}</td></tr>
        <tr><td style="padding: 10px 14px; color: #71717a; border-bottom: 1px solid #222;">Attempts</td><td style="padding: 10px 14px; color: #f4f4f5; border-bottom: 1px solid #222;">${escapeHtml(attempts)}</td></tr>
        ${safeReason ? `<tr><td style="padding: 10px 14px; color: #71717a; border-bottom: 1px solid #222;">Reason</td><td style="padding: 10px 14px; color: #f4f4f5; border-bottom: 1px solid #222;">${safeReason}</td></tr>` : ''}
        <tr><td style="padding: 10px 14px; color: #71717a;">Device / UA</td><td style="padding: 10px 14px; color: #d4d4d8; word-break: break-word;">${safeUa}</td></tr>
      </table>
      <div style="margin-top: 24px; text-align: center;">
        <a href="https://www.5araang.in/admin/settings" style="display: inline-block; background: #ff6b1a; color: #000000; font-weight: 700; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; padding: 10px 22px; border-radius: 999px; text-decoration: none;">
          Open Admin Security Log
        </a>
      </div>
      <p style="margin: 22px 0 0; color: #52525b; font-size: 11px; text-align: center;">
        5araang.in Portfolio Admin Security · Passwords and tokens are never logged.
      </p>
    </div>
  `;

  return { subject: config.subject, html };
}

/**
 * Append an entry to the private admin_login_audit setting in Supabase.
 * Never throws so login flow is not broken by audit write hiccups.
 */
export async function appendAdminLoginAudit(supabaseClient, entry) {
  if (!supabaseClient) return false;
  try {
    const { data: existing } = await supabaseClient
      .from('settings')
      .select('value')
      .eq('key', LOGIN_AUDIT_SETTINGS_KEY)
      .maybeSingle();

    const prevList = Array.isArray(existing?.value?.entries) ? existing.value.entries : [];
    const nextList = [entry, ...prevList].slice(0, MAX_AUDIT_ENTRIES);

    const { error } = await supabaseClient
      .from('settings')
      .upsert(
        {
          key: LOGIN_AUDIT_SETTINGS_KEY,
          value: { entries: nextList },
        },
        { onConflict: 'key' }
      );

    if (error) {
      console.warn('[ADMIN AUDIT] Failed to persist login alert:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[ADMIN AUDIT] Exception persisting login alert:', err?.message || err);
    return false;
  }
}

/**
 * Record an admin login/security event in Supabase (private audit key)
 * and dispatch an email alert via Resend.
 */
export async function sendAdminLoginAlert({
  status,
  meta,
  attempts = 1,
  reason = '',
  supabaseClient = null,
  resendClient = null,
  adminEmail = process.env.ADMIN_EMAIL || 'sarangwalle@gmail.com',
  fromEmail = process.env.SECURITY_ALERT_FROM_EMAIL || 'Sarang Security <support@5araang.in>',
}) {
  const safeMeta = meta || {
    ip: 'unknown',
    userAgent: 'Unknown',
    location: 'Unknown location',
    country: '',
    city: '',
    timestamp: new Date().toISOString(),
    istTime: `${new Date(Date.now() + IST_OFFSET_MS).toISOString().replace('T', ' ').slice(0, 19)} IST`,
  };

  const entry = {
    id: crypto.randomUUID(),
    status,
    ip: safeMeta.ip,
    location: safeMeta.location,
    country: safeMeta.country || '',
    city: safeMeta.city || '',
    userAgent: safeMeta.userAgent,
    attempts,
    reason: reason || '',
    timestamp: safeMeta.timestamp,
    istTime: safeMeta.istTime,
  };

  const auditSaved = await appendAdminLoginAudit(supabaseClient, entry);

  let emailSent = false;
  const canEmail = Boolean(resendClient && adminEmail && shouldSendFailureEmail(safeMeta.ip, status, attempts));
  if (canEmail) {
    try {
      const { subject, html } = buildLoginAlertEmail({ status, meta: safeMeta, attempts, reason });
      const { error } = await resendClient.emails.send({
        from: fromEmail,
        to: adminEmail,
        subject,
        html,
      });
      if (!error) {
        emailSent = true;
        if (status === 'failed' || status === 'locked') {
          failureEmailTimestamps.set(normalizeIp(safeMeta.ip) || 'unknown', Date.now());
        }
      } else {
        console.warn('[ADMIN ALERT] Resend error:', error.message || error);
      }
    } catch (err) {
      console.warn('[ADMIN ALERT] Email dispatch failed:', err?.message || err);
    }
  }

  return { entry, auditSaved, emailSent };
}
