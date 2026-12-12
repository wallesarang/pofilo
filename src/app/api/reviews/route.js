import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { supabase } from '@/lib/supabase';
import { Resend } from 'resend';
import { createNotification } from '@/lib/notifications';

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;
const adminEmail = process.env.ADMIN_EMAIL || 'sarangwalle@gmail.com';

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

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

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
  
  let query = supabase.from('reviews').select('*').order('created_at', { ascending: false });
  if (!wantAll) {
    query = query.eq('approved', true);
  }
  
  const { data: reviews } = await query;
  const mappedReviews = (reviews || []).map(r => ({ ...r, _id: r.id, createdAt: r.created_at }));
  const headers = wantAll
    ? { 'Cache-Control': 'private, no-store' }
    : { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' };
  return NextResponse.json(mappedReviews, { headers });
}

export async function POST(request) {
  try {
    const admin = await isAdmin();
    const body = await request.json();
    const ip = getIP(request);
    const userAgent = request.headers.get('user-agent') || '';

    // If an authenticated admin creates/imports a review from /admin/reviews
    if (admin && body._adminCreate) {
      delete body._adminCreate;
      const { data: review, error } = await supabase
        .from('reviews')
        .insert([body])
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ...review, _id: review.id, createdAt: review.created_at }, { status: 201 });
    }

    // Public visitor review submission
    const author = (body.author || body.name || '').trim();
    const content = (body.content || body.message || '').trim();
    const role = (body.role || '').trim();
    const company = (body.company || '').trim();
    const rawRating = Number(body.rating);
    const rating = Math.min(5, Math.max(1, isNaN(rawRating) ? 5 : Math.round(rawRating)));
    const deviceId = (body.deviceId || body.device_id || '').trim();

    if (!author) {
      return NextResponse.json({ error: 'Your name is required.' }, { status: 400 });
    }
    if (!content || content.length < 3) {
      return NextResponse.json({ error: 'Review text must be at least 3 characters.' }, { status: 400 });
    }

    // ── Check Device ID duplicate ─────────────────────────────────────────
    if (deviceId) {
      try {
        const { data: existingDevice } = await supabase
          .from('reviews')
          .select('id, author, rating, created_at')
          .eq('device_id', deviceId)
          .limit(1)
          .maybeSingle();

        if (existingDevice) {
          return NextResponse.json(
            {
              error: 'You have already submitted a review from this device.',
              alreadyReviewed: true,
              review: existingDevice,
            },
            { status: 409 }
          );
        }
      } catch (err) {
        console.warn('Device check exception (proceeding):', err?.message);
      }
    }

    // ── Check IP duplicate (ignore local development IPs) ─────────────────
    if (ip && ip !== '0.0.0.0' && ip !== '::1' && ip !== '127.0.0.1') {
      try {
        const { data: existingIp } = await supabase
          .from('reviews')
          .select('id, author, rating, created_at')
          .eq('ip', ip)
          .limit(1)
          .maybeSingle();

        if (existingIp) {
          return NextResponse.json(
            {
              error: 'A review has already been submitted from this device or network.',
              alreadyReviewed: true,
              review: existingIp,
            },
            { status: 409 }
          );
        }
      } catch (err) {
        console.warn('IP check exception (proceeding):', err?.message);
      }
    }

    // ── Prepare Payload ──────────────────────────────────────────────────
    const reviewPayload = {
      author,
      role: role || (company ? company : 'Client'),
      company,
      content,
      rating,
      ip,
      device_id: deviceId,
      user_agent: userAgent,
      approved: true, // Visible immediately in testimonials (can be toggled in /admin/reviews)
    };

    let { data: review, error: insertError } = await supabase
      .from('reviews')
      .insert([reviewPayload])
      .select()
      .single();

    // Fallback: in case `ip`, `device_id`, or `user_agent` columns are not yet in Supabase table
    if (insertError && (insertError.message?.includes('column') || insertError.code === 'PGRST204')) {
      const basicPayload = {
        author,
        role: reviewPayload.role,
        company,
        content,
        rating,
        approved: true,
      };
      const fallbackResult = await supabase
        .from('reviews')
        .insert([basicPayload])
        .select()
        .single();
      
      review = fallbackResult.data;
      insertError = fallbackResult.error;
    }

    if (insertError) {
      console.error('Failed to insert review into Supabase:', insertError);
      return NextResponse.json({ error: 'Failed to save review. Please try again.' }, { status: 500 });
    }

    // ── Notify Admin via notifications table ──────────────────────────────
    try {
      await createNotification({
        title: `New Review (${rating}★) by ${author}`,
        message: content.length > 100 ? `${content.slice(0, 100)}...` : content,
        type: 'custom',
        link: '/admin/reviews',
      });
    } catch (notifErr) {
      console.warn('Review notification skipped:', notifErr?.message);
    }

    // ── Notify Admin via Resend Email ─────────────────────────────────────
    if (resend && adminEmail) {
      try {
        const safeAuthor = escapeHtml(author);
        const safeRole = escapeHtml(role || 'Client');
        const safeContent = escapeHtml(content);
        const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);

        await resend.emails.send({
          from: 'Sarang Portfolio <support@5araang.in>',
          to: adminEmail,
          subject: `⭐ New ${rating}-Star Review from ${safeAuthor}`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; background: #0c0c0c; color: #ffffff; padding: 32px; border-radius: 16px; border: 1px solid #222;">
              <div style="margin-bottom: 20px;">
                <span style="background: rgba(255,107,26,0.15); color: #ff6b1a; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; padding: 4px 10px; border-radius: 20px;">
                  New Client Review
                </span>
                <h2 style="color: #ffffff; margin: 14px 0 4px; font-size: 22px;">${safeAuthor} left a review</h2>
                <div style="color: #ffb703; font-size: 18px; margin-top: 6px;">${stars} <span style="color: #888; font-size: 13px;">(${rating}/5)</span></div>
              </div>
              <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); padding: 18px; border-radius: 12px; margin: 20px 0; color: #e5e5e5; font-size: 14px; line-height: 1.6; font-style: italic;">
                "${safeContent}"
              </div>
              <p style="color: #777; font-size: 12px; margin: 0 0 20px;">
                <strong>Role:</strong> ${safeRole} &nbsp;|&nbsp; <strong>IP:</strong> ${ip}
              </p>
              <div style="text-align: center;">
                <a href="https://5araang.in/admin/reviews" style="display: inline-block; background: #ff6b1a; color: #000; font-weight: bold; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; padding: 10px 24px; border-radius: 100px; text-decoration: none;">
                  Manage in Admin Panel →
                </a>
              </div>
            </div>
          `,
        });
      } catch (emailErr) {
        console.warn('Review email notification failed:', emailErr?.message);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...review,
        _id: review?.id,
        createdAt: review?.created_at,
      },
      message: 'Review submitted successfully! Thank you for your feedback.',
    }, { status: 201 });
  } catch (err) {
    console.error('Error handling review POST:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
