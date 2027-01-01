import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAdminToken } from '@/lib/auth';
import { applyVisitFilters, fetchVisitPages, requireAnalyticsResult, istDayKey, istDateRange, countActiveSessions } from '@/lib/analyticsQueries';
import { supabase } from '@/lib/supabase';
import { getContinent } from '@/lib/utils/continent';
import { isLoopbackOrPrivateIp, isExcludedAdminIp, normalizeIp } from '@/lib/getClientIp';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

let statsResponseCache = new Map();
const STATS_CACHE_TTL_MS = 15 * 1000; // 15s cache to prevent repeated heavy CPU aggregation

const AI_SOURCE_SET = new Set(['ChatGPT', 'Gemini', 'Claude', 'Perplexity', 'Copilot', 'Grok', 'Meta AI', 'You.com', 'DeepSeek', 'Kimi', 'Poe', 'Phind']);

const SOURCE_PARAM_MAP = {
  instagram: 'Instagram', whatsapp: 'WhatsApp', twitter: 'Twitter / X', x: 'Twitter / X',
  facebook: 'Facebook',  linkedin: 'LinkedIn',  youtube: 'YouTube',     reddit: 'Reddit',
  google: 'Google',      bing: 'Bing',           tiktok: 'TikTok',      pinterest: 'Pinterest',
  chatgpt: 'ChatGPT',   gemini: 'Gemini',        claude: 'Claude',      perplexity: 'Perplexity',
  copilot: 'Copilot',   grok: 'Grok',            meta: 'Meta AI',       deepseek: 'DeepSeek',
  kimi: 'Kimi',         poe: 'Poe',              phind: 'Phind',
};

function detectFromUA(ua) {
  if (!ua) return null;
  const u = ua.toLowerCase();
  if (u.includes('instagram'))                                        return 'Instagram';
  if (u.includes('fban') || u.includes('fbav') || u.includes('fbios') || u.includes('facebook')) return 'Facebook';
  if (u.includes('whatsapp'))                                          return 'WhatsApp';
  if (u.includes('tiktok') || u.includes('musical_ly'))               return 'TikTok';
  if (u.includes('snapchat'))                                          return 'Snapchat';
  if (u.includes('twitter') || u.includes('tweet') || u.includes('x/')) return 'Twitter / X';
  if (u.includes('telegram'))                                          return 'Telegram';
  if (u.includes('linkedin'))                                          return 'LinkedIn';
  if (u.includes('pinterest'))                                         return 'Pinterest';
  if (u.includes('line/'))                                             return 'LINE';
  return null;
}

const OWN_HOSTS = new Set([
  '5araang.in',
  'www.5araang.in',
  'admin.5araang.in',
  'sarang-space.site',
  'www.sarang-space.site',
  'admin.sarang-space.site',
  'sarangspace.site',
  'www.sarangspace.site',
  'qrwalla.in',
  'www.qrwalla.in'
]);
function isInternalOrDev(hostname) {
  if (!hostname) return false;
  if (OWN_HOSTS.has(hostname)) return true;
  if (hostname === 'localhost' || hostname.startsWith('127.') ||
      hostname.startsWith('192.168.') || hostname.startsWith('10.') ||
      hostname.startsWith('172.')) return true;
  return false;
}

