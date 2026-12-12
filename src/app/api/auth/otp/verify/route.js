import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://nxkdzpjoniidfjigiidf.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(req) {
  try {
    const { email, otp } = await req.json();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim().replace(/\D/g, '');

    if (!cleanEmail || !cleanOtp) {
      return NextResponse.json({ error: 'Email and 6-digit OTP code are required.' }, { status: 400, headers: corsHeaders });
    }

    // 1. If Render backend URL is configured in env, proxy to Render
    const renderApiUrl = process.env.RENDER_OTP_API_URL || process.env.VITE_RENDER_OTP_API_URL;
    if (renderApiUrl && renderApiUrl.trim()) {
      try {
        const renderRes = await fetch(`${renderApiUrl.replace(/\/$/, '')}/api/auth/otp/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, otp: cleanOtp }),
          signal: AbortSignal.timeout(8000),
        });
        if (renderRes.ok) {
          const data = await renderRes.json();
          return NextResponse.json(data, { headers: corsHeaders });
        }
      } catch (renderErr) {
        console.warn('Render verify proxy error, falling back to built-in handler:', renderErr);
      }
    }

    // 2. Fetch user record from qr_users
    const { data: user, error: fetchErr } = await supabase
      .from('qr_users')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (fetchErr || !user) {
      return NextResponse.json({ error: 'No verification request found for this email. Please request a new code.' }, { status: 404, headers: corsHeaders });
    }

    // 3. Verify OTP
    let isValid = false;
    const stored = user.password_hash || '';
    if (stored.startsWith('OTP_')) {
      const parts = stored.split('_');
      const expectedOtp = parts[1];
      const expiry = parseInt(parts[2], 10);

      if (Date.now() > expiry) {
        return NextResponse.json({ error: 'Verification code has expired. Please request a new code.' }, { status: 400, headers: corsHeaders });
      }
      if (cleanOtp === expectedOtp) {
        isValid = true;
      }
    }

    // Also attempt Supabase Auth OTP verification if stored format didn't match
    if (!isValid) {
      try {
        const { data: saData, error: saErr } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanOtp,
          type: 'email',
        });
        if (!saErr && saData?.user) {
          isValid = true;
        }
      } catch {}
    }

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid verification code. Please check and try again.' }, { status: 400, headers: corsHeaders });
    }

    // 4. Update last_login and wipe temporary OTP on successful verification
    const nowIso = new Date().toISOString();
    await supabase
      .from('qr_users')
      .update({ 
        password_hash: null, // Clear temporary OTP string so zero password/credential is stored
        last_login: nowIso, 
        updated_at: nowIso 
      })
      .eq('id', user.id);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name || user.email.split('@')[0],
        userCode: user.user_code,
        role: user.role || 'user',
        auth_user_id: user.auth_user_id || null,
      },
    }, { headers: corsHeaders });
  } catch (err) {
    console.error('OTP Verify error:', err);
    return NextResponse.json({ error: 'Verification failed. Please try again.' }, { status: 500, headers: corsHeaders });
  }
}

