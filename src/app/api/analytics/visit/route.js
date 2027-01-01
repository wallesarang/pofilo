import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { applyVisitFilters, requireAnalyticsResult } from '@/lib/analyticsQueries';
import { getContinent } from '@/lib/utils/continent';
import { broadcastLiveVisitor } from '@/lib/realtimeBroadcast';
import { getClientIp, isLoopbackOrPrivateIp, isExcludedAdminIp } from '@/lib/getClientIp';

export const runtime = 'edge';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

let publicCountCache = { ts: 0, data: null };

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'Analytics database is not configured.' }, { status: 503, headers: CORS_HEADERS });
    }
    if (publicCountCache.data && Date.now() - publicCountCache.ts < 30000) {
      return NextResponse.json(publicCountCache.data, { headers: CORS_HEADERS });
    }
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
    const nowIst = new Date(Date.now() + IST_OFFSET_MS);
    const todayStart = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - IST_OFFSET_MS);
    const todayIso = todayStart.toISOString();

    const results = await Promise.all([
      applyVisitFilters(supabase.from('visits').select('*', { count: 'exact', head: true }), 'qrwalla'),
      applyVisitFilters(supabase.from('visits').select('*', { count: 'exact', head: true }), 'qrwalla').gte('created_at', todayIso),
      supabase.from('visits').select('*', { count: 'exact', head: true }),
    ]);
    results.forEach((result, index) => requireAnalyticsResult(result, ['QRWALLA total', 'QRWALLA today', 'total visits'][index], { count: true }));
    const [{ count: qrwallaVisits }, { count: qrwallaTodayVisits }, { count: totalVisits }] = results;

    const payload = {
      qrwallaVisits: qrwallaVisits || 0,
      qrwallaTodayVisits: qrwallaTodayVisits || 0,
      totalVisits: totalVisits || 0,
    };
    publicCountCache = { ts: Date.now(), data: payload };
    return NextResponse.json(payload, { headers: CORS_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Visit counts are temporarily unavailable.' }, { status: 503, headers: CORS_HEADERS });
  }
}

