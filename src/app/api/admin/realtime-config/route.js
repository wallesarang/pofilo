import { NextResponse } from 'next/server';
import { verifyAdminToken } from '@/lib/auth';
import { getAdminRealtimeChannel, broadcastLiveVisitor } from '@/lib/realtimeBroadcast';

export const runtime = 'edge';

async function checkAdmin(request) {
  const token = request.cookies.get('admin_token')?.value;
  return await verifyAdminToken(token);
}

/**
 * GET /api/admin/realtime-config
 * Returns the authenticated admin's private Supabase Realtime WSS channel topic.
 * Runs on Edge Runtime so opening the admin panel consumes zero Node Fluid CPU.
 */
export async function GET(request) {
  if (!(await checkAdmin(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const channel = await getAdminRealtimeChannel();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

  return NextResponse.json(
    {
      channel,
      supabaseUrl,
      supabaseAnonKey,
      ready: Boolean(supabaseUrl && supabaseAnonKey && channel),
    },
    {
      headers: { 'Cache-Control': 'private, no-store' },
    }
  );
}

/**
 * POST /api/admin/realtime-config
 * Fires a live test visitor event through both WSS and any configured Webhook URL.
 */
export async function POST(request) {
  if (!(await checkAdmin(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    '127.0.0.1';
  const country = request.headers.get('cf-ipcountry') || request.headers.get('x-vercel-ip-country') || 'IN';
  const rawCity = request.headers.get('cf-ipcity') || request.headers.get('x-vercel-ip-city') || 'Test City';
  let city = rawCity;
  try {
    city = decodeURIComponent(rawCity);
  } catch {}
  const ua = request.headers.get('user-agent') || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0';

  const result = await broadcastLiveVisitor(
    {
      site: 'portfolio',
      page: '/ (Live WSS Test)',
      ip,
      city,
      country,
      continent: 'Asia',
      source: 'Admin Test',
      referrer: 'https://www.5araang.in/admin/settings',
      useragent: ua,
      isTest: true,
    },
    { forceFreshWebhook: true }
  );

  return NextResponse.json({
    ok: true,
    wssSent: result.wssSent,
    webhookSent: result.webhookSent,
    webhookStatus: result.webhookStatus,
    webhookError: result.webhookError,
    visitor: result.visitor,
  });
}
