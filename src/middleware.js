import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

let comingSoonCache = { ts: 0, value: false };
const COMING_SOON_CACHE_TTL_MS = 60 * 1000;

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  let rawHost = request.headers.get('host') || '';
  const hostname = rawHost.split(':')[0].toLowerCase();
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  const origin = isLocalhost ? `http://${rawHost}` : `https://${hostname}`;

  // Redirect legacy admin subdomains to new admin domain
  if (hostname === 'admin.sarang-space.site' || hostname === 'admin.sarangspace.site') {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.protocol = 'https';
    redirectUrl.host = 'admin.5araang.in';
    return NextResponse.redirect(redirectUrl, 301);
  }

  // ── Google Search Console 301 Permanent Change of Address Redirects ──
  const legacyDomains = [
    'sarang-space.site',
    'www.sarang-space.site',
    'sarangspace.site',
    'www.sarangspace.site',
  ];
  if (legacyDomains.includes(hostname)) {
    const targetUrl = new URL(
      pathname + (request.nextUrl.search || ''),
      'https://www.5araang.in'
    );
    return NextResponse.redirect(targetUrl, 301);
  }

  // Redirect apex 5araang.in → canonical www.5araang.in
  if (hostname === '5araang.in') {
    const targetUrl = new URL(
      pathname + (request.nextUrl.search || ''),
      'https://www.5araang.in'
    );
    return NextResponse.redirect(targetUrl, 301);
  }

  const isPrimaryDomain = [
    'www.5araang.in',
    '5araang.in',
    'localhost'
  ].includes(hostname);

  // Strict robots.txt block for all subdomains except the main portfolio website
  if (!isPrimaryDomain && pathname === '/robots.txt') {
    return new NextResponse("User-agent: *\nDisallow: /\n", {
      headers: {
        'Content-Type': 'text/plain',
        'X-Robots-Tag': 'noindex, nofollow, noarchive'
      }
    });
  }

  let subdomain = null;
  if (hostname.startsWith('admin.')) subdomain = 'admin';

  // Subdomain exclusion skip list (for API, static files, nextjs internals, and root assets)
  const isSubdomainSkip =
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    [
      '/robots.txt',
      '/sitemap.xml',
      '/manifest.json',
      '/manifest.webmanifest',
      '/favicon.ico',
      '/favicon.png',
      '/icon.png',
      '/apple-icon.png',
      '/coming-soon',
    ].includes(pathname) ||
    /\.(png|jpg|jpeg|gif|svg|ico|css|js|json|txt|woff|woff2|ttf|eot|mp4|webm)$/i.test(pathname);

  // ── Admin Subdomain Rewrites & Auth ─────────────────────────────────────────
  if (!isSubdomainSkip && subdomain === 'admin') {
    const isAdminLogin = pathname === '/login' || pathname === '/admin/login';
    if (!isAdminLogin) {
      const token = request.cookies.get('admin_token')?.value;
      if (!token) {
        const res = NextResponse.redirect(new URL('/login', origin));
        res.headers.set('X-Robots-Tag', 'noindex, nofollow');
        return res;
      }
      try {
        const secretStr = process.env.JWT_SECRET;
        if (!secretStr) {
          throw new Error('JWT_SECRET not configured');
        }
        const secret = new TextEncoder().encode(secretStr);
        await jwtVerify(token, secret);
      } catch {
        const res = NextResponse.redirect(new URL('/login', origin));
        res.cookies.delete('admin_token');
        res.headers.set('X-Robots-Tag', 'noindex, nofollow');
        return res;
      }
    }

    if (!pathname.startsWith('/admin')) {
      const targetPath = pathname === '/' ? '/admin' : `/admin${pathname}`;
      const res = NextResponse.rewrite(new URL(targetPath, request.url));
      res.headers.set('X-Robots-Tag', 'noindex, nofollow');
      return res;
    }
  }

  // ── Standard Admin Auth (Main Domain fallback) ────────────────────────────────
  if (!subdomain && pathname.startsWith('/admin') && pathname !== '/admin/login') {
    const token = request.cookies.get('admin_token')?.value;
    if (!token) {
      const res = NextResponse.redirect(new URL('/admin/login', origin));
      res.headers.set('X-Robots-Tag', 'noindex, nofollow');
      return res;
    }
    try {
      const secretStr = process.env.JWT_SECRET;
      if (!secretStr) {
        throw new Error('JWT_SECRET not configured');
      }
      const secret = new TextEncoder().encode(secretStr);
      await jwtVerify(token, secret);
    } catch {
      const res = NextResponse.redirect(new URL('/admin/login', origin));
      res.cookies.delete('admin_token');
      res.headers.set('X-Robots-Tag', 'noindex, nofollow');
      return res;
    }
  }

  // ── Coming soon gate ─────────────────────────────────────────────────────────
  // Skip: /coming-soon itself, /api/*, /_next/*, static files, and ALL bots/crawlers
  const ua = (request.headers.get('user-agent') || '').toLowerCase();
  const isBot =
    /bot|crawl|spider|slurp|googlebot|bingbot|yandex|baidu|duckduck|facebookexternalhit|twitterbot|linkedinbot|embedly|quora|pinterest|redditbot|applebot|gptbot|chatgpt-user|google-extended|anthropic|claudebot|perplexitybot|bytespider|ccbot|cohere-ai|ia_archiver|semrush|ahrefsbot|dotbot|rogerbot|seznambot|sogou|exabot|petalbot|mj12bot/i.test(ua);

  const skip =
    isBot ||
    subdomain === 'admin' ||
    pathname.startsWith('/admin') ||
    pathname === '/coming-soon' ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.includes('.');

  if (!skip) {
    // Check bypass cookie first (avoids hitting DB on every request)
    const bypass = request.cookies.get('cs_bypass')?.value;
    const csPass = process.env.COMING_SOON_PASSWORD;
    if (!csPass || bypass !== csPass) {
      // Hit Supabase REST directly with a 60s in-memory TTL cache per Edge isolate
      try {
        let isComingSoon = comingSoonCache.value;
        if (Date.now() - comingSoonCache.ts > COMING_SOON_CACHE_TTL_MS) {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/settings?key=eq.coming_soon&select=value`,
            {
              headers: {
                apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
                Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
              },
              cache: 'no-store',
              signal: AbortSignal.timeout(1500),
            }
          );
          const rows = await res.json();
          const row = Array.isArray(rows) ? rows[0] : null;
          isComingSoon = row?.value === true;
          comingSoonCache = { ts: Date.now(), value: isComingSoon };
        }
        if (isComingSoon) {
          return NextResponse.redirect(new URL('/coming-soon', origin));
        }
      } catch {
        // If Supabase unreachable, don't block the site
      }
    }
  }

  const response = NextResponse.next();
  if (subdomain === 'admin' || pathname.startsWith('/admin') || pathname === '/coming-soon' || pathname === '/offline') {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.svg$|.*\\.ico$).*)'],
};