function parseSource(referrer) {
  if (!referrer || referrer === 'Direct' || referrer === 'direct') return 'Direct';
  const refStr = referrer.trim();
  const lowerRef = refStr.toLowerCase();

  // Fast string match for AI tools
  if (lowerRef.includes('chatgpt')) return 'ChatGPT';
  if (lowerRef.includes('gemini')) return 'Gemini';
  if (lowerRef.includes('claude')) return 'Claude';
  if (lowerRef.includes('perplexity')) return 'Perplexity';
  if (lowerRef.includes('copilot')) return 'Copilot';
  if (lowerRef.includes('grok')) return 'Grok';
  if (lowerRef.includes('meta.ai')) return 'Meta AI';
  if (lowerRef.includes('you.com')) return 'You.com';
  if (lowerRef.includes('deepseek')) return 'DeepSeek';
  if (lowerRef.includes('kimi')) return 'Kimi';
  if (lowerRef.includes('poe.com')) return 'Poe';
  if (lowerRef.includes('phind.com')) return 'Phind';

  // Social & search (catches .com, l.instagram, android-app://, utm_source, etc.)
  if (lowerRef.includes('instagram')) return 'Instagram';
  if (lowerRef.includes('google')) return 'Google';
  if (lowerRef.includes('bing')) return 'Bing';
  if (lowerRef.includes('yahoo')) return 'Yahoo';
  if (lowerRef.includes('duckduckgo')) return 'DuckDuckGo';
  if (lowerRef.includes('linkedin')) return 'LinkedIn';
  if (lowerRef.includes('twitter') || lowerRef.includes('t.co') || lowerRef.includes('x.com')) return 'Twitter / X';
  if (lowerRef.includes('facebook') || lowerRef.includes('fb.com')) return 'Facebook';
  if (lowerRef.includes('youtube') || lowerRef.includes('youtu.be')) return 'YouTube';
  if (lowerRef.includes('reddit')) return 'Reddit';
  if (lowerRef.includes('whatsapp')) return 'WhatsApp';
  if (lowerRef.includes('telegram')) return 'Telegram';
  if (lowerRef.includes('tiktok')) return 'TikTok';
  if (lowerRef.includes('pinterest')) return 'Pinterest';
  if (lowerRef.includes('snapchat')) return 'Snapchat';
  if (lowerRef.includes('github')) return 'GitHub';
  if (lowerRef.includes('vercel')) return 'Vercel';

  try {
    const fullUrl = (refStr.startsWith('http://') || refStr.startsWith('https://')) ? refStr : 'https://' + refStr;
    const h = new URL(fullUrl).hostname.toLowerCase();
    if (isInternalOrDev(h)) return null;
    return h.replace(/^www\./, '');
  } catch {
    return 'Direct';
  }
}

function resolveSource(source, referrer, userAgent) {
  // 1. Check explicit source param / column from DB first
  if (source && source !== 'Direct' && source !== 'direct') {
    const sClean = source.trim().toLowerCase();
    if (sClean.includes('instagram')) return 'Instagram';
    if (sClean.includes('whatsapp')) return 'WhatsApp';
    if (sClean.includes('twitter') || sClean === 'x') return 'Twitter / X';
    if (sClean.includes('facebook')) return 'Facebook';
    if (sClean.includes('linkedin')) return 'LinkedIn';
    if (sClean.includes('youtube')) return 'YouTube';
    if (sClean.includes('reddit')) return 'Reddit';
    if (sClean.includes('tiktok')) return 'TikTok';
    if (sClean.includes('telegram')) return 'Telegram';
    if (sClean.includes('snapchat')) return 'Snapchat';
    if (sClean.includes('pinterest')) return 'Pinterest';
    if (sClean.includes('github')) return 'GitHub';
    if (sClean.includes('google')) return 'Google';
    if (sClean.includes('bing')) return 'Bing';
    if (sClean.includes('chatgpt')) return 'ChatGPT';
    if (sClean.includes('gemini')) return 'Gemini';
    if (sClean.includes('claude')) return 'Claude';
    if (sClean.includes('perplexity')) return 'Perplexity';
    if (SOURCE_PARAM_MAP[sClean]) return SOURCE_PARAM_MAP[sClean];
    if (sClean.startsWith('http://') || sClean.startsWith('https://')) {
      const parsed = parseSource(source);
      if (parsed && parsed !== 'Direct') return parsed;
    }
    if (!isInternalOrDev(sClean)) {
      return source.charAt(0).toUpperCase() + source.slice(1);
    }
  }

  // 2. Check referrer
  const fromRef = parseSource(referrer);
  if (fromRef && fromRef !== 'Direct') return fromRef;

  // 3. User agent fallback for in-app browsers
  const fromUA = detectFromUA(userAgent);
  if (fromUA) return fromUA;

  return 'Direct';
}

async function isAdmin() {
  const store = await cookies();
  const token = store.get('admin_token')?.value;
  if (!token) return false;
  return verifyAdminToken(token);
}

