import { Router } from 'express';

export const locationRouter = Router();

interface IpLocationResult {
  city: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  source: 'vercel-ip' | 'ip-lookup' | 'fallback';
}

const DEFAULT_FALLBACK: IpLocationResult = {
  city: 'Kochi',
  region: 'Kerala',
  country: 'IN',
  latitude: 9.9312,
  longitude: 76.2673,
  source: 'fallback',
};

function isPrivateIp(ip: string): boolean {
  return (
    !ip ||
    ip === '::1' ||
    ip === '127.0.0.1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('172.16.') ||
    ip.startsWith('::ffff:127.')
  );
}

locationRouter.get('/ip', async (req, res) => {
  // 1. Prefer Vercel Edge IP geo headers when deployed on Vercel (zero latency, no rate limit)
  const vLat = req.headers['x-vercel-ip-latitude'];
  const vLng = req.headers['x-vercel-ip-longitude'];
  const vCity = req.headers['x-vercel-ip-city'];
  const vRegion = req.headers['x-vercel-ip-country-region'];
  const vCountry = req.headers['x-vercel-ip-country'];

  if (vLat && vLng && !Number.isNaN(Number(vLat)) && !Number.isNaN(Number(vLng))) {
    return res.json({
      success: true,
      data: {
        city: decodeURIComponent(String(vCity || 'Your Area')),
        region: decodeURIComponent(String(vRegion || 'Kerala')),
        country: String(vCountry || 'IN'),
        latitude: Number(vLat),
        longitude: Number(vLng),
        source: 'vercel-ip',
      } satisfies IpLocationResult,
    });
  }

  // 2. IP geolocation lookup (works locally and on non-Vercel proxies)
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const clientIp = forwarded || req.ip || '';
  const lookupUrl = isPrivateIp(clientIp) ? 'https://ipwho.is/' : `https://ipwho.is/${encodeURIComponent(clientIp)}`;

  try {
    const resp = await fetch(lookupUrl, { signal: AbortSignal.timeout(4000) });
    const data = (await resp.json()) as {
      success?: boolean;
      city?: string;
      region?: string;
      country_code?: string;
      latitude?: number;
      longitude?: number;
    };

    if (data?.success && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
      return res.json({
        success: true,
        data: {
          city: data.city || data.region || 'Your Area',
          region: data.region || '',
          country: data.country_code || 'IN',
          latitude: data.latitude,
          longitude: data.longitude,
          source: 'ip-lookup',
        } satisfies IpLocationResult,
      });
    }
  } catch {
    // fall through to safe default
  }

  return res.json({ success: true, data: DEFAULT_FALLBACK });
});
