// Unknown enrichment values are not evidence of development traffic. PostgreSQL
// NOT/neq filters discard NULLs unless the NULL case is included explicitly.
const QR_PAGE_PREFIXES = [
  'qrwalla.in', 'www.qrwalla.in',
  'https://qrwalla.in', 'https://www.qrwalla.in',
  'http://qrwalla.in', 'http://www.qrwalla.in',
];

export function applyVisitFilters(query, site = 'portfolio') {
  if (site === 'qrwalla') {
    query = query.or(QR_PAGE_PREFIXES.map(prefix => `page.ilike.${prefix}%`).join(','));
  } else if (site === 'portfolio') {
    const excluded = [...QR_PAGE_PREFIXES.map(prefix => `${prefix}%`), '%whape%', '%5175%', '%wapi%', '%wacapi%'];
    query = query.or(`page.is.null,and(${excluded.map(pattern => `page.not.ilike.${pattern}`).join(',')})`);
  } else if (site === 'whape') {
    query = query
      .or('page.ilike.whape.5araang.in%,page.ilike.%whape%,page.ilike.%5175%,page.ilike.%wapi%,page.ilike.%wacapi%')
      .gte('created_at', '2026-11-19T00:00:00Z')
      .not('page', 'ilike', '%open-source%')
      .not('page', 'ilike', '%projects%')
      .not('page', 'ilike', '%resume%');
  }
  return query
    .or('city.is.null,city.neq.Localhost')
    .or('country.is.null,country.neq.Dev')
    .or('source.is.null,source.neq.localhost')
    .or('referrer.is.null,and(referrer.not.ilike.%localhost%,referrer.not.ilike.%127.0.0.1%,referrer.not.ilike.%:5173%,referrer.not.ilike.%:3000%)');
}

export function requireAnalyticsResult(result, label, { count = false } = {}) {
  if (!result || result.error || (count && !Number.isFinite(result.count))) {
    const error = new Error(`Analytics query failed: ${label}`);
    error.code = result?.error?.code || 'ANALYTICS_UNAVAILABLE';
    throw error;
  }
  return result;
}

// Continue beyond 10k records. An interrupted fetch must never be presented as
// a complete chart, and failed pages must never become plausible partial totals.
export async function fetchVisitPages(makePage, pageSize = 1000) {
  const records = [];
  for (let from = 0; ; from += pageSize) {
    const result = requireAnalyticsResult(await makePage(from, from + pageSize - 1), 'visit history');
    if (!Array.isArray(result.data)) throw new Error('Invalid analytics history response');
    records.push(...result.data);
    if (result.data.length < pageSize) return records;
  }
}

export function istDayKey(date = new Date()) {
  return new Date(new Date(date).getTime() + 19_800_000).toISOString().slice(0, 10);
}

export function istDateRange(year, month) {
  const y = Number(year);
  const m = month ? Number(month) : null;
  if (!Number.isInteger(y) || y < 2000 || y > 9998 ||
      (m !== null && (!Number.isInteger(m) || m < 1 || m > 12))) {
    throw new Error('Invalid analytics date filter');
  }
  return {
    start: new Date(Date.UTC(y, m === null ? 0 : m - 1, 1) - 19_800_000).toISOString(),
    end: new Date(Date.UTC(m === 12 || m === null ? y + 1 : y, m === null || m === 12 ? 0 : m, 1) - 19_800_000).toISOString(),
  };
}

export function countActiveSessions(sessions, site, now = Date.now()) {
  return Object.values(sessions || {}).filter(session => {
    if (!session || !Number.isFinite(session.lastSeen) ||
        session.lastSeen > now || now - session.lastSeen > 240_000) return false;
    const page = String(session.page || '/').toLowerCase();
    const sessionSite = /qrwalla\.in/.test(page) ? 'qrwalla'
      : /whape|5175|wapi|wacapi/.test(page) ? 'whape' : 'portfolio';
    return site === 'all' || site === sessionSite;
  }).length;
}