// Detect real traffic source from referrer + user agent
function detectSource(referrer, ua, utmSource) {
  // 1. UTM source param takes highest priority
  if (utmSource) {
    const map = {
      instagram: 'Instagram', whatsapp: 'WhatsApp', twitter: 'Twitter / X',
      x: 'Twitter / X', facebook: 'Facebook', linkedin: 'LinkedIn',
      youtube: 'YouTube', reddit: 'Reddit', google: 'Google',
      bing: 'Bing', tiktok: 'TikTok', telegram: 'Telegram',
      chatgpt: 'ChatGPT', gemini: 'Gemini', claude: 'Claude',
      perplexity: 'Perplexity', copilot: 'Copilot', grok: 'Grok',
    };
    const mapped = map[utmSource.toLowerCase().trim()];
    if (mapped) return mapped;
    return utmSource.charAt(0).toUpperCase() + utmSource.slice(1);
  }

  // 2. Parse referrer hostname
  if (referrer && referrer !== 'Direct' && referrer !== 'direct') {
    const refStr = referrer.trim();
    const lowerRef = refStr.toLowerCase();

    // Fast string matching for AI tools
    if (lowerRef.includes('chatgpt.com') || lowerRef.includes('chat.openai.com') || lowerRef.includes('chatgpt')) return 'ChatGPT';
    if (lowerRef.includes('gemini.google.com') || lowerRef.includes('bard.google.com') || lowerRef.includes('gemini.google')) return 'Gemini';
    if (lowerRef.includes('claude.ai') || lowerRef.includes('claude')) return 'Claude';
    if (lowerRef.includes('perplexity.ai') || lowerRef.includes('perplexity')) return 'Perplexity';
    if (lowerRef.includes('copilot.microsoft') || lowerRef.includes('copilot')) return 'Copilot';
    if (lowerRef.includes('grok.com') || lowerRef.includes('grok.x.ai') || lowerRef.includes('grok')) return 'Grok';
    if (lowerRef.includes('meta.ai')) return 'Meta AI';
    if (lowerRef.includes('you.com')) return 'You.com';
    if (lowerRef.includes('deepseek')) return 'DeepSeek';
    if (lowerRef.includes('kimi.moonshot') || lowerRef.includes('kimi.ai')) return 'Kimi';
    if (lowerRef.includes('poe.com')) return 'Poe';
    if (lowerRef.includes('phind.com')) return 'Phind';

    // Social & search fast string matching
    if (lowerRef.includes('instagram.com') || lowerRef.includes('l.instagram.com')) return 'Instagram';
    if (lowerRef.includes('google.')) return 'Google';
    if (lowerRef.includes('bing.')) return 'Bing';
    if (lowerRef.includes('yahoo.')) return 'Yahoo';
    if (lowerRef.includes('duckduckgo.')) return 'DuckDuckGo';
    if (lowerRef.includes('linkedin.')) return 'LinkedIn';
    if (lowerRef.includes('twitter.') || lowerRef.includes('t.co') || lowerRef.includes('x.com')) return 'Twitter / X';
    if (lowerRef.includes('facebook.') || lowerRef.includes('fb.com')) return 'Facebook';
    if (lowerRef.includes('youtube.')) return 'YouTube';
    if (lowerRef.includes('reddit.')) return 'Reddit';
    if (lowerRef.includes('whatsapp.')) return 'WhatsApp';
    if (lowerRef.includes('telegram.')) return 'Telegram';
    if (lowerRef.includes('tiktok.')) return 'TikTok';

    try {
      const fullUrl = (refStr.startsWith('http://') || refStr.startsWith('https://')) ? refStr : 'https://' + refStr;
      const h = new URL(fullUrl).hostname.toLowerCase();
      return h.replace(/^www\./, '');
    } catch {}
  }

  // 3. No referrer — sniff User Agent for in-app browsers that strip referrers
  if (ua) {
    const u = ua.toLowerCase();
    if (u.includes('instagram'))                                        return 'Instagram';
    if (u.includes('fban') || u.includes('fbav') || u.includes('fbios')) return 'Facebook';
    if (u.includes('whatsapp'))                                          return 'WhatsApp';
    if (u.includes('telegram'))                                          return 'Telegram';
    if (u.includes('tiktok') || u.includes('musical_ly'))               return 'TikTok';
    if (u.includes('snapchat'))                                          return 'Snapchat';
    if (u.includes('twitterandroid') || u.includes('twitterios'))       return 'Twitter / X';
    if (u.includes('linkedinapp'))                                       return 'LinkedIn';
    if (u.includes('gsa/'))                                              return 'Google App';
    if (u.includes('line/'))                                             return 'LINE';
  }

  return 'Direct';
}

function isPrivateIP(ip) {
  return isLoopbackOrPrivateIp(ip) || isExcludedAdminIp(ip);
}

function estimateDeviceFromGPU(gpu) {
  if (!gpu) return '';
  const g = gpu.toLowerCase();
  if (g.includes('adreno') && g.includes('725')) return 'POCO F5';
  if ((g.includes('mali') && (g.includes('g615') || g.includes('g610'))) || g.includes('g615') || g.includes('g610')) return 'POCO X6 Pro';
  if (g.includes('adreno') && g.includes('710')) return 'POCO X6';
  if (g.includes('adreno') && g.includes('642')) return 'POCO X5 Pro';
  if (g.includes('adreno') && g.includes('619')) return 'POCO X5';
  return '';
}