export async function GET(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].filter(name => !process.env[name]);
  if (missing.length) {
    return NextResponse.json({ error: 'Analytics database configuration is missing.', missing }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
  try {
    const response = await loadStats(request);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    console.error('[Analytics stats]', error.message, error.code || '');
    return NextResponse.json({ error: 'Analytics could not be loaded. Check the database connection, schema and permissions. No new totals could be verified.' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
}

async function loadStats(request) {
  const { searchParams } = new URL(request.url);
  const siteFilter = (searchParams.get('site') || 'portfolio').toLowerCase();
  if (!['portfolio', 'qrwalla', 'whape', 'all'].includes(siteFilter)) return NextResponse.json({ error: 'Invalid site filter' }, { status: 400 }); // 'portfolio' | 'qrwalla' | 'all'
  const monthStr = searchParams.get('month');
  const yearStr = searchParams.get('year');
  const logPage = Math.max(1, parseInt(searchParams.get('logPage') || '1', 10) || 1);
  const logLimit = Math.max(1, Math.min(parseInt(searchParams.get('logLimit') || '50', 10) || 50, 200));
  const forceFresh = searchParams.get('fresh') === '1';

  const cacheKey = `${siteFilter}-${yearStr || 'all'}-${monthStr || 'all'}-${logPage}-${logLimit}`;
  if (forceFresh) {
    statsResponseCache.delete(cacheKey);
  }
  const cachedEntry = statsResponseCache.get(cacheKey);
  if (!forceFresh && cachedEntry && Date.now() - cachedEntry.ts < STATS_CACHE_TTL_MS) {
    return NextResponse.json(cachedEntry.payload);
  }

  let filterStart = null;
  let filterEnd = null;

  if (monthStr && !yearStr) return NextResponse.json({ error: 'Choose a year when filtering by month.' }, { status: 400 });
  if (yearStr) {
    try {
      const range = istDateRange(yearStr, monthStr);
      filterStart = range.start;
      filterEnd = range.end;
    } catch {
      return NextResponse.json({ error: 'Invalid analytics date filter.' }, { status: 400 });
    }
  }

  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const todayStart    = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - IST_OFFSET_MS);
  const oneYearAgo    = new Date(); oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  // Pagination offset for logs
  const logOffset = (logPage - 1) * logLimit;

  const applySiteFilter = query => applyVisitFilters(query, siteFilter);

  let totalVisitsQuery = applySiteFilter(supabase.from('visits').select('*', { count: 'exact', head: true }));
  let todayVisitsQuery = applySiteFilter(supabase.from('visits').select('*', { count: 'exact', head: true }).gte('created_at', todayStart.toISOString()));
  const activeUsersQuery = supabase.from('settings').select('value').eq('key', 'active_sessions').limit(1);
  let totalClicksQuery = supabase.from('ad_clicks').select('*', { count: 'exact', head: true });
  let totalReviewsQuery = supabase.from('reviews').select('*', { count: 'exact', head: true });
  let totalLogsQuery = applySiteFilter(supabase.from('visits').select('*', { count: 'exact', head: true }));
  let recentVisitsQuery = applySiteFilter(supabase.from('visits').select('*')).order('created_at', { ascending: false }).range(logOffset, logOffset + logLimit - 1);
  let allClicksQuery = supabase.from('ad_clicks').select('label, url, created_at').order('created_at', { ascending: false }).limit(5000);

  if (filterStart && filterEnd) {
    totalVisitsQuery = totalVisitsQuery.gte('created_at', filterStart).lt('created_at', filterEnd);
    totalClicksQuery = totalClicksQuery.gte('created_at', filterStart).lt('created_at', filterEnd);
    totalReviewsQuery = totalReviewsQuery.gte('created_at', filterStart).lt('created_at', filterEnd);
    totalLogsQuery = totalLogsQuery.gte('created_at', filterStart).lt('created_at', filterEnd);
    recentVisitsQuery = recentVisitsQuery.gte('created_at', filterStart).lt('created_at', filterEnd);
    allClicksQuery = allClicksQuery.gte('created_at', filterStart).lt('created_at', filterEnd);
  }

  // ── Consolidated single-pass visit fetcher (avoids duplicate 50k-row loops) ──
  async function fetchConsolidatedVisits(fStart, fEnd) {
    return fetchVisitPages((from, to) => {
      let query = applySiteFilter(supabase.from('visits')
        .select('created_at, page, source, referrer, useragent, country, continent'))
        .order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, to);
      if (fStart && fEnd) query = query.gte('created_at', fStart).lt('created_at', fEnd);
      return query;
    });
  }

  const results = await Promise.all([
    totalVisitsQuery,
    todayVisitsQuery,
    totalClicksQuery,
    totalReviewsQuery,
    activeUsersQuery,
    totalLogsQuery,
    supabase.from('searches').select('*').order('count', { ascending: false }).limit(10),
    recentVisitsQuery,
    allClicksQuery,
    fetchConsolidatedVisits(filterStart, filterEnd),
    applyVisitFilters(supabase.from('visits').select('*', { count: 'exact', head: true }), 'qrwalla'),
    applyVisitFilters(supabase.from('visits').select('*', { count: 'exact', head: true }), 'qrwalla').gte('created_at', todayStart.toISOString()),
    siteFilter === 'qrwalla'
      ? supabase.from('dynamic_qr_codes').select('*', { count: 'exact', head: true }).neq('title', '[DELETED]')
      : Promise.resolve({ count: 0 }),
    siteFilter === 'qrwalla'
      ? supabase.from('qr_scans').select('*', { count: 'exact', head: true })
      : Promise.resolve({ count: 0 }),
    siteFilter === 'qrwalla'
      ? supabase.from('qr_users').select('*', { count: 'exact', head: true })
      : Promise.resolve({ count: 0 }),
    siteFilter === 'qrwalla'
      ? supabase.from('qr_users').select('id, email, user_code, name, role, total_qrs, last_login, created_at').order('created_at', { ascending: false }).limit(50)
      : Promise.resolve({ data: [] }),
  ]);

  const labels = ['total visits', 'today visits', 'clicks', 'reviews', 'active users', 'visit log count', 'searches', 'recent visits', 'click details', 'history', 'QRWALLA total', 'QRWALLA today', 'QR codes', 'QR scans', 'QR users', 'recent QR users'];
  results.forEach((result, index) => {
    if (index !== 9) requireAnalyticsResult(result, labels[index], { count: [0, 1, 2, 3, 5, 10, 11, 12, 13, 14].includes(index) });
  });
  const [
    { count: totalVisits },
    { count: todayVisits },
    { count: totalClicks },
    { count: totalReviews },
    activeSessionResult,
    { count: totalLogs },
    { data: topSearches },
    { data: recentVisits },
    { data: allClicks },
    allVisits,
    { count: qrwallaTotalVisits },
    { count: qrwallaTodayVisits },
    { count: totalQrCodes },
    { count: totalQrScans },
    { count: totalQrUsers },
    recentQrUsers,
  ] = results;

  const activeUsers = countActiveSessions(activeSessionResult.data?.[0]?.value, siteFilter);

  const chartSinceIso = filterStart || oneYearAgo.toISOString();
  const allChartVisits = allVisits.filter(v => v.created_at && v.created_at >= chartSinceIso);

  // ── Helper to generate continuous day list (strictly sorted) ──────────────
  function getContinuousDays(numDays) {
    const days = [];
    const now = new Date();
    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      days.push(istDayKey(d));
    }
    return days;
  }

  // ── Helper to generate continuous month list (strictly sorted) ────────────
  function getContinuousMonths(numMonths) {
    const months = [];
    const now = new Date(Date.now() + IST_OFFSET_MS);
    for (let i = numMonths - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      months.push(`${yyyy}-${mm}`);
    }
    return months;
  }

  // ── Helper to generate 24 hours for today ──────────────────────────────────
  function getContinuousHours() {
    const hours = [];
    for (let h = 0; h < 24; h++) {
      hours.push(String(h).padStart(2, '0') + ':00');
    }
    return hours;
  }

  // Aggregate counts into maps
  const dayCountMap = {};
  const monthCountMap = {};
  const todayHourlyMap = {};
  const todayStartIso = todayStart.toISOString();

  allChartVisits.forEach(v => {
    if (!v.created_at) return;
    const istDate = new Date(new Date(v.created_at).getTime() + IST_OFFSET_MS);
    const istIso = istDate.toISOString();
    const dStr = istIso.split('T')[0];
    const mStr = istIso.slice(0, 7);

    dayCountMap[dStr] = (dayCountMap[dStr] || 0) + 1;
    monthCountMap[mStr] = (monthCountMap[mStr] || 0) + 1;

    // Hourly visit time for today (12:00 AM to 12:00 AM IST)
    if (v.created_at >= todayStartIso) {
      const hourStr = istIso.slice(11, 13) + ':00';
      todayHourlyMap[hourStr] = (todayHourlyMap[hourStr] || 0) + 1;
    }
  });

  // Pre-fill continuous arrays so all dates are strictly sorted and never missing
  const visitsPerHourToday = getContinuousHours().map(h => ({
    _id: h,
    count: todayHourlyMap[h] || 0,
  }));

  const visitsPerDay = getContinuousDays(7).map(d => ({
    _id: d,
    count: dayCountMap[d] || 0,
  }));

  const visitsPerDay30 = getContinuousDays(30).map(d => ({
    _id: d,
    count: dayCountMap[d] || 0,
  }));

  const visitsPerMonth6 = getContinuousMonths(6).map(m => ({
    _id: m,
    count: monthCountMap[m] || 0,
  }));

  const visitsPerMonth12 = getContinuousMonths(12).map(m => ({
    _id: m,
    count: monthCountMap[m] || 0,
  }));

  // ── Link clicks ───────────────────────────────────────────────────────────
  let totalDownloads = 0;
  const clicksByLabelMap = {};
  (allClicks || []).forEach(c => {
    if (c.label === 'Open Source Download') totalDownloads++;
    if (!clicksByLabelMap[c.label]) clicksByLabelMap[c.label] = { _id: c.label, count: 0, url: c.url };
    clicksByLabelMap[c.label].count++;
  });
  const clicksByLabel = Object.values(clicksByLabelMap).sort((a, b) => b.count - a.count).slice(0, 10);

  // ── Visits by page ────────────────────────────────────────────────────────
  const visitsByPageMap = {};
  (allVisits || []).forEach(v => {
    const p = v.page || '/';
    if (!visitsByPageMap[p]) visitsByPageMap[p] = { _id: p, count: 0 };
    visitsByPageMap[p].count++;
  });
  const visitsByPage = Object.values(visitsByPageMap).sort((a, b) => b.count - a.count);

  // ── Traffic sources ───────────────────────────────────────────────────────
  const NAMED_SOURCES = new Set([
    'Direct','Instagram','Facebook','Google','Bing','Yahoo','DuckDuckGo',
    'LinkedIn','Twitter / X','YouTube','Reddit','WhatsApp','Telegram','TikTok',
    'Snapchat','Pinterest','LINE','GitHub','Vercel','Google App',
    'ChatGPT','Gemini','Claude','Perplexity','Copilot','Grok','Meta AI','You.com',
    'DeepSeek','Kimi','Poe','Phind',
  ]);

  const visitsBySourceMap = {};
  (allVisits || []).forEach(v => {
    const src = resolveSource(v.source, v.referrer, v.useragent);
    if (!src) return; // skip internal / dev traffic
    visitsBySourceMap[src] = (visitsBySourceMap[src] || 0) + 1;
  });
  const visitsBySource = Object.entries(visitsBySourceMap)
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => {
      const aIsNamed = NAMED_SOURCES.has(a.source);
      const bIsNamed = NAMED_SOURCES.has(b.source);
      if (aIsNamed && !bIsNamed) return -1; // named first
      if (!aIsNamed && bIsNamed) return 1;  // urls last
      return b.count - a.count;             // then by count
    });

  // ── AI traffic ────────────────────────────────────────────────────────────
  const aiVisits = visitsBySource.filter(v => AI_SOURCE_SET.has(v.source));

  // ── Country breakdown ─────────────────────────────────────────────────────
  const countryMap = {};
  (allVisits || []).forEach(v => {
    const raw = String(v.country || '').trim();
    if (!raw) return;
    const upper = raw.toUpperCase();
    if (upper === 'DEV' || upper === 'LOCALHOST') return;
    let norm = upper;
    if (norm === 'INDIA') norm = 'IN';
    else if (norm === 'UNITED STATES' || norm === 'USA') norm = 'US';
    else if (norm === 'UNITED KINGDOM' || norm === 'UK') norm = 'GB';
    else if (norm === 'PAKISTAN') norm = 'PK';
    else if (norm === 'CANADA') norm = 'CA';
    else if (norm === 'AUSTRALIA') norm = 'AU';
    else if (norm === 'GERMANY') norm = 'DE';
    else if (norm === 'FRANCE') norm = 'FR';
    else if (norm === 'CHINA') norm = 'CN';
    else if (norm === 'BRAZIL') norm = 'BR';
    countryMap[norm] = (countryMap[norm] || 0) + 1;
  });

  const visitsByCountry = Object.entries(countryMap)
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  // ── Continent breakdown ───────────────────────────────────────────────────
  const continentMap = {};
  (allVisits || []).forEach(v => {
    const continent = v.continent || getContinent(v.country);
    if (continent && continent !== 'Localhost' && continent !== 'Dev') {
      continentMap[continent] = (continentMap[continent] || 0) + 1;
    }
  });

  const visitsByContinent = Object.entries(continentMap)
    .map(([continent, count]) => ({ continent, count }))
    .sort((a, b) => b.count - a.count);

  function safeDecode(val) {
    if (!val || typeof val !== 'string') return '';
    try {
      return decodeURIComponent(val.replace(/\+/g, ' ')).trim();
    } catch {
      return val.trim();
    }
  }

  function cleanPageUrl(page) {
    if (!page || typeof page !== 'string') return siteFilter === 'whape' ? 'whape.5araang.in/' : '/';
    let p = page.replace('whape.dev', 'whape.5araang.in');
    if (p.includes('.vercel.app')) {
      const idx = p.lastIndexOf('.vercel.app');
      const suffix = p.substring(idx + 11);
      p = `whape.5araang.in${suffix.startsWith('/') ? suffix : '/' + suffix}`;
    }
    return p;
  }

  // ── Recent visits ─────────────────────────────────────────────────────────
  const mappedRecentVisits = (recentVisits || [])
    .filter(v => {
      if (!v) return false;
      const ip = normalizeIp(v.ip || '');
      if (ip && (isExcludedAdminIp(ip) || isLoopbackOrPrivateIp(ip))) return false;
      const p = (v.page || '').toLowerCase();
      if (p.includes('@')) return false;
      return true;
    })
    .map(v => ({
      ...v,
      ip: normalizeIp(v.ip || ''),
      page: cleanPageUrl(v.page),
      city: safeDecode(v.city),
      country: safeDecode(v.country),
      createdAt: v.created_at,
    }));

  const cleanVisitsByPage = (visitsByPage || []).map(v => ({
    ...v,
    _id: cleanPageUrl(v._id)
  }));

  const payload = {
    site:               siteFilter,
    generatedAt: new Date().toISOString(),
    dateRange: { start: filterStart, end: filterEnd },
    historyRows: allVisits.length,
    totalVisits:        totalVisits        || 0,
    todayVisits:        todayVisits        || 0,
    qrwallaTotalVisits: qrwallaTotalVisits || 0,
    qrwallaTodayVisits: qrwallaTodayVisits || 0,
    combinedTotalVisits: (siteFilter === 'portfolio' ? (totalVisits || 0) + (qrwallaTotalVisits || 0) : (totalVisits || 0)),
    totalQrCodes:       totalQrCodes       || 0,
    totalQrScans:       totalQrScans       || 0,
    totalUsers:         totalQrUsers       || 0,
    recentUsers:        recentQrUsers?.data || [],
    totalClicks:        totalClicks        || 0,
    totalReviews:       totalReviews       || 0,
    totalDownloads:     totalDownloads     || 0,
    activeUsers:        activeUsers        || 0,
    totalLogs:          totalLogs          || 0,
    logPage,
    logLimit,
    topSearches:        topSearches        || [],
    recentVisits:       mappedRecentVisits,
    clicksByLabel,
    visitsByPage:       cleanVisitsByPage,
    visitsBySource,
    aiVisits,
    visitsPerHourToday,
    visitsPerDay,
    visitsPerDay30,
    visitsPerMonth6,
    visitsPerMonth12,
    visitsByCountry,
    visitsByContinent,
  };

  if (statsResponseCache.size > 25) {
    statsResponseCache.clear();
  }
  statsResponseCache.set(cacheKey, { ts: Date.now(), payload });

  return NextResponse.json(payload);
}
