import { SignJWT, jwtVerify } from 'jose';

export function getJwtSecret() {
  const secretStr = process.env.JWT_SECRET || 'sarang-portfolio-secret-key-31773f9e-93b8-430f-982a-df2d432d0264-auth-token';
  return new TextEncoder().encode(secretStr);
}

export async function signAdminToken() {
  const secret = getJwtSecret();
  return await new SignJWT({ admin: true })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('7d')
    .sign(secret);
}

export async function verifyAdminToken(token) {
  if (!token) return false;
  try {
    const secret = getJwtSecret();
    const { payload } = await jwtVerify(token, secret);
    return !!payload?.admin;
  } catch {
    return false;
  }
}
