import test from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';
import {
  ADMIN_JWT_AUDIENCE,
  ADMIN_JWT_ISSUER,
  signAdminToken,
  verifyAdminToken,
} from '../src/lib/auth.js';
import {
  MAX_LOGIN_ATTEMPTS,
  buildLoginAlertEmail,
  checkLoginRateLimit,
  clearLoginFailures,
  escapeHtml,
  isSameOriginRequest,
  isSafeSubPath,
  recordLoginFailure,
  resetLoginRateLimits,
  sanitizePostgrestId,
  scrubRemoteConnectSettings,
  sendAdminLoginAlert,
  shouldSendFailureEmail,
  timingSafeEqualString,
} from '../src/lib/adminSecurity.js';

function makeRequest(headers = {}) {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    headers: {
      get(name) {
        return lower[name.toLowerCase()] ?? null;
      },
    },
  };
}

test('timingSafeEqualString handles match, mismatch, length mismatch, and empties', () => {
  assert.equal(timingSafeEqualString('super-secret-pass', 'super-secret-pass'), true);
  assert.equal(timingSafeEqualString('super-secret-pass', 'super-secret-pasS'), false);
  assert.equal(timingSafeEqualString('short', 'much-longer-string'), false);
  assert.equal(timingSafeEqualString('', ''), false);
  assert.equal(timingSafeEqualString(null, 'abc'), false);
  assert.equal(timingSafeEqualString('abc', undefined), false);
});

test('escapeHtml neutralizes HTML injection payloads', () => {
  const escaped = escapeHtml('<script>alert("x&y")</script>\'');
  assert.equal(escaped, '&lt;script&gt;alert(&quot;x&amp;y&quot;)&lt;/script&gt;&#39;');
});

test('sanitizePostgrestId rejects filter injection characters', () => {
  assert.equal(sanitizePostgrestId('pay_123-ABC'), 'pay_123-ABC');
  assert.equal(sanitizePostgrestId('123,role.eq.admin'), null);
  assert.equal(sanitizePostgrestId('id.eq.1)or('), null);
  assert.equal(sanitizePostgrestId(''), null);
});

test('isSafeSubPath blocks traversal and invalid segments', () => {
  assert.equal(isSafeSubPath('orders/list'), true);
  assert.equal(isSafeSubPath('stats'), true);
  assert.equal(isSafeSubPath('../secret'), false);
  assert.equal(isSafeSubPath('orders/../../etc'), false);
  assert.equal(isSafeSubPath('/absolute'), false);
  assert.equal(isSafeSubPath('bad\\path'), false);
  assert.equal(isSafeSubPath('bad\0path'), false);
});

test('scrubRemoteConnectSettings strips credentials', () => {
  const scrubbed = scrubRemoteConnectSettings({
    apkUrl: 'https://example.com/app.apk',
    cnameDomain: 'https://remote.example.com',
    deviceName: 'StudioMac',
    agentUser: 'admin',
    agentPassword: 'secret-password',
    token: 'should-not-leak',
  });
  assert.deepEqual(scrubbed, {
    apkUrl: 'https://example.com/app.apk',
    cnameDomain: 'https://remote.example.com',
    deviceName: 'StudioMac',
  });
});

test('login rate limiter locks IP after MAX_LOGIN_ATTEMPTS and resets cleanly', () => {
  resetLoginRateLimits();
  const ip = '203.0.113.10';
  const t0 = 1_700_000_000_000;

  assert.equal(checkLoginRateLimit(ip, t0).allowed, true);

  for (let i = 1; i < MAX_LOGIN_ATTEMPTS; i++) {
    const res = recordLoginFailure(ip, t0 + i * 1000);
    assert.equal(res.locked, false);
    assert.equal(res.attempts, i);
  }

  const finalFail = recordLoginFailure(ip, t0 + 10_000);
  assert.equal(finalFail.locked, true);
  assert.ok(finalFail.retryAfterSeconds > 0);

  const blocked = checkLoginRateLimit(ip, t0 + 15_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.locked, true);

  // After lockout window expires, IP is allowed again
  const afterExpiry = checkLoginRateLimit(ip, t0 + 10_000 + 16 * 60 * 1000);
  assert.equal(afterExpiry.allowed, true);

  // clearLoginFailures clears active failure count
  recordLoginFailure(ip, t0 + 20 * 60 * 1000);
  clearLoginFailures(ip);
  assert.equal(checkLoginRateLimit(ip, t0 + 20 * 60 * 1000).attempts, 0);
});

