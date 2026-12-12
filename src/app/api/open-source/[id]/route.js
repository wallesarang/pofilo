import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { supabase } from '@/lib/supabase';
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

export async function GET(request, { params }) {
  const { id } = await params;
  const { data: project, error } = await supabase
    .from('open_source_projects')
    .select('*')
    .eq('id', id)
    .single();
  if (error || !project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(request, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json();
  const { data: project, error } = await supabase
    .from('open_source_projects')
    .update(body)
    .eq('id', id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (body.title || body.description || body.visible === true) {
    createNotification({
      title: project.title,
      message: `${project.title} updated`,
      type: 'open_source',
      link: `/open-source/${slugify(project.title)}`,
      image_url: project.image_url || '',
    }).catch(() => {});
  }

  return NextResponse.json(project);
}

export async function DELETE(request, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const { error } = await supabase.from('open_source_projects').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
