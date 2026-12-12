import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://nxkdzpjoniidfjigiidf.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(req) {
  try {
    const { email } = await req.json();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400, headers: corsHeaders });
    }

    // 1. If Render backend URL is configured in env, proxy to Render
    const renderApiUrl = process.env.RENDER_OTP_API_URL || process.env.VITE_RENDER_OTP_API_URL;
    if (renderApiUrl && renderApiUrl.trim()) {
      try {
        const renderRes = await fetch(`${renderApiUrl.replace(/\/$/, '')}/api/auth/otp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail }),
          signal: AbortSignal.timeout(8000),
        });
        if (renderRes.ok) {
          const data = await renderRes.json();
          return NextResponse.json(data);
        }
      } catch (renderErr) {
        console.warn('Render OTP proxy error, falling back to built-in handler:', renderErr);
      }
    }

    // 2. Generate secure 6-digit numeric OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = Date.now() + 10 * 60 * 1000; // 10 minutes

    // 3. Store OTP in qr_users record in Supabase
    const { data: existingUser } = await supabase
      .from('qr_users')
      .select('id, user_code, name')
      .eq('email', cleanEmail)
      .maybeSingle();

    const cleanName = cleanEmail.split('@')[0].replace(/[^a-z0-9]/g, '');
    const userCode = existingUser?.user_code || `${cleanName || 'usr'}_${Math.random().toString(36).substring(2, 8)}`;

    const { error: upsertErr } = await supabase
      .from('qr_users')
      .upsert({
        email: cleanEmail,
        user_code: userCode,
        name: existingUser?.name || cleanName,
        password_hash: `OTP_${otp}_${expiry}`,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'email' });

    if (upsertErr) {
      console.warn('Supabase OTP store note:', upsertErr.message);
    }

    // 4. Send Email via Resend with Premium QRWALLA Design
    let emailSent = false;
    let fromEmail = process.env.RESEND_FROM_EMAIL || 'QRWALLA <otp@qrwalla.in>';

    if (resend) {
      const emailHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${otp} - QRWALLA Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #060608; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #FAFAFA; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #060608; padding: 40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 500px; background-color: #0D0D11; border: 1px solid #23232A; border-radius: 20px; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.04); overflow: hidden;">
          
          <!-- Top Accent Gradient Line -->
          <tr>
            <td height="4" style="background: linear-gradient(90deg, #22C55E 0%, #10B981 50%, #059669 100%); line-height: 4px; font-size: 4px;">&nbsp;</td>
          </tr>

          <!-- Header / Brand -->
          <tr>
            <td style="padding: 36px 36px 20px 36px; text-align: center;">
              <table role="presentation" border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 0 auto 14px auto;">
                <tr>
                  <td style="background-color: rgba(34, 197, 94, 0.12); border: 1px solid rgba(34, 197, 94, 0.3); border-radius: 12px; padding: 8px 12px;">
                    <span style="font-family: monospace; font-size: 16px; font-weight: 800; color: #22C55E; letter-spacing: -0.02em;">[◈]</span>
                    <span style="font-size: 15px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.01em; margin-left: 6px;">QRWALLA</span>
                  </td>
                </tr>
              </table>
              <h1 style="font-size: 24px; font-weight: 700; color: #FFFFFF; margin: 0 0 6px 0; letter-spacing: -0.02em;">
                Verification Code
              </h1>
              <p style="font-size: 13.5px; color: #A1A1AA; margin: 0; line-height: 1.5;">
                Enter this 6-digit code to complete sign-in for <span style="color: #FAFAFA; font-weight: 600;">${cleanEmail}</span>
              </p>
            </td>
          </tr>

          <!-- OTP Code Box -->
          <tr>
            <td style="padding: 10px 36px 24px 36px;">
              <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #050507; border: 1px solid #27272A; border-radius: 14px; text-align: center;">
                <tr>
                  <td style="padding: 26px 16px;">
                    <div style="font-size: 10.5px; text-transform: uppercase; font-weight: 700; letter-spacing: 0.12em; color: #71717A; margin-bottom: 8px;">
                      ONE-TIME PASSCODE
                    </div>
                    <div style="font-family: 'JetBrains Mono', 'SF Mono', Consolas, Menlo, Monaco, monospace; font-size: 42px; font-weight: 800; letter-spacing: 12px; color: #22C55E; padding-left: 12px; line-height: 1.2;">
                      ${otp}
                    </div>
                    <div style="margin-top: 14px;">
                      <span style="display: inline-block; font-size: 11px; font-weight: 600; color: #A1A1AA; background-color: #16161C; border: 1px solid #27272A; border-radius: 999px; padding: 4px 12px;">
                        ⏱ Valid for 10 minutes
                      </span>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Security Notice -->
          <tr>
            <td style="padding: 0 36px 32px 36px;">
              <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: rgba(255, 255, 255, 0.02); border: 1px dashed rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 12px 16px;">
                <tr>
                  <td style="font-size: 11.5px; color: #71717A; line-height: 1.5;">
                    🔒 <strong style="color: #A1A1AA;">Security Tip:</strong> QRWALLA staff will never ask for your verification code. If you did not request this email, no action is needed and your account remains safe.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 36px; background-color: #08080A; border-top: 1px solid #1C1C22; text-align: center;">
              <p style="font-size: 12px; color: #71717A; margin: 0 0 6px 0; font-weight: 500;">
                QRWALLA • Free Dynamic QR Code & App Opener Platform
              </p>
              <p style="font-size: 11px; color: #52525B; margin: 0;">
                <a href="https://qrwalla.in" target="_blank" style="color: #22C55E; text-decoration: none; font-weight: 600;">qrwalla.in</a>
                &nbsp;•&nbsp;
                <a href="https://qrwalla.in/dashboard" target="_blank" style="color: #71717A; text-decoration: none;">Dashboard</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `;

      try {
        const sendRes = await resend.emails.send({
          from: fromEmail,
          to: cleanEmail,
          subject: `${otp} is your QRWALLA verification code`,
          html: emailHtml,
          text: `Your QRWALLA verification code is: ${otp}\n\nThis code expires in 10 minutes.\nIf you did not request this code, you can safely ignore this email.\n\n— QRWALLA (www.qrwalla.in)`,
        });

        if (sendRes.error) {
          console.warn('Resend primary domain error:', sendRes.error.message);
          // If custom domain has a temporary DNS or permission issue, fallback gracefully
          if (fromEmail !== 'QRWALLA <onboarding@resend.dev>') {
            const fallbackRes = await resend.emails.send({
              from: 'QRWALLA <onboarding@resend.dev>',
              to: cleanEmail,
              subject: `${otp} is your QRWALLA verification code`,
              html: emailHtml,
            });
            if (!fallbackRes.error) emailSent = true;
          }
        } else {
          emailSent = true;
        }
      } catch (mailErr) {
        console.warn('Resend send exception:', mailErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: emailSent
        ? 'Verification code sent to your email.'
        : 'Verification code generated. Please check your email.',
      devHint: !emailSent ? `Dev OTP: ${otp}` : undefined,
    }, { headers: corsHeaders });
  } catch (err) {
    console.error('OTP Send error:', err);
    return NextResponse.json({ error: 'Failed to send verification code. Please try again.' }, { status: 500, headers: corsHeaders });
  }
}
