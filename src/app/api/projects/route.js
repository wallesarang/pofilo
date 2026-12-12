import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { supabase } from '@/lib/supabase';
import { slugify } from '@/lib/slugify';
import { triggerInstantIndexing } from '@/lib/indexing';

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
  const admin = await isAdmin();

  let query = supabase
    .from('projects')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (!(searchParams.get('all') === 'true' && admin)) {
    query = query.eq('visible', true);
  }

  const { data: projects } = await query;
  return NextResponse.json(projects || []);
}

export async function POST(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json();
  const { data: project, error } = await supabase
    .from('projects')
    .insert([body])
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  triggerInstantIndexing([
    `https://5araang.in/project/${slugify(project.title)}`,
    'https://5araang.in/projects'
  ]);

  // Create notification popup for visitors
  await createNotification({
    title: project.title,
    message: `${project.title} new arrived`,
    type: 'project',
    link: `/project/${slugify(project.title)}`,
    image_url: project.image_url || '',
  });

  return NextResponse.json(project, { status: 201 });
}
