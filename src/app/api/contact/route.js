import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;
const adminEmail = process.env.ADMIN_EMAIL || 'sarangwalle@gmail.com';

const DAILY_LIMIT = 5;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getIP(request) {
  return (
    request.ip ||
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '0.0.0.0'
  );
}

export async function POST(request) {
  try {
    const body = await request.json();
    const name = (body.name || '').trim();
    const contact = (body.email || body.contact || body.phone || '').trim();
    const message = (body.message || body.reason || '').trim();
    const type = body.type || (contact.includes('@') ? 'email' : 'phone');

    if (!name || !contact) {
      return NextResponse.json({ error: 'Name and contact info (email or phone) are required' }, { status: 400 });
    }

    const ip = getIP(request);
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);

    // Rate limit per IP (ignore placeholder 0.0.0.0 in dev)
    if (ip !== '0.0.0.0' && ip !== '::1' && ip !== '127.0.0.1') {
      try {
        const { count } = await supabase
          .from('inquiries')
          .select('*', { count: 'exact', head: true })
          .eq('ip', ip)
          .gte('created_at', dayStart.toISOString());

        if ((count || 0) >= DAILY_LIMIT) {
          return NextResponse.json(
            { error: `Too many messages sent today. Please try again tomorrow or contact directly.` },
            { status: 429 }
          );
        }
      } catch (err) {
        console.warn('Rate limit check skipped:', err);
      }
    }

    // ── 1. Always persist inquiry in Supabase Database ─────────────────
    const formattedEmailOrPhone = contact;
    const { data: inserted, error: dbError } = await supabase
      .from('inquiries')
      .insert([{
        name,
        email: formattedEmailOrPhone,
        message: message || `Contact via ${type.toUpperCase()}`,
        ip,
        read: false,
      }])
      .select()
      .single();

    if (dbError) {
      console.error('Supabase inquiries insert error:', dbError);
    }

    // ── 2. Attempt Resend notification email to Admin ──────────────────
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    if (resend && adminEmail) {
      try {
        const safeName = escapeHtml(name);
        const safeContact = escapeHtml(contact);
        const safeMessage = escapeHtml(message || 'No additional message provided.');
        const safePhoneDigits = contact.replace(/[^0-9]/g, '');

        await resend.emails.send({
          from: 'Sarang Portfolio <support@5araang.in>',
          to: adminEmail,
          replyTo: isEmail ? contact : undefined,
          subject: `New ${type === 'phone' ? 'WhatsApp / Phone' : 'Contact'} Inquiry from ${safeName}`,
          html: `
            <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0d0d0d; color: #ffffff; padding: 32px; border-radius: 16px; border: 1px solid #222;">
              <div style="margin-bottom: 24px;">
                <span style="background: rgba(255,107,26,0.15); color: #ff6b1a; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; padding: 4px 10px; border-radius: 20px;">
                  ${type === 'phone' ? '📱 WhatsApp / Phone Lead' : '✉️ Contact Form'}
                </span>
                <h2 style="color: #ffffff; margin: 12px 0 4px; font-size: 22px;">New Inquiry from ${safeName}</h2>
              </div>
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                <tr>
                  <td style="padding: 8px 0; color: #888; width: 100px; font-size: 13px;">Name:</td>
                  <td style="padding: 8px 0; color: #fff; font-weight: bold; font-size: 14px;">${safeName}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #888; font-size: 13px;">${isEmail ? 'Email:' : 'Phone / WhatsApp:'}</td>
                  <td style="padding: 8px 0; color: #ff6b1a; font-weight: bold; font-size: 14px;">
                    ${isEmail ? `<a href="mailto:${safeContact}" style="color: #ff6b1a; text-decoration: none;">${safeContact}</a>` : `<a href="https://wa.me/${safePhoneDigits}" style="color: #25D366; text-decoration: none;">${safeContact} (Open WhatsApp)</a>`}
                  </td>
                </tr>
              </table>
              <hr style="border: none; border-top: 1px solid #222; margin: 16px 0;" />
              <div style="color: #ddd; font-size: 14px; line-height: 1.6; white-space: pre-wrap; background: rgba(255,255,255,0.02); padding: 16px; border-radius: 10px; border: 1px solid #1a1a1a;">
                ${safeMessage}
              </div>
              <div style="margin-top: 24px; text-align: center;">
                <a href="https://5araang.in/admin/inquiries" style="display: inline-block; background: #ff6b1a; color: #000; font-weight: bold; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; padding: 10px 20px; border-radius: 100px; text-decoration: none;">
                  View in Admin Dashboard →
                </a>
              </div>
            </div>
          `,
        });
      } catch (emailErr) {
        console.warn('Resend notification skipped/failed:', emailErr?.message || emailErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: inserted || { name, email: formattedEmailOrPhone }
    });
  } catch (err) {
    console.error('Contact route error:', err);
    return NextResponse.json({ error: 'Server error processing inquiry' }, { status: 500 });
  }
}
