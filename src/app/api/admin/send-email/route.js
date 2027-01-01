import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { escapeHtml } from '@/lib/adminSecurity';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const noStoreHeaders = { 'Cache-Control': 'private, no-store' };

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

export async function POST(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  }

  if (!resend) {
    return NextResponse.json({ error: 'RESEND_API_KEY is not configured.' }, { status: 503, headers: noStoreHeaders });
  }

  try {
    const formData = await request.formData();
    const to = String(formData.get('to') || '').trim();
    const subject = String(formData.get('subject') || '').trim();
    const message = String(formData.get('message') || '');
    const file = formData.get('file');

    if (!to || !subject || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400, headers: noStoreHeaders });
    }

    let attachments = [];
    if (file && file.size > 0) {
      const buffer = Buffer.from(await file.arrayBuffer());
      attachments.push({
        filename: file.name,
        content: buffer,
      });
    }

    const safeMessage = escapeHtml(message);

    const { data, error } = await resend.emails.send({
      from: 'Sarang <support@5araang.in>',
      to: to,
      subject: subject,
      html: `
        <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #080808; color: #ffffff; padding: 40px; border-radius: 16px; border: 1px solid #222;">
          <div style="text-align: center; margin-bottom: 30px;">
            <img src="https://5araang.in/photo/about%20me.png" alt="Sarang" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 2px solid #ff6b1a; margin-bottom: 16px;" />
            <h2 style="margin: 0; color: #fff; font-size: 24px; letter-spacing: -0.5px;">Sarang</h2>
            <p style="margin: 4px 0 0; color: #ff6b1a; font-size: 12px; text-transform: uppercase; letter-spacing: 2px;">Creative Developer</p>
          </div>
          <hr style="border: none; border-top: 1px solid #222; margin: 0 0 30px;" />
          <div style="font-size: 15px; line-height: 1.7; color: #d4d4d4; white-space: pre-wrap;">${safeMessage}</div>
          <hr style="border: none; border-top: 1px solid #222; margin: 40px 0 20px;" />
          <div style="text-align: center; color: #666; font-size: 12px;">
            <p style="margin: 0;">Sent directly from</p>
            <p style="margin: 4px 0 0;"><a href="https://5araang.in" style="color: #ff6b1a; text-decoration: none; font-weight: bold;">5araang.in</a></p>
          </div>
        </div>
      `,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    if (error) {
      console.error('Resend error:', error);
      return NextResponse.json({ error: error.message }, { status: 500, headers: noStoreHeaders });
    }

    await supabase.from('inquiries').insert([{
      name: 'Sent by Sarang',
      email: to,
      message: `SUBJECT: ${subject}\n\n${message}`,
      read: true,
    }]);

    return NextResponse.json({ success: true, data }, { headers: noStoreHeaders });
  } catch (err) {
    console.error('Send email error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: noStoreHeaders });
  }
}
