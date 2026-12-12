const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { Resend } = require('resend');
const db = require('../db');
const { signToken, verifyToken } = require('../jwt');

const resendApiKey = process.env.RESEND_API_KEY || '';
const resendFrom = process.env.RESEND_FROM_EMAIL || 'Whape <otp@qrwalla.in>';
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const OTP_STORE_PATH = path.join(__dirname, '../.otp_store.json');

// Rate limiting maps (sliding window in memory)
const ipSendRateMap = new Map();   // ip -> [timestamps]
const ipVerifyRateMap = new Map(); // ip -> [timestamps]

const SEND_COOLDOWN_MS = 60 * 1000;       // 60s cooldown between OTP emails per address
const DEDUP_WINDOW_MS = 5 * 1000;         // 5s silent deduplication for double-clicks
const OTP_TTL_MS = 10 * 60 * 1000;        // 10 minutes validity
const VERIFIED_GRACE_MS = 60 * 1000;      // 60s idempotent grace window after verification
const MAX_SEND_PER_IP_10M = 10;           // Max 10 send-otp requests per IP per 10m
const MAX_VERIFY_PER_IP_10M = 20;         // Max 20 verify-otp requests per IP per 10m

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return xff.split(',')[0].trim();
  return req.headers['cf-connecting-ip'] || req.ip || req.connection?.remoteAddress || 'unknown';
}

function checkIpRateLimit(map, ip, maxRequests, windowMs = 10 * 60 * 1000) {
  if (!ip || ip === 'unknown') return { allowed: true };
  const now = Date.now();
  const timestamps = (map.get(ip) || []).filter(ts => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0];
    const retryAfter = Math.ceil((windowMs - (now - oldest)) / 1000);
    return { allowed: false, retryAfter };
  }
  timestamps.push(now);
  map.set(ip, timestamps);
  return { allowed: true };
}

// Persistent OTP store: survives process restarts and multi-worker access
function loadOtpStore() {
  try {
    if (fs.existsSync(OTP_STORE_PATH)) {
      const data = JSON.parse(fs.readFileSync(OTP_STORE_PATH, 'utf8'));
      const map = new Map();
      const now = Date.now();
      for (const [email, rec] of Object.entries(data)) {
        if (rec.expiresAt > now) {
          map.set(email, {
            ...rec,
            validCodes: new Set(rec.validCodes || (rec.otp ? [rec.otp] : []))
          });
        }
      }
      return map;
    }
  } catch (e) {
    console.warn('[AUTH] Could not read OTP store:', e.message);
  }
  return new Map();
}

const otpStore = loadOtpStore();

function saveOtpStore() {
  try {
    const obj = {};
    const now = Date.now();
    for (const [email, rec] of otpStore.entries()) {
      if (rec.expiresAt > now) {
        obj[email] = {
          otp: rec.otp,
          validCodes: Array.from(rec.validCodes || (rec.otp ? [rec.otp] : [])),
          expiresAt: rec.expiresAt,
          attempts: rec.attempts || 0,
          lastSentAt: rec.lastSentAt || 0,
          verifiedOtp: rec.verifiedOtp || null,
          verifiedAt: rec.verifiedAt || null
        };
      }
    }
    fs.writeFileSync(OTP_STORE_PATH, JSON.stringify(obj, null, 2), 'utf8');
  } catch (e) {
    console.warn('[AUTH] Could not persist OTP store:', e.message);
  }
}

/**
 * Always merge in-memory, disk, and Supabase OTP records for an email
 * so PM2 restarts or multi-worker setups never lose or desync an active OTP.
 */
async function getMergedOtpRecord(cleanEmail) {
  const now = Date.now();
  const memRec = otpStore.get(cleanEmail);
  const diskMap = loadOtpStore();
  const diskRec = diskMap.get(cleanEmail);

  let supaRec = null;
  if (db.supabase) {
    try {
      const { data } = await db.supabase
        .from('settings')
        .select('value')
        .eq('key', `whape_otp_${cleanEmail}`)
        .maybeSingle();
      if (data?.value && data.value.expiresAt > now) {
        supaRec = data.value;
      }
    } catch (_) {}
  }

  const candidates = [memRec, diskRec, supaRec].filter(r => r && r.expiresAt > now);
  if (candidates.length === 0) return null;

  const mergedCodes = new Set();
  let latestOtp = null;
  let latestSentAt = 0;
  let maxExpiresAt = 0;
  let maxAttempts = 0;
  let verifiedOtp = null;
  let verifiedAt = null;

  for (const c of candidates) {
    if (c.otp) mergedCodes.add(String(c.otp));
    if (c.validCodes) {
      for (const code of c.validCodes) mergedCodes.add(String(code));
    }
    if ((c.lastSentAt || 0) >= latestSentAt) {
      latestSentAt = c.lastSentAt || 0;
      if (c.otp) latestOtp = String(c.otp);
    }
    if ((c.expiresAt || 0) > maxExpiresAt) maxExpiresAt = c.expiresAt;
    if ((c.attempts || 0) > maxAttempts) maxAttempts = c.attempts || 0;
    if (c.verifiedOtp && c.verifiedAt && (now - c.verifiedAt < VERIFIED_GRACE_MS)) {
      verifiedOtp = String(c.verifiedOtp);
      verifiedAt = c.verifiedAt;
    }
  }

  const merged = {
    otp: latestOtp || Array.from(mergedCodes).pop(),
    validCodes: mergedCodes,
    expiresAt: maxExpiresAt,
    attempts: maxAttempts,
    lastSentAt: latestSentAt,
    verifiedOtp,
    verifiedAt
  };

  otpStore.set(cleanEmail, merged);
  return merged;
}

