import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { extractRequestMeta, sendAdminLoginAlert, timingSafeEqualString } from '@/lib/adminSecurity';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const noStoreHeaders = { 'Cache-Control': 'private, no-store' };

export async function POST(request) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!(await verifyAdminToken(token))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  }

  const { currentPassword, newPassword } = await request.json().catch(() => ({}));
  const expected = process.env.ADMIN_PASSWORD;

  if (!expected || !timingSafeEqualString(typeof currentPassword === 'string' ? currentPassword : '', expected)) {
    const meta = extractRequestMeta(request);
    await sendAdminLoginAlert({
      status: 'password_check_failed',
      meta,
      attempts: 1,
      reason: 'Wrong current password submitted on change-password endpoint',
      supabaseClient: supabase,
      resendClient: resend,
    });
    return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400, headers: noStoreHeaders });
  }

  if (typeof newPassword !== 'string' || newPassword.length < 12) {
    return NextResponse.json(
      { error: 'New password must be at least 12 characters' },
      { status: 400, headers: noStoreHeaders }
    );
  }

  return NextResponse.json(
    {
      success: true,
      message: 'Password validated. Update ADMIN_PASSWORD in Vercel Environment Variables and redeploy to apply it.',
    },
    { headers: noStoreHeaders }
  );
}
