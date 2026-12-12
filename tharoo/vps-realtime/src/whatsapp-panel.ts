import crypto from 'node:crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { whatsappManager } from './whatsapp.js';
import { resendManager } from './resend.js';

const PANEL_COOKIE = 'saadho_wa_panel';

function getPanelPassword(): string {
  return process.env.WHATSAPP_PANEL_PASSWORD || '';
}

function getSigningSecret(): string {
  return process.env.REALTIME_INTERNAL_SECRET || 'dev-realtime-secret';
}

function signPanelCookie(): string {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 12;
  const payload = Buffer.from(JSON.stringify({ ok: true, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function isPanelAuthenticated(req: Request): boolean {
  const raw = req.cookies?.[PANEL_COOKIE];
  if (!raw || typeof raw !== 'string' || !raw.includes('.')) return false;
  const [payload, sig] = raw.split('.');
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { exp: number };
    return parsed.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function requirePanelAuth(req: Request, res: Response, next: NextFunction) {
  if (!getPanelPassword()) {
    return res.status(503).json({
      ok: false,
      error: 'WHATSAPP_PANEL_PASSWORD is not configured in VPS .env',
    });
  }
  if (!isPanelAuthenticated(req)) {
    return res.status(401).json({ ok: false, error: 'Panel login required' });
  }
  next();
}

export function createWhatsAppPanelRouter(): Router {
  const router = Router();

  router.post('/login', (req, res) => {
    const expected = getPanelPassword();
    if (!expected) {
      return res.status(503).json({
        ok: false,
        error: 'WHATSAPP_PANEL_PASSWORD is not configured on the VPS',
      });
    }
    const provided = String(req.body?.password || '');
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(401).json({ ok: false, error: 'Invalid password' });
    }

    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.cookie(PANEL_COOKIE, signPanelCookie(), {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      maxAge: 12 * 60 * 60 * 1000,
      path: '/whatsapp',
    });
    return res.json({ ok: true });
  });

  router.post('/logout-panel', (_req, res) => {
    res.clearCookie(PANEL_COOKIE, { path: '/whatsapp' });
    res.json({ ok: true });
  });

  router.get('/status', requirePanelAuth, (_req, res) => {
    res.json({ ok: true, ...whatsappManager.getStatus(), resend: resendManager.getStatus() });
  });

  router.post('/resend-config', requirePanelAuth, (req, res) => {
    const apiKey = String(req.body?.apiKey || '').trim();
    const fromEmail = String(req.body?.fromEmail || '').trim();
    if (!apiKey && !resendManager.getStatus().configured) {
      return res.status(400).json({ ok: false, error: 'Resend API key is required' });
    }
    resendManager.saveConfig(apiKey, fromEmail);
    return res.json({ ok: true, resend: resendManager.getStatus() });
  });

  router.post('/test-email', requirePanelAuth, async (req, res) => {
    const to = String(req.body?.to || '').trim();
    const subject = String(req.body?.subject || 'Test email from tharoo.shop').trim();
    const message = String(req.body?.message || 'Your Resend email bridge on THAROO is working!').trim();
    if (!to) {
      return res.status(400).json({ ok: false, error: 'Recipient email address is required' });
    }
    const result = await resendManager.sendEmail({
      to,
      subject,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;color:#1C2420;"><h2 style="color:#1B4332;">tharoo</h2><p>${message}</p></div>`,
    });
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.post('/connect', requirePanelAuth, async (_req, res) => {
    void whatsappManager.connect();
    res.json({ ok: true, ...whatsappManager.getStatus() });
  });

  router.post('/pair-code', requirePanelAuth, async (req, res) => {
    const phone = String(req.body?.phone || '').trim();
    if (!phone) {
      return res.status(400).json({ ok: false, error: 'Enter phone number for pairing code' });
    }
    const result = await whatsappManager.requestPairingCode(phone);
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.post('/disconnect', requirePanelAuth, async (_req, res) => {
    await whatsappManager.logout();
    res.json({ ok: true, ...whatsappManager.getStatus() });
  });

  router.post('/test-send', requirePanelAuth, async (req, res) => {
    const to = String(req.body?.to || '').trim();
    const message = String(req.body?.message || '').trim();
    if (!to || !message) {
      return res.status(400).json({ ok: false, error: 'Phone number and message are required' });
    }
    const result = await whatsappManager.sendMessage(to, message, true);
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.get('/', (req, res) => {
    const loggedIn = isPanelAuthenticated(req);
    const configured = Boolean(getPanelPassword());

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>THAROO VPS — WhatsApp Connect</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #F7F8F5; color: #1C2420; margin: 0; padding: 24px; }
    .card { max-width: 480px; margin: 32px auto; background: #fff; border: 1px solid #DCE3DF; border-radius: 18px; padding: 26px; box-shadow: 0 2px 10px rgba(0,0,0,.04); }
    h1 { margin: 0 0 4px; font-size: 20px; color: #1B4332; }
    p { margin: 0 0 16px; font-size: 13px; color: #5A6660; }
    input, textarea { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid #CBD5CF; border-radius: 10px; font-size: 14px; margin-bottom: 12px; }
    button { background: #1B4332; color: #fff; border: 0; padding: 10px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer; }
    button.secondary { background: #E6F0EB; color: #1B4332; }
    button.danger { background: #dc2626; color: #fff; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #E6F0EB; color: #1B4332; margin-bottom: 12px; }
    .badge.ok { background: #dcfce7; color: #166534; }
    .qr-box { text-align: center; padding: 16px; background: #FAFBFA; border: 1px dashed #CBD5CF; border-radius: 12px; margin-bottom: 16px; }
    .qr-box img { max-width: 240px; width: 100%; border-radius: 8px; }
    .pair-code { font-family: monospace; font-size: 22px; font-weight: 700; letter-spacing: 3px; color: #1B4332; background: #F2F7F4; padding: 10px 14px; border-radius: 10px; text-align: center; margin-bottom: 12px; display: none; }
    .err { color: #b91c1c; font-size: 13px; margin-bottom: 12px; }
    .ok-msg { color: #15803d; font-size: 13px; margin-bottom: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>tharoo WhatsApp Bridge</h1>
    <p>Direct Multi-Device Session</p>
    ${
      !configured
        ? `<div class="err">WHATSAPP_PANEL_PASSWORD is not set in vps-realtime/.env.</div>`
        : !loggedIn
          ? `<form id="loginForm">
               <div id="err" class="err"></div>
               <input id="pw" type="password" placeholder="Enter Panel Password" required />
               <button type="submit" style="width:100%">Unlock Panel</button>
             </form>
             <script>
               document.getElementById('loginForm').addEventListener('submit', async (e) => {
                 e.preventDefault();
                 const res = await fetch('/whatsapp/login', {
                   method: 'POST',
                   headers: { 'Content-Type': 'application/json' },
                   body: JSON.stringify({ password: document.getElementById('pw').value })
                 });
                 const data = await res.json();
                 if (data.ok) location.reload();
                 else document.getElementById('err').textContent = data.error || 'Login failed';
               });
             </script>`
          : `<div class="badge" id="statusBadge">Checking...</div>
             <div id="phoneInfo" style="font-size:14px;font-weight:600;color:#166534;margin-bottom:14px;"></div>
             <div id="lastErr" class="err"></div>

             <div id="pairingSection" style="display:none">
               <div class="qr-box" id="qrBox" style="display:none">
                 <p style="margin-bottom:8px;">Scan in WhatsApp → Linked Devices → Link a Device:</p>
                 <img id="qrImg" alt="WhatsApp QR Code" />
               </div>

               <div id="pairCodeDisplay" class="pair-code"></div>

               <div style="display:flex;gap:8px;margin-bottom:14px;">
                 <input id="pairPhone" type="text" placeholder="Or enter phone for 8-digit pairing code" style="margin-bottom:0;" />
                 <button id="pairBtn" type="button" class="secondary" style="white-space:nowrap;">Get Code</button>
               </div>
             </div>

             <div class="row">
               <button id="disconnectBtn" type="button" class="danger">Logout / Reset Session</button>
               <button id="logoutBtn" type="button" class="secondary">Lock Panel</button>
             </div>

             <hr style="border:0;border-top:1px solid #EEF2F0;margin:18px 0;" />
             <form id="testForm">
               <p style="font-weight:600;color:#1C2420;margin-bottom:8px;">Send Test WhatsApp</p>
               <input id="toPhone" type="text" placeholder="Mobile number (e.g. 9847000001)" required />
               <textarea id="toMsg" rows="2" placeholder="Hello from tharoo.shop!"></textarea>
               <div id="testResult" class="ok-msg"></div>
               <button type="submit">Send WhatsApp</button>
             </form>

             <hr style="border:0;border-top:1px solid #EEF2F0;margin:18px 0;" />
             <form id="resendConfigForm">
               <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                 <p style="font-weight:600;color:#1C2420;margin:0;">Resend Email Bridge</p>
                 <span id="resendBadge" class="badge" style="margin:0;">Checking...</span>
               </div>
               <input id="resendKey" type="password" placeholder="Resend API Key (re_xxxxxxxxx)" />
               <input id="resendFrom" type="text" placeholder="From (e.g. THAROO <no-reply@tharoo.shop>)" />
               <div id="resendSaveMsg" class="ok-msg"></div>
               <button type="submit" class="secondary">Save Resend Settings</button>
             </form>

             <form id="testEmailForm" style="margin-top:14px;">
               <p style="font-weight:600;color:#1C2420;margin-bottom:8px;">Send Test Email (Resend)</p>
               <input id="toEmail" type="email" placeholder="recipient@example.com" required />
               <div id="emailTestResult" class="ok-msg"></div>
               <button type="submit">Send Test Email</button>
             </form>

             <script>
               let lastQr = '';
               async function poll() {
                 try {
                   const res = await fetch('/whatsapp/status');
                   if (res.status === 401) { location.reload(); return; }
                   const d = await res.json();
                   const badge = document.getElementById('statusBadge');
                   const pairingSec = document.getElementById('pairingSection');
                   const qrBox = document.getElementById('qrBox');

                   if (d.ready) {
                     badge.className = 'badge ok';
                     badge.textContent = 'Connected & Ready';
                     document.getElementById('phoneInfo').textContent = d.phone ? 'Linked Number: ' + d.phone : '';
                     pairingSec.style.display = 'none';
                     document.getElementById('lastErr').textContent = '';
                   } else {
                     badge.className = 'badge';
                     badge.textContent = d.hasQr ? 'Waiting for QR Scan' : 'Connecting...';
                     document.getElementById('phoneInfo').textContent = '';
                     pairingSec.style.display = 'block';
                     document.getElementById('lastErr').textContent = d.lastError || '';

                     if (d.qr) {
                       qrBox.style.display = 'block';
                       if (d.qr !== lastQr) {
                         lastQr = d.qr;
                         document.getElementById('qrImg').src = d.qr;
                       }
                     } else {
                       qrBox.style.display = 'none';
                     }
                   }

                   if (d.resend) {
                     const rb = document.getElementById('resendBadge');
                     rb.className = d.resend.configured ? 'badge ok' : 'badge';
                     rb.textContent = d.resend.configured ? ('Ready (' + d.resend.maskedKey + ')') : 'Not Configured';
                     const rf = document.getElementById('resendFrom');
                     if (!rf.value && d.resend.fromEmail) rf.value = d.resend.fromEmail;
                   }
                 } catch {}
               }

               document.getElementById('resendConfigForm').onsubmit = async (e) => {
                 e.preventDefault();
                 const msg = document.getElementById('resendSaveMsg');
                 msg.className = 'ok-msg';
                 msg.textContent = 'Saving...';
                 const res = await fetch('/whatsapp/resend-config', {
                   method: 'POST',
                   headers: { 'Content-Type': 'application/json' },
                   body: JSON.stringify({
                     apiKey: document.getElementById('resendKey').value,
                     fromEmail: document.getElementById('resendFrom').value
                   })
                 });
                 const d = await res.json();
                 msg.className = d.ok ? 'ok-msg' : 'err';
                 msg.textContent = d.ok ? 'Resend settings saved!' : (d.error || 'Failed');
                 document.getElementById('resendKey').value = '';
                 poll();
               };

               document.getElementById('testEmailForm').onsubmit = async (e) => {
                 e.preventDefault();
                 const out = document.getElementById('emailTestResult');
                 out.className = 'ok-msg';
                 out.textContent = 'Sending email via Resend...';
                 const res = await fetch('/whatsapp/test-email', {
                   method: 'POST',
                   headers: { 'Content-Type': 'application/json' },
                   body: JSON.stringify({ to: document.getElementById('toEmail').value })
                 });
                 const d = await res.json();
                 out.className = d.ok ? 'ok-msg' : 'err';
                 out.textContent = d.ok ? ('Email sent! ID: ' + (d.id || 'ok')) : (d.error || 'Failed');
               };

               document.getElementById('pairBtn').onclick = async () => {
                 const phone = document.getElementById('pairPhone').value;
                 const box = document.getElementById('pairCodeDisplay');
                 box.style.display = 'block';
                 box.textContent = 'Requesting...';
                 const res = await fetch('/whatsapp/pair-code', {
                   method: 'POST',
                   headers: { 'Content-Type': 'application/json' },
                   body: JSON.stringify({ phone })
                 });
                 const d = await res.json();
                 box.textContent = d.ok ? d.code : (d.error || 'Failed');
               };

               document.getElementById('disconnectBtn').onclick = async () => {
                 if (confirm('Logout WhatsApp session and generate a fresh QR?')) {
                   lastQr = '';
                   await fetch('/whatsapp/disconnect', { method: 'POST' });
                   setTimeout(poll, 1200);
                 }
               };

               document.getElementById('logoutBtn').onclick = async () => {
                 await fetch('/whatsapp/logout-panel', { method: 'POST' });
                 location.reload();
               };

               document.getElementById('testForm').onsubmit = async (e) => {
                 e.preventDefault();
                 const out = document.getElementById('testResult');
                 out.className = 'ok-msg';
                 out.textContent = 'Sending...';
                 const res = await fetch('/whatsapp/test-send', {
                   method: 'POST',
                   headers: { 'Content-Type': 'application/json' },
                   body: JSON.stringify({
                     to: document.getElementById('toPhone').value,
                     message: document.getElementById('toMsg').value || 'Hello from tharoo.shop!'
                   })
                 });
                 const d = await res.json();
                 out.className = d.ok ? 'ok-msg' : 'err';
                 out.textContent = d.ok ? 'Sent!' : (d.error || 'Failed');
               };

               poll();
               setInterval(poll, 4000);
             </script>`
    }
  </div>
</body>
</html>`);
  });

  return router;
}
