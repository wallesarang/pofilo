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
  } catch {
    return false;
  }
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  
  const { data: inquiries, error } = await supabase
    .from('inquiries')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Fetch inquiries error:', error);
  }

  return NextResponse.json(inquiries || []);
}

export async function POST(request) {
  try {
    const body = await request.json();
    const name = (body.name || 'Anonymous').trim();
    const email = (body.email || body.contact || body.phone || '').trim();
    const message = (body.message || body.reason || '').trim();

    if (!email) {
      return NextResponse.json({ error: 'Email or contact is required' }, { status: 400 });
    }

    const { data: inquiry, error } = await supabase
      .from('inquiries')
      .insert([{
        name,
        email,
        message,
        read: false
      }])
      .select()
      .single();

    if (error) {
      console.error('Insert inquiry error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: inquiry }, { status: 201 });
  } catch (err) {
    console.error('Inquiries POST error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
