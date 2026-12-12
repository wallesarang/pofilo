import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(req) {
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

