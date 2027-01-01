import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { LOGIN_AUDIT_SETTINGS_KEY, scrubRemoteConnectSettings } from '@/lib/adminSecurity';
import { supabase } from '@/lib/supabase';

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

const PUBLIC_SETTINGS_KEYS = new Set([
  'social_links',
  'trusted_brands',
  'monetization_config',
  'remote_connect_settings',
  'coming_soon',
]);

const PROTECTED_SETTINGS_KEYS = new Set([LOGIN_AUDIT_SETTINGS_KEY]);

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key');

  const isPublicKey = Boolean(key && PUBLIC_SETTINGS_KEYS.has(key));
  const admin = await isAdmin();
  if (!isPublicKey && !admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }

  let query = supabase.from('settings').select('*');
  if (key) query = query.eq('key', key).single();
  const { data } = await query;

  let responseData = data || null;
  if (responseData && key === 'remote_connect_settings' && !admin) {
    responseData = {
      ...responseData,
      value: scrubRemoteConnectSettings(responseData.value),
    };
  }

  const headers =
    isPublicKey && key !== 'coming_soon' && !admin
      ? { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' }
      : { 'Cache-Control': 'private, no-store' };

  return NextResponse.json(responseData, { headers });
}

export async function PATCH(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const { key, value } = await request.json();
  if (typeof key !== 'string' || !key.trim() || PROTECTED_SETTINGS_KEYS.has(key.trim())) {
    return NextResponse.json({ error: 'Invalid or protected settings key' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const { data, error } = await supabase
    .from('settings')
    .upsert({ key: key.trim(), value }, { onConflict: 'key' })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: { 'Cache-Control': 'private, no-store' } });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
}
