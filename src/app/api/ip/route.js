import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const runtime = 'edge';

let cachedBlockedIps = null;
let cachedBlockedAt = 0;
const CACHE_TTL_MS = 60 * 1000; // 60s in-memory cache per warm serverless instance

export async function GET(request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
             request.headers.get('x-real-ip') || '127.0.0.1';

  const cacheHeaders = { 'Cache-Control': 'private, max-age=300' };

  try {
    // 1. Check environment variables
    const envBlockedStr = process.env.NEXT_PUBLIC_BLOCKED_IPS || '';
    const envBlockedIps = envBlockedStr.split(',').map(item => item.trim()).filter(Boolean);
    if (envBlockedIps.includes(ip)) {
      return NextResponse.json({ ip, isBlocked: true }, { headers: cacheHeaders });
    }

    // 2. Check database settings (with 60s warm instance cache)
    const now = Date.now();
    if (!cachedBlockedIps || now - cachedBlockedAt > CACHE_TTL_MS) {
      const { data: setting } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'blocked_ips')
        .maybeSingle();
      cachedBlockedIps = Array.isArray(setting?.value) ? setting.value : [];
      cachedBlockedAt = now;
    }

    if (cachedBlockedIps.length > 0) {
      const isDbBlocked = cachedBlockedIps.some(
        (item) => item && typeof item === 'object' && item.ip?.trim() === ip
      );
      if (isDbBlocked) {
        return NextResponse.json({ ip, isBlocked: true }, { headers: cacheHeaders });
      }
    }

    return NextResponse.json({ ip, isBlocked: false }, { headers: cacheHeaders });
  } catch (err) {
    console.error('Error checking IP block status:', err);
    return NextResponse.json({ ip, isBlocked: false }, { headers: cacheHeaders });
  }
}
