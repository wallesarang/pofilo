import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getContinent } from '@/lib/utils/continent';
import { broadcastLiveVisitor } from '@/lib/realtimeBroadcast';
import { getClientIp, isLoopbackOrPrivateIp } from '@/lib/getClientIp';

export const runtime = 'edge';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function detectSource(referrer, utmSource) {
  if (utmSource) return utmSource;
  if (!referrer || referrer === 'Direct' || referrer === 'Direct / App Visit') return 'Direct';
  const r = referrer.toLowerCase();
  if (r.includes('instagram')) return 'Instagram';
  if (r.includes('whatsapp') || r.includes('wa.me')) return 'WhatsApp';
  if (r.includes('google')) return 'Google';
  if (r.includes('facebook') || r.includes('fb.com')) return 'Facebook';
  if (r.includes('youtube') || r.includes('youtu.be')) return 'YouTube';
  if (r.includes('twitter') || r.includes('x.com')) return 'Twitter / X';
  if (r.includes('linkedin')) return 'LinkedIn';
  if (r.includes('chatgpt')) return 'ChatGPT';
  if (r.includes('gemini')) return 'Gemini';
  if (r.includes('5araang.in')) return '5araang.in';
  try {
    return new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    return 'Direct';
  }
}

function detectDevice(ua = '') {
  const s = ua.toLowerCase();
  const isMobile = /android|iphone|ipad|ipod|mobile/i.test(s);
  let platform = 'Unknown';
  if (s.includes('windows')) platform = 'Windows PC';
  else if (s.includes('android')) platform = 'Android';
  else if (s.includes('iphone') || s.includes('ipad')) platform = 'iOS';
  else if (s.includes('mac os') || s.includes('macintosh')) platform = 'macOS';
  else if (s.includes('linux')) platform = 'Linux';
  return { device: isMobile ? 'Mobile' : 'Desktop', platform };
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const ua = request.headers.get('user-agent') || '';
    const ip = getClientIp(request) || null;

    const cfCountry = request.headers.get('cf-ipcountry') || '';
    const cfCity = request.headers.get('cf-ipcity') || '';
    const vercelCountry = request.headers.get('x-vercel-ip-country') || '';
    const vercelCity = request.headers.get('x-vercel-ip-city') || '';

    let city = cfCountry ? (cfCity || null) : (vercelCity || null);
    let region = request.headers.get('x-vercel-ip-country-region') || null;
    let country = cfCountry || vercelCountry || null;

    if (city) {
      try { city = decodeURIComponent(city); } catch {}
    }

    if ((!city || !country) && ip && !isLoopbackOrPrivateIp(ip)) {
      try {
        const geo = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(1500),
        }).then((r) => r.json());
        if (geo?.success) {
          if (!city) city = geo.city || null;
          if (!region) region = geo.region || null;
          if (!country) country = geo.country_code || geo.country || null;
        }
      } catch {
        // ignore geo lookup errors
      }
    }

    const { device, platform } = detectDevice(ua);
    const referrer = body.referrer && body.referrer !== 'Direct' ? String(body.referrer) : 'Direct / App Visit';
    const source = detectSource(referrer, body.utm_source);

    const { error } = await supabase.from('tharoo_visitors').insert({
      page: String(body.page || '/'),
      source,
      referrer,
      city,
      region,
      country,
      ip,
      device,
      platform,
      user_agent: ua.slice(0, 300),
    });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500, headers: CORS_HEADERS });
    }

    await broadcastLiveVisitor({
      site: 'tharoo',
      page: `tharoo:${String(body.page || '/')}`,
      source,
      referrer,
      city: city || '',
      region: region || '',
      country: country || '',
      continent: getContinent(country || ''),
      ip: ip || '',
      device: `${device} (${platform})`,
      useragent: ua.slice(0, 300),
    });

    return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to record visit' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
