import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';
import { ADMIN_COOKIE_NAME, buildAdminCookieOptions, signAdminToken } from '@/lib/auth';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  extractRequestMeta,
  isSameOriginRequest,
  recordLoginFailure,
  sendAdminLoginAlert,
  timingSafeEqualString,
} from '@/lib/adminSecurity';

export const dynamic = 'force-dynamic';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const noStoreHeaders = { 'Cache-Control': 'private, no-store' };

export async function POST(request) {
  try {
    if (!process.env.ADMIN_PASSWORD || !process.env.JWT_SECRET) {
      return NextResponse.json(
        { error: 'Admin login is not configured. Set ADMIN_PASSWORD and JWT_SECRET in the deployment environment.' },
        { status: 503, headers: noStoreHeaders }
      );
    }

    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { error: 'Cross-origin login requests are blocked.' },
        { status: 403, headers: noStoreHeaders }
      );
    }

    const meta = extractRequestMeta(request);
    const rate = checkLoginRateLimit(meta.ip);

    if (!rate.allowed) {
      await sendAdminLoginAlert({
        status: 'locked',
        meta,
        attempts: rate.attempts,
        reason: 'Login blocked due to active IP lockout',
        supabaseClient: supabase,
        resendClient: resend,
      });

      const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
          retryAfterSeconds: rate.retryAfterSeconds,
          locked: true,
        },
        {
          status: 429,
          headers: {
            ...noStoreHeaders,
            'Retry-After': String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const body = await request.json().catch(() => ({}));
    const password = typeof body?.password === 'string' ? body.password : '';
    const expectedPassword = process.env.ADMIN_PASSWORD;

    if (!timingSafeEqualString(password, expectedPassword)) {
      const failure = recordLoginFailure(meta.ip);

      await sendAdminLoginAlert({
        status: failure.locked ? 'locked' : 'failed',
        meta,
        attempts: failure.attempts,
        reason: failure.locked
          ? 'Max failed attempts reached; IP locked out'
          : 'Invalid password',
        supabaseClient: supabase,
        resendClient: resend,
      });

      if (failure.locked) {
        const minutes = Math.max(1, Math.ceil(failure.retryAfterSeconds / 60));
        return NextResponse.json(
          {
            error: `Too many failed attempts. Locked out for ${minutes} minute${minutes === 1 ? '' : 's'}.`,
            retryAfterSeconds: failure.retryAfterSeconds,
            locked: true,
          },
          {
            status: 429,
            headers: {
              ...noStoreHeaders,
              'Retry-After': String(failure.retryAfterSeconds),
            },
          }
        );
      }

      return NextResponse.json(
        {
          error: `Invalid password. ${failure.remaining} attempt${failure.remaining === 1 ? '' : 's'} remaining before lockout.`,
          remainingAttempts: failure.remaining,
        },
        { status: 401, headers: noStoreHeaders }
      );
    }

    clearLoginFailures(meta.ip);
    const token = await signAdminToken();

    await sendAdminLoginAlert({
      status: 'success',
      meta,
      attempts: Math.max(1, rate.attempts + 1),
      reason: 'Authenticated via admin password',
      supabaseClient: supabase,
      resendClient: resend,
    });

    const res = NextResponse.json({ success: true }, { headers: noStoreHeaders });
    res.cookies.set(ADMIN_COOKIE_NAME, token, buildAdminCookieOptions());
    return res;
  } catch (err) {
    console.error('[ADMIN LOGIN API ERROR]:', err?.message || err);
    return NextResponse.json(
      { error: 'Unable to process sign-in request.' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
