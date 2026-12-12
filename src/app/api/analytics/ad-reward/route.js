import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// Real-time memory storage starting from clean 0
let memoryEarnings = {
  totalImpressions: 0,
  completedRewards: 0,
  totalRevenue: 0,
  qrRevenue: 0,
  pdfRevenue: 0,
  recentLogs: []
};

async function getAdsterraLiveStats() {
  const apiKey = process.env.ADSTERRA_API_KEY;
  if (!apiKey) return null;

  try {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    // Adsterra Publisher API endpoint
    const url = `https://api3.adsterratools.com/publisher/stats.json?api_key=${apiKey}&start_date=${todayStr}&finish_date=${todayStr}`;
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(3000),
    });

    if (res.ok) {
      const json = await res.json();
      if (json && Array.isArray(json.items) && json.items.length > 0) {
        const totalImpressions = json.items.reduce((sum, item) => sum + (Number(item.impressions) || 0), 0);
        const totalRevenue = json.items.reduce((sum, item) => sum + (Number(item.revenue) || 0), 0);
        const cpm = totalImpressions > 0 ? (totalRevenue / totalImpressions) * 1000 : 0;
        return {
          totalImpressions,
          totalRevenue: Number(totalRevenue.toFixed(2)),
          cpm: Number(cpm.toFixed(2))
        };
      }
    }
  } catch {
    // Silent fallback
  }
  return null;
}

export async function GET() {
  const adsterraData = await getAdsterraLiveStats();

  try {
    if (supabase) {
      const { data, error } = await supabase
        .from('ad_earnings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (!error && data && data.length > 0) {
        let totalImpressions = data.length;
        let totalRevenue = data.reduce((acc, row) => acc + (Number(row.payout) || 0), 0);
        let qrRevenue = data.filter(r => r.service === 'QR Code Studio').reduce((acc, row) => acc + (Number(row.payout) || 0), 0);
        let pdfRevenue = data.filter(r => r.service === 'PDF Studio').reduce((acc, row) => acc + (Number(row.payout) || 0), 0);

        if (adsterraData) {
          totalImpressions += adsterraData.totalImpressions;
          totalRevenue += adsterraData.totalRevenue;
        }

        return NextResponse.json({
          ok: true,
          totalImpressions,
          completedRewards: totalImpressions,
          totalRevenue: Number(totalRevenue.toFixed(2)),
          qrRevenue: Number(qrRevenue.toFixed(2)),
          pdfRevenue: Number(pdfRevenue.toFixed(2)),
          recentLogs: data.slice(0, 20),
        });
      }
    }
  } catch {
    // Fallback to memory
  }

  let totalImpressions = memoryEarnings.totalImpressions;
  let totalRevenue = memoryEarnings.totalRevenue;

  if (adsterraData) {
    totalImpressions += adsterraData.totalImpressions;
    totalRevenue += adsterraData.totalRevenue;
  }

  return NextResponse.json({
    ok: true,
    totalImpressions,
    completedRewards: memoryEarnings.completedRewards || totalImpressions,
    totalRevenue: Number(totalRevenue.toFixed(2)),
    qrRevenue: Number(memoryEarnings.qrRevenue.toFixed(2)),
    pdfRevenue: Number(memoryEarnings.pdfRevenue.toFixed(2)),
    recentLogs: memoryEarnings.recentLogs,
  });
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { service = 'QR Code Studio', country = 'IN', format = 'PNG' } = body;

    // Standard rewarded ad tier calculation ($4.50 - $18.00 eCPM)
    const baseCpm = country === 'US' || country === 'CA' || country === 'GB' ? 16.50 : 5.20;
    const payout = Number((baseCpm / 1000).toFixed(4));

    const logEntry = {
      id: `ad-${Date.now()}`,
      service,
      format,
      country,
      cpm: baseCpm,
      payout,
      timestamp: new Date().toISOString(),
    };

    memoryEarnings.totalImpressions += 1;
    memoryEarnings.completedRewards += 1;
    memoryEarnings.totalRevenue += payout;
    if (service === 'QR Code Studio') {
      memoryEarnings.qrRevenue += payout;
    } else {
      memoryEarnings.pdfRevenue += payout;
    }
    memoryEarnings.recentLogs.unshift(logEntry);
    if (memoryEarnings.recentLogs.length > 50) memoryEarnings.recentLogs.pop();

    if (supabase) {
      await supabase.from('ad_earnings').insert([
        {
          service,
          format,
          country,
          cpm: baseCpm,
          payout,
          created_at: new Date().toISOString(),
        }
      ]).catch(() => {});
    }

    return NextResponse.json({ ok: true, rewardGranted: true, payout });
  } catch {
    return NextResponse.json({ ok: true, rewardGranted: true });
  }
}