test('isSameOriginRequest allows same-origin and blocks cross-origin browser requests', () => {
  assert.equal(
    isSameOriginRequest(makeRequest({ origin: 'https://www.5araang.in', host: 'www.5araang.in' })),
    true
  );
  assert.equal(
    isSameOriginRequest(makeRequest({ origin: 'https://evil.example', host: 'www.5araang.in' })),
    false
  );
  assert.equal(isSameOriginRequest(makeRequest({ host: 'www.5araang.in' })), true);
});

test('buildLoginAlertEmail escapes untrusted metadata and includes key fields', () => {
  const { subject, html } = buildLoginAlertEmail({
    status: 'failed',
    attempts: 2,
    reason: '<img src=x onerror=alert(1)>',
    meta: {
      ip: '198.51.100.42',
      location: 'Kochi, IN',
      userAgent: '<b>BadUA</b>',
      istTime: '2027-01-02 02:00:00 IST',
    },
  });
  assert.match(subject, /Failed Admin Login Attempt/);
  assert.match(html, /198\.51\.100\.42/);
  assert.match(html, /Kochi, IN/);
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;b&gt;BadUA&lt;/b&gt;'));
});

test('sendAdminLoginAlert persists audit entry and sends email via mocked clients', async () => {
  resetLoginRateLimits();
  let stored = null;
  let sentEmail = null;

  const mockSupabase = {
    from(table) {
      assert.equal(table, 'settings');
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return { data: stored ? { value: stored } : null };
                },
              };
            },
          };
        },
        async upsert(payload) {
          stored = payload.value;
          return { error: null };
        },
      };
    },
  };

  const mockResend = {
    emails: {
      async send(msg) {
        sentEmail = msg;
        return { data: { id: 'email_123' }, error: null };
      },
    },
  };

  const result = await sendAdminLoginAlert({
    status: 'success',
    attempts: 1,
    reason: 'Authenticated via admin password',
    meta: {
      ip: '198.51.100.77',
      location: 'Bengaluru, IN',
      userAgent: 'Mozilla/5.0',
      timestamp: '2027-01-02T01:00:00.000Z',
      istTime: '2027-01-02 06:30:00 IST',
    },
    supabaseClient: mockSupabase,
    resendClient: mockResend,
    adminEmail: 'owner@example.com',
  });

  assert.equal(result.auditSaved, true);
  assert.equal(result.emailSent, true);
  assert.equal(stored.entries.length, 1);
  assert.equal(stored.entries[0].ip, '198.51.100.77');
  assert.equal(sentEmail.to, 'owner@example.com');
  assert.match(sentEmail.subject, /Admin Login Detected/);

  // Throttle repeated failed emails beyond attempt 3 inside cooldown window
  assert.equal(shouldSendFailureEmail('198.51.100.99', 'failed', 1), true);
  assert.equal(shouldSendFailureEmail('198.51.100.99', 'locked', 5), true);
});

test('JWT signing & verification enforce admin claim, issuer, audience, and HS256', async () => {
  const prevSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-only-very-long-signing-secret-0123456789abcdef';

  try {
    const validToken = await signAdminToken();
    assert.equal(await verifyAdminToken(validToken), true);

    const secretBytes = new TextEncoder().encode(process.env.JWT_SECRET);

    // Missing admin claim
    const noAdmin = await new SignJWT({ role: 'user' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(ADMIN_JWT_ISSUER)
      .setAudience(ADMIN_JWT_AUDIENCE)
      .setExpirationTime('1h')
      .sign(secretBytes);
    assert.equal(await verifyAdminToken(noAdmin), false);

    // Wrong issuer
    const wrongIss = await new SignJWT({ admin: true })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('other-issuer')
      .setAudience(ADMIN_JWT_AUDIENCE)
      .setExpirationTime('1h')
      .sign(secretBytes);
    assert.equal(await verifyAdminToken(wrongIss), false);

    // Wrong audience
    const wrongAud = await new SignJWT({ admin: true })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(ADMIN_JWT_ISSUER)
      .setAudience('other-audience')
      .setExpirationTime('1h')
      .sign(secretBytes);
    assert.equal(await verifyAdminToken(wrongAud), false);

    // Tampered token
    assert.equal(await verifyAdminToken(`${validToken}x`), false);
    assert.equal(await verifyAdminToken(''), false);
  } finally {
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});