async function persistOtpRecord(cleanEmail, record) {
  otpStore.set(cleanEmail, record);
  saveOtpStore();
  if (db.supabase) {
    try {
      await db.supabase.from('settings').upsert({
        key: `whape_otp_${cleanEmail}`,
        value: {
          otp: record.otp,
          validCodes: Array.from(record.validCodes || [record.otp]),
          expiresAt: record.expiresAt,
          attempts: record.attempts || 0,
          lastSentAt: record.lastSentAt || Date.now(),
          verifiedOtp: record.verifiedOtp || null,
          verifiedAt: record.verifiedAt || null
        },
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
    } catch (_) {}
  }
}

/**
 * Generate a random 6-digit numeric OTP
 */
function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * POST /api/auth/send-otp
 * Generates and sends a 6-digit OTP code to the user's email via Resend with rate limiting
 */
router.post('/send-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'A valid email address is required.' });
    }

    const clientIp = getClientIp(req);
    const ipLimit = checkIpRateLimit(ipSendRateMap, clientIp, MAX_SEND_PER_IP_10M);
    if (!ipLimit.allowed) {
      return res.status(429).json({
        success: false,
        error: `Too many code requests from your network. Please wait ${ipLimit.retryAfter} seconds before trying again.`,
        retryAfter: ipLimit.retryAfter
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const now = Date.now();
    const existing = await getMergedOtpRecord(cleanEmail);

    // 1. Silent deduplication if double-clicked within 5 seconds
    if (existing && existing.lastSentAt && (now - existing.lastSentAt < DEDUP_WINDOW_MS)) {
      console.log(`[AUTH] Deduplicated rapid send-otp for ${cleanEmail}`);
      return res.json({
        success: true,
        message: `Verification code sent to ${cleanEmail}`,
        cooldownSeconds: Math.ceil((SEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000)
      });
    }

    // 2. Per-email 60s rate limit cooldown
    if (existing && existing.lastSentAt && (now - existing.lastSentAt < SEND_COOLDOWN_MS)) {
      const waitSec = Math.ceil((SEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      return res.status(429).json({
        success: false,
        error: `A verification code was just sent to ${cleanEmail}. Please check your inbox or wait ${waitSec}s to request a new one.`,
        retryAfter: waitSec
      });
    }

    const validCodes = (existing && now < existing.expiresAt) ? new Set(existing.validCodes) : new Set();
    const otp = generateOtp();
    validCodes.add(otp);

    const expiresAt = now + OTP_TTL_MS;
    const newRecord = {
      otp,
      validCodes,
      expiresAt,
      attempts: 0, // Reset attempts when a fresh code is legitimately sent
      lastSentAt: now,
      verifiedOtp: null,
      verifiedAt: null
    };

    // Persist before and after email dispatch so the code is immediately verifiable
    await persistOtpRecord(cleanEmail, newRecord);

    // Send email via Resend
    const { data, error } = await resend.emails.send({
      from: resendFrom,
      to: cleanEmail,
      subject: `${otp} is your Whape verification code`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAFAFA; margin: 0; padding: 40px 20px; color: #1A1916; }
            .card { max-width: 480px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E5; border-radius: 12px; padding: 36px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
            .logo { font-size: 22px; font-weight: 700; color: #1A1916; letter-spacing: -0.5px; margin-bottom: 24px; }
            h1 { font-size: 18px; font-weight: 600; margin: 0 0 12px 0; color: #1A1916; }
            p { font-size: 14px; line-height: 1.5; color: #6B6860; margin: 0 0 24px 0; }
            .otp-box { background: #F5F5F5; border: 1px solid #E5E5E5; border-radius: 8px; padding: 18px; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 6px; font-family: monospace; color: #1A1916; margin: 24px 0; }
            .footer { font-size: 12px; color: #B0AEA8; margin-top: 32px; border-top: 1px solid #E5E5E5; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="logo">Whape</div>
            <h1>Verification code</h1>
            <p>Use the 6-digit code below to sign in to your Whape developer workspace. This code is valid for 10 minutes.</p>
            <div class="otp-box">${otp}</div>
            <p style="font-size: 12px; color: #8E8B82;">If you didn't request this verification code, you can safely ignore this email.</p>
            <div class="footer">
              Whape · WhatsApp Developer Gateway
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      console.error('[Resend Error]:', error);
      return res.status(500).json({ success: false, error: 'Failed to dispatch email. Please check your address or try again.' });
    }

    console.log(`[AUTH] OTP dispatched to ${cleanEmail} (MessageId: ${data?.id})`);

    return res.json({
      success: true,
      message: `Verification code sent to ${cleanEmail}`,
      cooldownSeconds: 60
    });
  } catch (err) {
    console.error('[AUTH /send-otp Error]:', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
});

/**
 * POST /api/auth/verify-otp
 * Verifies the 6-digit OTP code with idempotent grace window and logs the user in
 */
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp, name } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ success: false, error: 'Email and verification code are required.' });
    }

    const clientIp = getClientIp(req);
    const ipLimit = checkIpRateLimit(ipVerifyRateMap, clientIp, MAX_VERIFY_PER_IP_10M);
    if (!ipLimit.allowed) {
      return res.status(429).json({
        success: false,
        error: `Too many verification attempts from your network. Please wait ${ipLimit.retryAfter} seconds.`,
        retryAfter: ipLimit.retryAfter
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().replace(/\D/g, '').trim();
    const now = Date.now();

    // Always merge in-memory, disk, and Supabase records so multi-worker or restarts never desync
    const record = await getMergedOtpRecord(cleanEmail);

    if (!record) {
      return res.status(400).json({ success: false, error: 'No verification code was requested for this email, or it has expired.' });
    }

    if (now > record.expiresAt) {
      otpStore.delete(cleanEmail);
      saveOtpStore();
      return res.status(400).json({ success: false, error: 'Verification code has expired. Please request a new one.' });
    }

    // Idempotent grace window: if this exact code was just verified within 60s (e.g. auto-submit + button click), succeed!
    const isRecentlyVerifiedSameCode =
      record.verifiedOtp === cleanOtp &&
      record.verifiedAt &&
      (now - record.verifiedAt < VERIFIED_GRACE_MS);

    if (!isRecentlyVerifiedSameCode && record.attempts >= 10) {
      otpStore.delete(cleanEmail);
      saveOtpStore();
      return res.status(429).json({ success: false, error: 'Too many incorrect attempts. Please request a new code.' });
    }

    const hasCode = record.validCodes instanceof Set
      ? record.validCodes.has(cleanOtp)
      : Array.isArray(record.validCodes)
        ? record.validCodes.includes(cleanOtp)
        : false;

    const isMatch = isRecentlyVerifiedSameCode || hasCode || String(record.otp) === cleanOtp;

    if (!isMatch) {
      record.attempts = (record.attempts || 0) + 1;
      await persistOtpRecord(cleanEmail, record);
      return res.status(400).json({ success: false, error: 'Invalid verification code. Please check and try again.' });
    }

    // Mark verified with 60s grace window for idempotent concurrent requests
    record.verifiedOtp = cleanOtp;
    record.verifiedAt = now;
    await persistOtpRecord(cleanEmail, record);

    // Resolve or generate user profile in Supabase PostgreSQL
    const profile = await db.resolveUser(cleanEmail);
    if (profile.role === 'banned') {
      return res.status(403).json({ success: false, error: 'Your account has been suspended by the administrator.' });
    }
    const token = signToken({
      id: profile.id,
      email: cleanEmail,
      role: profile.role || (cleanEmail === 'sarangwalle@gmail.com' ? 'admin' : 'user'),
      plan: profile.plan || (cleanEmail === 'sarangwalle@gmail.com' ? 'pro' : 'free')
    });

    const user = {
      id: profile.id,
      email: cleanEmail,
      name: name?.trim() || cleanEmail.split('@')[0],
      role: profile.role || (cleanEmail === 'sarangwalle@gmail.com' ? 'admin' : 'user'),
      plan: profile.plan || 'free',
      daily_limit: profile.daily_limit || 5
    };

    return res.json({
      success: true,
      message: 'Verified successfully',
      token,
      user
    });
  } catch (err) {
    console.error('[AUTH /verify-otp Error]:', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
});

/**
 * GET /api/auth/me
 * Validates JWT token and returns verified session
 */
router.get('/me', async (req, res) => {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.headers['x-auth-token']) {
      token = req.headers['x-auth-token'].trim();
    }

    if (!token) {
      return res.status(401).json({ success: false, error: 'Authentication required. No token provided.' });
    }

    const decoded = verifyToken(token);
    const profile = await db.resolveUser(decoded.email || decoded.id);
    return res.json({
      success: true,
      user: {
        id: profile.id,
        email: profile.email || decoded.email,
        name: profile.name || (profile.email || decoded.email).split('@')[0],
        role: profile.role || 'user',
        plan: profile.plan || 'free',
        daily_limit: profile.daily_limit || 5
      }
    });
  } catch (err) {
    return res.status(401).json({ success: false, error: `Invalid or expired session: ${err.message}` });
  }
});

module.exports = router;
