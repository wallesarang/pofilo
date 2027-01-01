import { NextResponse } from 'next/server';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  extractRequestMeta,
  recordLoginFailure,
  timingSafeEqualString,
} from '@/lib/adminSecurity';

export async function POST(request) {
  const meta = extractRequestMeta(request);
  const rate = checkLoginRateLimit(`bypass:${meta.ip}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds), 'Cache-Control': 'private, no-store' } }
    );
  }

  const body = await request.json().catch(() => ({}));
  const password = typeof body?.password === 'string' ? body.password : '';
  const correct = process.env.COMING_SOON_PASSWORD;

  if (!correct || !timingSafeEqualString(password, correct)) {
    recordLoginFailure(`bypass:${meta.ip}`);
    return NextResponse.json({ error: 'Wrong password' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }

  clearLoginFailures(`bypass:${meta.ip}`);
  const res = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  res.cookies.set('cs_bypass', correct, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
    sameSite: 'lax',
  });
  return res;
}
