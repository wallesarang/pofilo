import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { LOGIN_AUDIT_SETTINGS_KEY } from '@/lib/adminSecurity';

export const dynamic = 'force-dynamic';

const noStoreHeaders = { 'Cache-Control': 'private, no-store' };

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

/**
 * GET /api/admin/login-alerts
 * Returns recent admin login/security audit events (read-only).
 */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  }

  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', LOGIN_AUDIT_SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      console.error('[GET /api/admin/login-alerts]', error.message);
      return NextResponse.json({ error: 'Failed to load security audit log.' }, { status: 500, headers: noStoreHeaders });
    }

    const alerts = Array.isArray(data?.value?.entries) ? data.value.entries : [];
    const summary = alerts.reduce(
      (acc, item) => {
        if (item?.status === 'success') acc.success += 1;
        else if (item?.status === 'locked') acc.locked += 1;
        else if (item?.status === 'failed' || item?.status === 'password_check_failed') acc.failed += 1;
        return acc;
      },
      { total: alerts.length, success: 0, failed: 0, locked: 0 }
    );

    return NextResponse.json(
      {
        alerts,
        summary,
        emailAlertsConfigured: Boolean(process.env.RESEND_API_KEY),
      },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error('[GET /api/admin/login-alerts]', err?.message || err);
    return NextResponse.json({ error: 'Failed to load security audit log.' }, { status: 500, headers: noStoreHeaders });
  }
}
