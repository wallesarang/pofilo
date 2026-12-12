import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { supabase } from '@/lib/supabase';
import { triggerInstantIndexing } from '@/lib/indexing';
import { slugify } from '@/lib/slugify';
import { createNotification } from '@/lib/notifications';

async function isAdmin() {
  const store = await cookies();
  const token = store.get('admin_token')?.value;
  if (!token) return false;
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedAll = searchParams.get('all') === 'true';
  const admin = requestedAll ? await isAdmin() : false;
  const wantAll = requestedAll && admin;

  let query = supabase
    .from('open_source_projects')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (!wantAll) {
    query = query.eq('visible', true);
  }

  const { data: projects } = await query;
  const headers = wantAll
    ? { 'Cache-Control': 'private, no-store' }
    : { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' };
  return NextResponse.json(projects || [], { headers });
}

export async function POST(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json();
  const { data: project, error } = await supabase
    .from('open_source_projects')
    .insert([body])
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  triggerInstantIndexing([
    'https://5araang.in/open-source',
    'https://5araang.in/open-source/docs',
    ...(project?.title ? [`https://5araang.in/open-source/${slugify(project.title)}`] : [])
  ]);

  // Create notification popup for visitors
  await createNotification({
    title: project.title,
    message: `${project.title} new arrived`,
    type: 'open_source',
    link: `/open-source/${slugify(project.title)}`,
    image_url: project.image_url || '',
  });

  return NextResponse.json(project, { status: 201 });
}