export async function POST(request) {
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { ok: false, error: 'Analytics database is not configured.' },
        { status: 503, headers: CORS_HEADERS }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { site, page, referrer, source, deviceModel: bodyDeviceModel, gpu: bodyGpu, search: bodySearch } = body;
    const rawUserAgent = request.headers.get('user-agent') || '';
    const originHeader = (request.headers.get('origin') || '').toLowerCase();
    const ip = getClientIp(request);

    // Block all localhost, 127.0.0.1, local development, and excluded admin telemetry
    const refLower = String(referrer || '').toLowerCase();
    const sourceLower = String(source || '').toLowerCase();
    const isLocalhostVisit =
      originHeader.includes('localhost') ||
      originHeader.includes('127.0.0.1') ||
      refLower.includes('localhost') ||
      refLower.includes('127.0.0.1') ||
      refLower.includes(':5173') ||
      refLower.includes(':5175') ||
      refLower.includes(':3000') ||
      sourceLower === 'localhost' ||
      (ip && isPrivateIP(ip));

    if (isLocalhostVisit) {
      return NextResponse.json({ ok: true, status: 'skipped_localhost' }, { headers: CORS_HEADERS });
    }

    // Normalize page for QRWALLA and Whape visits so site filters & admin tabs match reliably
    let normalizedPage = String(page || '/').trim() || '/';
    const pageLower = normalizedPage.toLowerCase();
    const siteLower = String(site || '').toLowerCase();

    const isQrWalla = siteLower === 'qrwalla' || originHeader.includes('qrwalla') || pageLower.startsWith('qrwalla.in');
    const isWhape =
      !isQrWalla &&
      (siteLower === 'whape' ||
        originHeader.includes('whape') ||
        pageLower.includes('whape.5araang.in') ||
        pageLower.includes('whape.dev'));

    if (isQrWalla && !pageLower.startsWith('qrwalla.in')) {
      const cleanPath = normalizedPage.startsWith('/') ? normalizedPage : `/${normalizedPage}`;
      normalizedPage = `qrwalla.in${cleanPath}`;
    } else if (isWhape) {
      let p = normalizedPage.replace(/^https?:\/\//i, '');
      while (/^(www\.)?whape\.(5araang\.in|dev)(\/|$)/i.test(p)) {
        p = p.replace(/^(www\.)?whape\.(5araang\.in|dev)/i, '');
      }
      if (!p.startsWith('/')) p = `/${p}`;
      normalizedPage = `whape.5araang.in${p}`;
    }

    // Read Sec-CH-UA-Model header and clean quotes
    const headerModel = (request.headers.get('sec-ch-ua-model') || '').replace(/"/g, '').trim();
    let resolvedModel = headerModel || bodyDeviceModel || '';
    if (!resolvedModel || resolvedModel.toLowerCase() === 'k') {
      const estimated = estimateDeviceFromGPU(bodyGpu);
      if (estimated) resolvedModel = estimated;
    }

    // Modify user agent if it contains the frozen "; K" model identifier
    let userAgent = rawUserAgent;
    if (resolvedModel && resolvedModel.toLowerCase() !== 'k' && userAgent.includes('; K')) {
      userAgent = userAgent.replace(/; K\b/, '; ' + resolvedModel);
    }

    // Match country and city from the SAME provider so Cloudflare US + Vercel Mumbai never mix into "Mumbai, United States"
    const cfCountry = request.headers.get('cf-ipcountry') || '';
    const cfCity = request.headers.get('cf-ipcity') || '';
    const vercelCountry = request.headers.get('x-vercel-ip-country') || '';
    const vercelCity = request.headers.get('x-vercel-ip-city') || '';

    let country = '';
    let city = '';
    if (cfCountry) {
      country = cfCountry;
      city = cfCity;
    } else if (vercelCountry) {
      country = vercelCountry;
      city = vercelCity;
    }

    if (city) {
      try { city = decodeURIComponent(city); } catch {}
    }

    if (ip && isPrivateIP(ip)) {
      city = 'Localhost';
      country = 'Dev';
    } else if ((!country || !city) && ip) {
      try {
        const whoRes = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(1500) });
        if (whoRes.ok) {
          const geo = await whoRes.json();
          if (geo && geo.success !== false) {
            if (!city && geo.city) city = geo.city;
            if (!country && geo.country_code) country = geo.country_code;
          }
        }
      } catch {
        // Fallback to ip-api below
      }
      if (!country || !city) {
        try {
          const geoRes = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,countryCode`, { signal: AbortSignal.timeout(1500) });
          if (geoRes.ok) {
            const geo = await geoRes.json();
            if (geo.status === 'success') {
              if (!city && geo.city) city = geo.city;
              if (!country && geo.countryCode) country = geo.countryCode;
            }
          }
        } catch {
          // silently ignore external API failure
        }
      }
    }

    // Extract search terms from URL query params or Referrer
    let searchQuery = '';
    try {
      if (bodySearch) {
        const pageParams = new URLSearchParams(bodySearch);
        searchQuery = pageParams.get('q') || pageParams.get('query') || pageParams.get('search') || pageParams.get('utm_term') || pageParams.get('keyword') || pageParams.get('s') || '';
      }
      if (!searchQuery && referrer) {
        const refUrl = new URL(referrer);
        searchQuery = refUrl.searchParams.get('q') || refUrl.searchParams.get('p') || refUrl.searchParams.get('query') || refUrl.searchParams.get('search') || refUrl.searchParams.get('utm_term') || '';
      }
    } catch {}

    if (searchQuery && searchQuery.trim().length >= 2) {
      const q = searchQuery.toLowerCase().trim();
      // Record search query using maybeSingle so 0 rows return null without error
      supabase.from('searches').select('count').eq('query', q).maybeSingle().then(({ data }) => {
        if (data) {
          supabase.from('searches').update({ count: data.count + 1, last_searched: new Date().toISOString() }).eq('query', q);
        } else {
          supabase.from('searches').insert([{ query: q, count: 1, last_searched: new Date().toISOString() }]);
        }
      }).catch((e) => console.error('[SEARCH API] ERROR:', e));
    }

    // Detect the real traffic source (Instagram, WhatsApp, Google, etc.)
    const utmSource = new URL(`https://x.com?${body.search || ''}`).searchParams.get('utm_source') ||
                      (typeof source === 'string' ? source : '');
    const detectedSource = detectSource(referrer || '', userAgent, utmSource);

    const visitData = {
      page: normalizedPage,
      referrer: referrer || '',
      source: detectedSource,
      useragent: userAgent,
      ip: ip,
      country: country,
      city: city,
      continent: getContinent(country)
    };

    console.log(`[VISIT LOG] ${visitData.page} | IP: ${visitData.ip || 'local'} | Location: ${visitData.city || '-'}, ${visitData.country || '-'} | Source: ${visitData.source}`);
    
    // Attempt the insert. We log errors so they are visible in the terminal.
    let { error } = await supabase.from('visits').insert([visitData]);
    if (error) {
      console.error('[VISIT API] INSERT ERROR:', error.message);
      if (error.message?.includes('continent') || error.message?.includes('source')) {
        const { continent, source: _src, ...backupData } = visitData;
        const { error: retryError } = await supabase.from('visits').insert([backupData]);
        if (retryError) {
          console.error('[VISIT API] RETRY ERROR:', retryError.message);
          return NextResponse.json({ error: retryError.message }, { status: 500, headers: CORS_HEADERS });
        }
      } else {
        return NextResponse.json({ error: error.message }, { status: 500, headers: CORS_HEADERS });
      }
    }

    // Push instant live visitor event over WSS (Supabase Realtime) + optional Webhook
    // Runs on Edge Runtime (zero Vercel Node Fluid CPU) so admin dashboards update immediately without polling
    await broadcastLiveVisitor({
      ...visitData,
      site: isQrWalla ? 'qrwalla' : isWhape ? 'whape' : (siteLower || 'portfolio'),
    });

    return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
  } catch (err) {
    console.error('[VISIT API] UNCAUGHT ERROR:', err);
    return NextResponse.json({ error: 'Failed' }, { status: 500, headers: CORS_HEADERS });
  }
}
