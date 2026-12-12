import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { env } from '../../config/env.js';
import { generateSecureToken, hashPassword, hashToken, verifyPassword } from '../../utils/crypto.js';
import { badRequest, conflict, unauthorized } from '../../utils/errors.js';
import { requireAuth, SESSION_COOKIE_NAME } from '../../middleware/auth.js';
import { signSocketToken } from '../../realtime/socket.js';
import { sendAccessCodeEmail, sendPasswordResetEmail, sendWelcomeEmail } from '../../services/email.service.js';
import { sendWhatsAppNotification } from '../../services/whatsapp.service.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' } },
});

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Full name is required').max(120),
    mobile_number: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid mobile number'),
    email: z.string().trim().email('Enter a valid email address').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirm_password: z.string(),
    full_address: z.string().trim().min(5, 'Full address is required').max(500),
    pin_code: z
      .string()
      .trim()
      .regex(/^[0-9]{6}$/, 'PIN code must be 6 digits'),
    state: z.string().trim().min(2, 'State is required').max(80),
    district: z.string().trim().min(2, 'District is required').max(80),
  })
  .refine((d) => d.password === d.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match',
  });

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Mobile number or email is required'),
  password: z.string().min(1, 'Password is required'),
});

const forgotSchema = z.object({
  identifier: z.string().trim().min(3),
});

const resetSchema = z
  .object({
    token: z.string().min(10),
    password: z.string().min(8).max(128),
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match',
  });

function normalizePhone(input: string): string {
  return input.replace(/[\s\-]/g, '');
}

