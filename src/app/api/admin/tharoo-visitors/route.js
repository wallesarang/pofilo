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

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istDayKey(dateInput) {
  const ist = new Date(new Date(dateInput).getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function istMonthDay(dateInput) {
  const ist = new Date(new Date(dateInput).getTime() + IST_OFFSET_MS);
  return `${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
}

function istTodayBoundsUtc(now = new Date()) {
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const startUtcMs =
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), 0, 0, 0, 0) - IST_OFFSET_MS;
  return { startUtcMs, endUtcMs: startUtcMs + 86400000 };
}

export async function GET(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const sort = searchParams.get('sort') === 'asc' ? 'asc' : 'desc';
    const range = searchParams.get('range') || '7d';

    const { data, count, error } = await supabase
      .from('tharoo_visitors')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: sort === 'asc' })
      .limit(500);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const allItems = data || [];
    const now = new Date();
    const { startUtcMs: todayStartMs, endUtcMs: todayEndMs } = istTodayBoundsUtc(now);
    const todayKey = istDayKey(now);

    const todayCount = allItems.filter((v) => {
      const ts = new Date(v.created_at).getTime();
      return ts >= todayStartMs && ts < todayEndMs;
    }).length;

    const daysMap = { today: 1, '7d': 7, '1m': 30, '6m': 180, '1y': 365 };
    const days = daysMap[range] || 7;
    const cutoffMs = range === 'today' ? todayStartMs : todayStartMs - (days - 1) * 86400000;
    const rangeItems =
      range === 'all'
        ? allItems
        : allItems.filter((v) => {
            const ts = new Date(v.created_at).getTime();
            return range === 'today' ? ts >= todayStartMs && ts < todayEndMs : ts >= cutoffMs;
          });

    // Build hourly chart (12 AM to 12 AM IST) for 'today', or daily buckets for multi-day ranges
    let dailyChart = [];
    if (range === 'today') {
      const hourLabels = Array.from({ length: 24 }, (_, h) => {
        if (h === 0) return '12a';
        if (h < 12) return `${h}a`;
        if (h === 12) return '12p';
        return `${h - 12}p`;
      });
      const hourCounts = new Array(24).fill(0);
      for (const v of rangeItems) {
        const ist = new Date(new Date(v.created_at).getTime() + IST_OFFSET_MS);
        hourCounts[ist.getUTCHours()] += 1;
      }
      dailyChart = hourLabels.map((label, idx) => ({ label, visits: hourCounts[idx] }));
    } else {
      const bucketDays = Math.min(days, 14);
      const chartMap = new Map();
      for (let i = bucketDays - 1; i >= 0; i--) {
        const d = new Date(todayStartMs - i * 86400000);
        chartMap.set(istMonthDay(d), 0);
      }
      for (const v of rangeItems) {
        const label = istMonthDay(v.created_at);
        if (chartMap.has(label)) chartMap.set(label, chartMap.get(label) + 1);
      }
      dailyChart = Array.from(chartMap.entries()).map(([label, visits]) => ({ label, visits }));
    }

    const sourceCounts = {};
    const pageCounts = {};
    const locationCounts = {};

    for (const v of allItems) {
      const src = v.source || 'Direct';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;

      const pg = v.page || '/';
      pageCounts[pg] = (pageCounts[pg] || 0) + 1;

      const loc = [v.city, v.country].filter(Boolean).join(', ') || v.country || 'Unknown';
      locationCounts[loc] = (locationCounts[loc] || 0) + 1;
    }

    const total = count ?? allItems.length;
    const sources = Object.entries(sourceCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, visits]) => ({
        name,
        visits,
        percent: total > 0 ? Math.round((visits / total) * 100) : 0,
      }));

    const pages = Object.entries(pageCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, visits]) => ({ name, visits }));

    const locations = Object.entries(locationCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, visits]) => ({ name, visits }));

    return NextResponse.json({
      success: true,
      data: {
        total,
        today: todayCount,
        rangeTotal: rangeItems.length,
        dailyChart,
        sources,
        pages,
        locations,
        items: allItems,
      },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load visitors' }, { status: 500 });
  }
}
