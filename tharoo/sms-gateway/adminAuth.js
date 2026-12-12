/**
 * Admin Session Authentication for WhatsApp QR / Linking Console
 * Reads ADMIN_PASSWORD and SESSION_SECRET strictly from process.env (.env).
 * Uses signed HttpOnly cookies (HMAC-SHA256) — zero secrets ever exposed to HTML.
 */

const crypto = require('crypto');

const COOKIE_NAME = 'nof_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function getSecret() {
    return process.env.SESSION_SECRET || process.env.GATEWAY_API_KEY || '';
}

function getAdminPassword() {
    return process.env.ADMIN_PASSWORD || '';
}

function safeEqual(a, b) {
    const bufA = Buffer.from(String(a || ''), 'utf8');
    const bufB = Buffer.from(String(b || ''), 'utf8');
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(req) {
    const header = req.headers?.cookie || '';
    const map = {};
    header.split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx > 0) {
            const k = part.slice(0, idx).trim();
            const v = part.slice(idx + 1).trim();
            map[k] = decodeURIComponent(v);
        }
    });
    return map;
}

function createSessionToken() {
    const secret = getSecret();
    const exp = Date.now() + SESSION_TTL_MS;
    const payload = `admin:${exp}`;
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    return `${payload}.${sig}`;
}

function verifySessionToken(token) {
    if (!token || typeof token !== 'string') return false;
    const secret = getSecret();
    if (!secret) return false;
    const dotIdx = token.lastIndexOf('.');
    if (dotIdx <= 0) return false;
    const payload = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    if (!safeEqual(sig, expected)) return false;

    const parts = payload.split(':');
    const exp = parseInt(parts[1] || '0', 10);
    return Number.isFinite(exp) && exp > Date.now();
}

function hasValidGatewayKey(req) {
    const configuredKey = process.env.GATEWAY_API_KEY;
    if (!configuredKey) return false;
    const providedKey =
        req.headers?.['x-gateway-key'] ||
        req.headers?.authorization?.replace(/^Bearer\s+/i, '') ||
        req.query?.key;
    return safeEqual(providedKey, configuredKey);
}

function isAdminAuthenticated(req) {
    if (hasValidGatewayKey(req)) return true;
    const cookies = parseCookies(req);
    return verifySessionToken(cookies[COOKIE_NAME]);
}

function verifyAdminPassword(password) {
    const configured = getAdminPassword();
    if (!configured) return false;
    return safeEqual(password, configured);
}

function setAdminSessionCookie(res) {
    const token = createSessionToken();
    const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}`
    );
}

function clearAdminSessionCookie(res) {
    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
    );
}

function renderAdminLoginPage(errorMessage = '') {
    const errHtml = errorMessage
        ? `<div class="err">${String(errorMessage).replace(/[<>&"]/g, '')}</div>`
        : '';
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin Login — NEWOLDFINDS Gateway</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Inter', sans-serif; }
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0f172a; color: #0f172a; padding: 20px; }
    .card { width: 100%; max-width: 380px; background: #fff; border-radius: 20px; padding: 28px 24px; box-shadow: 0 20px 50px rgba(0,0,0,0.35); }
    .brand { font-size: 13px; letter-spacing: 2.5px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 6px; }
    h1 { margin: 0 0 6px; font-size: 22px; font-weight: 800; color: #0f172a; }
    p { margin: 0 0 20px; font-size: 13px; color: #64748b; }
    label { display: block; font-size: 12px; font-weight: 700; color: #334155; margin-bottom: 6px; }
    input[type="password"] { width: 100%; padding: 12px 14px; border: 1.5px solid #e2e8f0; border-radius: 12px; font-size: 14px; outline: none; transition: border-color .15s; }
    input[type="password"]:focus { border-color: #0f172a; }
    button { margin-top: 14px; width: 100%; padding: 13px; border: 0; border-radius: 12px; background: #dc2626; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; }
    button:hover { background: #b91c1c; }
    .err { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; padding: 10px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 600; margin-bottom: 14px; }
    .foot { margin-top: 18px; text-align: center; font-size: 11px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">NEWOLDFINDS</div>
    <h1>WhatsApp QR Admin</h1>
    <p>Enter admin password to access QR linking &amp; session controls.</p>
    ${errHtml}
    <form method="POST" action="/api/admin/login">
      <label for="password">Admin Password</label>
      <input id="password" name="password" type="password" placeholder="Enter password" required autofocus />
      <button type="submit">Unlock QR Console</button>
    </form>
    <div class="foot">Powered by THEPOS</div>
  </div>
</body>
</html>`;
}

module.exports = {
    isAdminAuthenticated,
    verifyAdminPassword,
    setAdminSessionCookie,
    clearAdminSessionCookie,
    renderAdminLoginPage,
};
