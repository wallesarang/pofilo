import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export async function POST(req) {
  const store = await cookies();
  if (!(await verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { slug, isActive } = await req.json();
    const cleanSlug = String(slug || '').toLowerCase().trim();

    if (!cleanSlug) {
      return NextResponse.json({ error: 'Missing slug' }, { status: 400 });
    }

    if (supabase) {
      const { data, error } = await supabase
        .from('dynamic_qr_codes')
        .update({ is_active: Boolean(isActive), updated_at: new Date().toISOString() })
        .eq('slug', cleanSlug)
        .select();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, slug: cleanSlug, is_active: Boolean(isActive), data });
    }

    return NextResponse.json({ success: true, slug: cleanSlug, is_active: Boolean(isActive) });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
