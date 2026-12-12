import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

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

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('deviceId')?.trim();
    const ip = getIP(request);

    // 1. Check if deviceId already exists
    if (deviceId) {
      try {
        const { data: byDevice, error: devErr } = await supabase
          .from('reviews')
          .select('id, author, rating, content, created_at')
          .eq('device_id', deviceId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!devErr && byDevice) {
          return NextResponse.json({
            alreadyReviewed: true,
            reason: 'device',
            review: {
              author: byDevice.author,
              rating: byDevice.rating,
              content: byDevice.content,
              createdAt: byDevice.created_at,
            },
          });
        }
      } catch (err) {
        console.warn('Device ID check skipped:', err?.message || err);
      }
    }

    // 2. Check if IP already exists (skip local development loopback IPs)
    if (ip && ip !== '0.0.0.0' && ip !== '::1' && ip !== '127.0.0.1') {
      try {
        const { data: byIp, error: ipErr } = await supabase
          .from('reviews')
          .select('id, author, rating, content, created_at')
          .eq('ip', ip)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!ipErr && byIp) {
          return NextResponse.json({
            alreadyReviewed: true,
            reason: 'ip',
            review: {
              author: byIp.author,
              rating: byIp.rating,
              content: byIp.content,
              createdAt: byIp.created_at,
            },
          });
        }
      } catch (err) {
        console.warn('IP check skipped:', err?.message || err);
      }
    }

    return NextResponse.json({ alreadyReviewed: false });
  } catch (err) {
    console.error('Error checking review status:', err);
    return NextResponse.json({ alreadyReviewed: false });
  }
}

