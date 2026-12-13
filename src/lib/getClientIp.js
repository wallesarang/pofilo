/**
 * Extract the real client IP behind Cloudflare, Vercel, and reverse proxies.
 * Handles IPv4-mapped IPv6 (::ffff:x.x.x.x), ports, and multi-hop X-Forwarded-For chains.
 */

const ADMIN_EXCLUDED_IPS = new Set(['157.51.207.199']);

export function normalizeIp(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let ip = raw.trim();
  if (!ip || ip.toLowerCase() === 'unknown') return '';

  // Strip IPv4-mapped IPv6 prefix
  ip = ip.replace(/^::ffff:/i, '');

  // Strip bracketed IPv6 with optional port: [2001:db8::1]:1234 -> 2001:db8::1
  if (ip.startsWith('[')) {
    const closeIdx = ip.indexOf(']');
    if (closeIdx !== -1) ip = ip.slice(1, closeIdx);
  } else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    // Strip IPv4 port: 1.2.3.4:54321 -> 1.2.3.4
    ip = ip.split(':')[0];
  }

  return ip.trim();
}

export function isLoopbackOrPrivateIp(rawIp) {
  const ip = normalizeIp(rawIp);
  if (!ip) return false;
  const lower = ip.toLowerCase();
  return (
    lower === '::1' ||
    lower === '0:0:0:0:0:0:0:1' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === 'localhost' ||
    lower.startsWith('127.') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower) ||
    lower.startsWith('169.254.') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:')
  );
}

export function isExcludedAdminIp(rawIp) {
  const ip = normalizeIp(rawIp);
  return Boolean(ip && ADMIN_EXCLUDED_IPS.has(ip));
}

export function getClientIp(request) {
  const headers = request?.headers;
  if (!headers) return '';

  const getHeader = (name) =>
    typeof headers.get === 'function' ? headers.get(name) || '' : headers[name] || '';

  // 1. Authoritative single-client headers first (Cloudflare, Akamai, Vercel)
  const directCandidates = [
    getHeader('cf-connecting-ip'),
    getHeader('true-client-ip'),
    getHeader('x-vercel-forwarded-for')?.split(',')[0],
    getHeader('x-real-ip'),
    getHeader('x-client-ip'),
  ]
    .map(normalizeIp)
    .filter(Boolean);

  for (const candidate of directCandidates) {
    if (!isLoopbackOrPrivateIp(candidate)) return candidate;
  }

  // 2. X-Forwarded-For chain: pick the first public IP (left-to-right), fallback to first entry
  const xff = getHeader('x-forwarded-for');
  if (xff) {
    const chain = xff
      .split(',')
      .map(normalizeIp)
      .filter(Boolean);
    const firstPublic = chain.find((ip) => !isLoopbackOrPrivateIp(ip));
    if (firstPublic) return firstPublic;
    if (chain[0]) return chain[0];
  }

  return directCandidates[0] || '';
}
