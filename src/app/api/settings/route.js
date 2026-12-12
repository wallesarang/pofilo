import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { supabase } from '@/lib/supabase';

async function isAdmin() {
  const store = await cookies();
  const token = store.get('admin_token')?.value;
  if (!token) return false;
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    await jwtVerify(token, secret);
    return true;
  } catch { return false; }
}

const PUBLIC_SETTINGS_KEYS = new Set([
  'social_links',
  'trusted_brands',
  'monetization_config',
  'remote_connect_settings',
  'coming_soon',
]);

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key');

  const isPublicKey = Boolean(key && PUBLIC_SETTINGS_KEYS.has(key));
  if (!isPublicKey && !(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let query = supabase.from('settings').select('*');
  if (key) query = query.eq('key', key).single();
  const { data } = await query;

  const headers =
    isPublicKey && key !== 'coming_soon'
      ? { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' }
      : { 'Cache-Control': 'private, no-store' };

  return NextResponse.json(data || null, { headers });
}

export async function PATCH(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { key, value } = await request.json();
  const { data, error } = await supabase
    .from('settings')
    .upsert({ key, value }, { onConflict: 'key' })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
