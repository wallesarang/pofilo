import { env } from '../config/env.js';

export interface EmailSendResult {
  status: 'sent' | 'unconfigured' | 'failed';
  id?: string;
  detail?: string;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailSendResult> {
  // 1. Direct Resend API if RESEND_API_KEY is configured in backend env
  if (env.resend.isConfigured) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.resend.apiKey}`,
        },
        body: JSON.stringify({
          from: env.resend.fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
        signal: AbortSignal.timeout(8000),
      });

      const data = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
      if (!res.ok) {
        return { status: 'failed', detail: data?.message || `Resend returned HTTP ${res.status}` };
      }
      return { status: 'sent', id: data?.id };
    } catch (err) {
      return { status: 'failed', detail: err instanceof Error ? err.message : 'Network error' };
    }
  }

  // 2. Forward to VPS Realtime Resend Bridge (/internal/email/send) if configured in the VPS panel
  if (env.realtime.url) {
    try {
      const res = await fetch(`${env.realtime.url}/internal/email/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-secret': env.realtime.internalSecret,
        },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(8000),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; id?: string; error?: string } | null;
      if (res.ok && data?.ok) {
        return { status: 'sent', id: data.id };
      }
      return { status: 'unconfigured', detail: data?.error || 'Resend not configured on VPS bridge' };
    } catch (err) {
      return { status: 'failed', detail: err instanceof Error ? err.message : 'Network error' };
    }
  }

  return { status: 'unconfigured', detail: 'RESEND_API_KEY is not configured on the server' };
}

export async function sendWelcomeEmail(to: string, fullName: string): Promise<EmailSendResult> {
  return sendEmail({
    to,
    subject: 'Welcome to SAADHO Marketplace',
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;color:#1C2420;">
        <h2 style="color:#1B4332;">Welcome to SAADHO, ${fullName}!</h2>
        <p>Your account is ready. With one SAADHO account you can buy, sell, exchange, or give away reusable goods and materials.</p>
        <p><a href="${env.appUrl}/dashboard" style="display:inline-block;background:#1B4332;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Open Dashboard</a></p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, resetToken: string): Promise<EmailSendResult> {
  const resetUrl = `${env.appUrl}/forgot-password`;
  return sendEmail({
    to,
    subject: 'Reset your THAROO password',
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;color:#1C2420;">
        <h2 style="color:#1B4332;">Password Reset Request</h2>
        <p>Use the reset token below on the <a href="${resetUrl}">THAROO password reset page</a> (valid for 1 hour):</p>
        <p style="font-family:monospace;font-size:15px;background:#F2F7F4;padding:12px 14px;border-radius:8px;word-break:break-all;">${resetToken}</p>
        <p style="font-size:12px;color:#5A6660;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}

export async function sendAccessCodeEmail(to: string, code: string): Promise<EmailSendResult> {
  return sendEmail({
    to,
    subject: `${code} is your THAROO sign-in code`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;color:#1C2420;">
        <h2 style="color:#1B4332;">Your sign-in code</h2>
        <p>Enter this 6-digit number to continue on THAROO (valid for 10 minutes):</p>
        <p style="font-family:monospace;font-size:24px;font-weight:700;letter-spacing:4px;background:#F2F7F4;color:#1B4332;padding:14px 18px;border-radius:12px;display:inline-block;">${code}</p>
      </div>
    `,
  });
}