async function createSessionCookie(res: any, userId: string, req: any) {
  const db = getDb();
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + env.sessionTtlDays * 24 * 60 * 60 * 1000);

  await db.run(
    `INSERT INTO user_sessions (id, user_id, token_hash, user_agent, ip_address, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(),
      userId,
      tokenHash,
      String(req.headers['user-agent'] || '').slice(0, 255),
      String(req.ip || ''),
      expires.toISOString(),
      now.toISOString(),
    ]
  );

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    domain: env.cookieDomain,
    expires,
    path: '/',
  });
}

authRouter.post('/register', authLimiter, async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const mobile = normalizePhone(data.mobile_number);
    const db = getDb();

    const existing = await db.get<{ id: string }>(
      'SELECT id FROM users WHERE email = ? OR mobile_number = ?',
      [data.email, mobile]
    );
    if (existing) {
      throw conflict('An account with this email or mobile number already exists');
    }

    const userId = uuidv4();
    const passwordHash = await hashPassword(data.password);
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO users (id, full_name, mobile_number, email, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, data.full_name, mobile, data.email, passwordHash, now, now]
      );

      await tx.run(
        `INSERT INTO user_addresses (id, user_id, full_address, pin_code, district, state, is_primary, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [uuidv4(), userId, data.full_address, data.pin_code, data.district, data.state, now, now]
      );

      await tx.run(
        `INSERT INTO notification_preferences (id, user_id, updated_at) VALUES (?, ?, ?)`,
        [uuidv4(), userId, now]
      );
    });

    await createSessionCookie(res, userId, req);
    void sendWelcomeEmail(data.email, data.full_name);

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: userId,
          full_name: data.full_name,
          email: data.email,
          mobile_number: mobile,
          profile_image_url: null,
          email_verified: 0,
          mobile_verified: 0,
          is_admin: false,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const db = getDb();
    const idLower = data.identifier.toLowerCase();
    const idPhone = normalizePhone(data.identifier);

    const user = await db.get<{
      id: string;
      full_name: string;
      email: string;
      mobile_number: string;
      password_hash: string;
      profile_image_url: string | null;
      email_verified: number;
      mobile_verified: number;
      is_suspended: number;
      suspended_reason: string | null;
    }>(
      'SELECT * FROM users WHERE email = ? OR mobile_number = ?',
      [idLower, idPhone]
    );

    if (!user) {
      throw unauthorized('Invalid mobile number/email or password');
    }

    const valid = await verifyPassword(data.password, user.password_hash);
    if (!valid) {
      throw unauthorized('Invalid mobile number/email or password');
    }

    if (user.is_suspended) {
      throw unauthorized(user.suspended_reason ? `Account suspended: ${user.suspended_reason}` : 'Your account has been suspended');
    }

    const admin = await db.get<{ role: string }>(
      'SELECT role FROM admin_users WHERE user_id = ? AND is_active = 1',
      [user.id]
    );

    await createSessionCookie(res, user.id, req);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          mobile_number: user.mobile_number,
          profile_image_url: user.profile_image_url,
          email_verified: user.email_verified,
          mobile_verified: user.mobile_verified,
          is_admin: Boolean(admin),
          admin_role: admin?.role ?? null,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    if (req.sessionId) {
      await db.run('UPDATE user_sessions SET revoked_at = ? WHERE id = ?', [new Date().toISOString(), req.sessionId]);
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/', domain: env.cookieDomain });
    res.json({ success: true, data: { logged_out: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    await db.run('UPDATE user_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [
      new Date().toISOString(),
      req.user!.id,
    ]);
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/', domain: env.cookieDomain });
    res.json({ success: true, data: { logged_out_all: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const data = forgotSchema.parse(req.body);
    const db = getDb();
    const user = await db.get<{ id: string; email: string }>(
      'SELECT id, email FROM users WHERE email = ? OR mobile_number = ?',
      [data.identifier.toLowerCase(), normalizePhone(data.identifier)]
    );

    if (user) {
      const rawToken = generateSecureToken(24);
      const tokenHash = hashToken(rawToken);
      const now = new Date();
      const expires = new Date(now.getTime() + 60 * 60 * 1000);
      await db.run(
        'INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
        [uuidv4(), user.id, tokenHash, expires.toISOString(), now.toISOString()]
      );
      const emailResult = await sendPasswordResetEmail(user.email, rawToken);
      if (!env.isProd && emailResult.status !== 'sent') {
        return res.json({
          success: true,
          data: {
            message: 'Password reset token generated (Resend not configured in dev).',
            dev_reset_token: rawToken,
          },
        });
      }
    }

    res.json({
      success: true,
      data: { message: 'If an account matches those details, password reset instructions have been sent.' },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const data = resetSchema.parse(req.body);
    const db = getDb();
    const tokenHash = hashToken(data.token);
    const now = new Date().toISOString();

    const record = await db.get<{ id: string; user_id: string; expires_at: string; used_at: string | null }>(
      'SELECT * FROM password_reset_tokens WHERE token_hash = ?',
      [tokenHash]
    );

    if (!record || record.used_at || record.expires_at <= now) {
      throw badRequest('Invalid or expired reset token');
    }

    const passwordHash = await hashPassword(data.password);
    await db.transaction(async (tx) => {
      await tx.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [
        passwordHash,
        now,
        record.user_id,
      ]);
      await tx.run('UPDATE password_reset_tokens SET used_at = ? WHERE id = ?', [now, record.id]);
      await tx.run('UPDATE user_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [
        now,
        record.user_id,
      ]);
    });

    res.json({ success: true, data: { message: 'Password updated successfully. Please log in.' } });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const address = await db.get(
      'SELECT full_address, pin_code, district, state FROM user_addresses WHERE user_id = ? AND is_primary = 1',
      [req.user!.id]
    );
    const userRow = await db.get<{ upi_id: string | null; bank_details: string | null; created_at: string }>(
      'SELECT upi_id, bank_details, created_at FROM users WHERE id = ?',
      [req.user!.id]
    );

    res.json({
      success: true,
      data: {
        user: {
          ...req.user,
          upi_id: userRow?.upi_id ?? null,
          bank_details: userRow?.bank_details ?? null,
          created_at: userRow?.created_at ?? null,
          address: address || null,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/socket-token', requireAuth, async (req, res) => {
  const token = signSocketToken({
    userId: req.user!.id,
    fullName: req.user!.full_name,
  });
  res.json({ success: true, data: { token } });
});

function signOnboardingToken(mobileNumber: string): string {
  const exp = Math.floor(Date.now() / 1000) + 15 * 60; // 15 minutes
  const payload = Buffer.from(JSON.stringify({ mobile: mobileNumber, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', env.sessionSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOnboardingToken(token: string): string | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', env.sessionSecret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { mobile: string; exp: number };
    if (!parsed.mobile || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.mobile;
  } catch {
    return null;
  }
}

function normalizeIdentifier(raw: string): { key: string; isEmail: boolean } {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    return { key: trimmed.toLowerCase(), isEmail: true };
  }
  return { key: normalizePhone(trimmed), isEmail: false };
}

const requestCodeSchema = z
  .object({
    identifier: z.string().trim().optional(),
    mobile_number: z.string().trim().optional(),
  })
  .refine((d) => Boolean(d.identifier || d.mobile_number), {
    message: 'Enter your mobile number or email address',
  });

const verifyCodeSchema = z
  .object({
    identifier: z.string().trim().optional(),
    mobile_number: z.string().trim().optional(),
    code: z.string().trim().regex(/^[0-9]{6}$/, 'Enter the 6-digit code'),
  })
  .refine((d) => Boolean(d.identifier || d.mobile_number), {
    message: 'Mobile number or email is required',
  });

const completeProfileSchema = z.object({
  onboarding_token: z.string().min(10),
  full_name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  mobile_number: z.string().trim().optional(),
  upi_id: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/, 'Enter a valid UPI ID (e.g. name@okaxis)'),
  full_address: z.string().trim().min(3, 'Address is required').max(500),
  pin_code: z.string().trim().regex(/^[0-9]{6}$/, 'PIN code must be 6 digits'),
  state: z.string().trim().min(2, 'State is required').max(80),
  district: z.string().trim().min(2, 'District is required').max(80),
});

authRouter.post('/request-code', authLimiter, async (req, res, next) => {
  try {
    const parsed = requestCodeSchema.parse(req.body);
    const rawInput = (parsed.identifier || parsed.mobile_number || '').trim();
    const { key, isEmail } = normalizeIdentifier(rawInput);

    if (isEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) {
        throw badRequest('Enter a valid email address');
      }
    } else if (!/^[0-9+]{10,15}$/.test(key)) {
      throw badRequest('Enter a valid 10-digit mobile number or email address');
    }

    const db = getDb();
    const existingUser = await db.get<{
      id: string;
      email: string;
      mobile_number: string;
      is_suspended: number;
      suspended_reason: string | null;
    }>(
      isEmail ? 'SELECT * FROM users WHERE email = ?' : 'SELECT * FROM users WHERE mobile_number = ?',
      [key]
    );

    if (existingUser?.is_suspended) {
      throw unauthorized(existingUser.suspended_reason || 'Your account has been suspended');
    }

    const rawCode = String(crypto.randomInt(100000, 999999));
    const codeHash = hashToken(`${key}:${rawCode}`);
    const now = new Date();
    const expires = new Date(now.getTime() + 10 * 60 * 1000);

    await db.run(
      'UPDATE auth_verification_codes SET used_at = ? WHERE mobile_number = ? AND used_at IS NULL',
      [now.toISOString(), key]
    );
    await db.run(
      `INSERT INTO auth_verification_codes (id, mobile_number, code_hash, attempts, expires_at, created_at)
       VALUES (?, ?, ?, 0, ?, ?)`,
      [uuidv4(), key, codeHash, expires.toISOString(), now.toISOString()]
    );

    let deliveryStatus: 'sent' | 'unconfigured' | 'disabled' | 'failed' = 'unconfigured';
    let detail: string | undefined;

    // Strict channel routing: email input -> send ONLY to email via Resend; phone input -> send ONLY to WhatsApp
    if (isEmail) {
      const emailRes = await sendAccessCodeEmail(key, rawCode);
      deliveryStatus = emailRes.status;
      detail = emailRes.detail;
    } else {
      const waRes = await sendWhatsAppNotification(key, 'access_key', { key: rawCode });
      deliveryStatus = waRes.status;
      detail = waRes.detail;
    }

    // SECURITY: never send the login code back to the browser.
    // Only automated tests may receive it in the response.
    const exposeCodeForTests = env.isTest && !env.isProd;
    if (deliveryStatus !== 'sent' && !env.isProd && !env.isTest) {
      // Local development only: show on the server console (never in the client)
      console.warn(
        `[auth] Code delivery ${deliveryStatus} for ${isEmail ? 'email' : 'whatsapp'} user${detail ? ` (${detail})` : ''}. Dev code: ${rawCode}`
      );
    }

    res.json({
      success: true,
      data: {
        exists: Boolean(existingUser),
        channel: isEmail ? 'email' : 'whatsapp',
        delivery: deliveryStatus === 'sent' ? 'sent' : 'pending',
        ...(exposeCodeForTests ? { dev_code: rawCode } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-code', authLimiter, async (req, res, next) => {
  try {
    const parsed = verifyCodeSchema.parse(req.body);
    const rawInput = (parsed.identifier || parsed.mobile_number || '').trim();
    const { key, isEmail } = normalizeIdentifier(rawInput);
    const db = getDb();
    const nowIso = new Date().toISOString();

    const record = await db.get<{
      id: string;
      code_hash: string;
      attempts: number;
      expires_at: string;
      used_at: string | null;
    }>(
      `SELECT * FROM auth_verification_codes
       WHERE mobile_number = ? AND used_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [key]
    );

    if (!record || record.expires_at <= nowIso) {
      throw badRequest('Your code has expired. Please request a new one.');
    }

    if (record.attempts >= 5) {
      await db.run('UPDATE auth_verification_codes SET used_at = ? WHERE id = ?', [nowIso, record.id]);
      throw badRequest('Too many incorrect tries. Please request a new code.');
    }

    const expectedHash = hashToken(`${key}:${parsed.code}`);
    if (expectedHash !== record.code_hash) {
      await db.run('UPDATE auth_verification_codes SET attempts = attempts + 1 WHERE id = ?', [record.id]);
      throw unauthorized('Incorrect code. Please try again.');
    }

    await db.run('UPDATE auth_verification_codes SET used_at = ? WHERE id = ?', [nowIso, record.id]);

    const user = await db.get<{
      id: string;
      full_name: string;
      email: string;
      mobile_number: string;
      profile_image_url: string | null;
      email_verified: number;
      mobile_verified: number;
      is_suspended: number;
    }>(
      isEmail ? 'SELECT * FROM users WHERE email = ?' : 'SELECT * FROM users WHERE mobile_number = ?',
      [key]
    );

    if (user) {
      if (user.is_suspended) throw unauthorized('Your account has been suspended');
      if (isEmail && !user.email_verified) {
        await db.run('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?', [nowIso, user.id]);
      } else if (!isEmail && !user.mobile_verified) {
        await db.run('UPDATE users SET mobile_verified = 1, updated_at = ? WHERE id = ?', [nowIso, user.id]);
      }
      const admin = await db.get<{ role: string }>(
        'SELECT role FROM admin_users WHERE user_id = ? AND is_active = 1',
        [user.id]
      );
      await createSessionCookie(res, user.id, req);
      return res.json({
        success: true,
        data: {
          status: 'logged_in',
          user: {
            ...user,
            is_admin: Boolean(admin),
            admin_role: admin?.role ?? null,
          },
        },
      });
    }

    const onboardingToken = signOnboardingToken(key);
    return res.json({
      success: true,
      data: {
        status: 'needs_profile',
        identifier: key,
        identifier_type: isEmail ? 'email' : 'mobile',
        mobile_number: isEmail ? '' : key,
        onboarding_token: onboardingToken,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/complete-profile', authLimiter, async (req, res, next) => {
  try {
    const data = completeProfileSchema.parse(req.body);
    const verifiedIdentifier = verifyOnboardingToken(data.onboarding_token);
    if (!verifiedIdentifier) {
      throw unauthorized('Session expired. Please sign in again.');
    }

    const verifiedIsEmail = verifiedIdentifier.includes('@');
    const email = verifiedIsEmail ? verifiedIdentifier : data.email;
    const mobile = verifiedIsEmail
      ? normalizePhone(data.mobile_number || '')
      : verifiedIdentifier;

    if (!mobile || !/^[0-9+]{10,15}$/.test(mobile)) {
      throw badRequest('Enter a valid 10-digit mobile number');
    }

    const db = getDb();
    const now = new Date().toISOString();

    // If an account already exists with this email or mobile, link & sign in seamlessly instead of failing with conflict
    const existing = await db.get<{
      id: string;
      full_name: string;
      email: string;
      mobile_number: string;
      profile_image_url: string | null;
      email_verified: number;
      mobile_verified: number;
      is_suspended: number;
    }>('SELECT * FROM users WHERE email = ? OR mobile_number = ?', [email, mobile]);

    if (existing) {
      if (existing.is_suspended) throw unauthorized('Your account has been suspended');

      await db.transaction(async (tx) => {
        await tx.run(
          'UPDATE users SET full_name = ?, upi_id = ?, updated_at = ? WHERE id = ?',
          [data.full_name || existing.full_name, data.upi_id, now, existing.id]
        );
        const addr = await tx.get<{ id: string }>(
          'SELECT id FROM user_addresses WHERE user_id = ? AND is_primary = 1',
          [existing.id]
        );
        if (addr) {
          await tx.run(
            'UPDATE user_addresses SET full_address = ?, pin_code = ?, district = ?, state = ?, updated_at = ? WHERE id = ?',
            [data.full_address, data.pin_code, data.district, data.state, now, addr.id]
          );
        } else {
          await tx.run(
            `INSERT INTO user_addresses (id, user_id, full_address, pin_code, district, state, is_primary, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
            [uuidv4(), existing.id, data.full_address, data.pin_code, data.district, data.state, now, now]
          );
        }
      });

      const admin = await db.get<{ role: string }>(
        'SELECT role FROM admin_users WHERE user_id = ? AND is_active = 1',
        [existing.id]
      );
      await createSessionCookie(res, existing.id, req);
      return res.status(200).json({
        success: true,
        data: {
          user: {
            ...existing,
            full_name: data.full_name || existing.full_name,
            is_admin: Boolean(admin),
            admin_role: admin?.role ?? null,
          },
        },
      });
    }

    const userId = uuidv4();
    const randomPasswordHash = await hashPassword(generateSecureToken(24));

    await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO users (id, full_name, mobile_number, email, upi_id, password_hash, email_verified, mobile_verified, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, data.full_name, mobile, email, data.upi_id, randomPasswordHash, verifiedIsEmail ? 1 : 0, verifiedIsEmail ? 0 : 1, now, now]
      );

      await tx.run(
        `INSERT INTO user_addresses (id, user_id, full_address, pin_code, district, state, is_primary, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [uuidv4(), userId, data.full_address, data.pin_code, data.district, data.state, now, now]
      );

      await tx.run('INSERT INTO notification_preferences (id, user_id, updated_at) VALUES (?, ?, ?)', [
        uuidv4(),
        userId,
        now,
      ]);
    });

    await createSessionCookie(res, userId, req);
    void sendWelcomeEmail(email, data.full_name);

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: userId,
          full_name: data.full_name,
          email,
          mobile_number: mobile,
          profile_image_url: null,
          email_verified: verifiedIsEmail ? 1 : 0,
          mobile_verified: verifiedIsEmail ? 0 : 1,
          is_admin: false,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});
