import { SignJWT, jwtVerify } from 'jose';

export const ADMIN_COOKIE_NAME = 'admin_token';
export const ADMIN_JWT_ISSUER = '5araang-admin';
export const ADMIN_JWT_AUDIENCE = '5araang-admin-panel';
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

export function getJwtSecret() {
  const secretStr = process.env.JWT_SECRET;
  if (!secretStr) throw new Error('JWT_SECRET is not configured');
  return new TextEncoder().encode(secretStr);
}

export function buildAdminCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: ADMIN_SESSION_MAX_AGE,
    path: '/',
  };
}

export async function signAdminToken() {
  const secret = getJwtSecret();
  const jti =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return await new SignJWT({ admin: true })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer(ADMIN_JWT_ISSUER)
    .setAudience(ADMIN_JWT_AUDIENCE)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(secret);
}

export async function verifyAdminToken(token) {
  if (!token) return false;
  try {
    const secret = getJwtSecret();
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      issuer: ADMIN_JWT_ISSUER,
      audience: ADMIN_JWT_AUDIENCE,
    });
    return payload?.admin === true;
  } catch {
    return false;
  }
}
