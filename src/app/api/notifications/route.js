import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAdminToken } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { createNotification } from '@/lib/notifications';

async function checkAdmin() {
  const store = await cookies();
  const token = store.get('admin_token')?.value;
  return await verifyAdminToken(token);
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedAll = searchParams.get('all') === 'true';
    const isAdmin = requestedAll ? await checkAdmin() : false;
    const wantAll = requestedAll && isAdmin;
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    let query = supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(Math.min(limit, 50));

    if (!wantAll) {
      query = query.eq('visible', true);
    }

    const { data: notifications, error } = await query;

    if (error) {
      console.warn('[GET /api/notifications] Query error:', error.message);
      return NextResponse.json([]);
    }

    const headers = wantAll
      ? { 'Cache-Control': 'private, no-store' }
      : { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' };

    return NextResponse.json(notifications || [], { headers });
  } catch (error) {
    console.error('[GET /api/notifications]', error.message);
    return NextResponse.json([]);
  }
}

export async function POST(request) {
  if (!(await checkAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { title, message, type, link, image_url, visible } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const notification = await createNotification({
      title: title.trim(),
      message: message ? message.trim() : '',
      type: type || 'custom',
      link: link || '',
      image_url: image_url || '',
      visible: visible !== undefined ? visible : true,
    });

    if (!notification) {
      // Direct insert fallback if helper had warning
      const { data, error } = await supabase
        .from('notifications')
        .insert([{
          title: title.trim(),
          message: message ? message.trim() : '',
          type: type || 'custom',
          link: link || '',
          image_url: image_url || '',
          visible: visible !== undefined ? visible : true,
        }])
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json(data, { status: 201 });
    }

    return NextResponse.json(notification, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
