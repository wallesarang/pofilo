import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Redis from 'ioredis';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverMemoryCache = new Map();
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
let isRedisConnected = false;
let redisClient = null;

try {
  redisClient = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      if (times > 5) return null;
      return Math.min(times * 1000, 3000);
    },
    lazyConnect: false,
    enableOfflineQueue: false,
  });

  redisClient.on('connect', () => {
    isRedisConnected = true;
    console.log('⚡ Connected to Open Source Redis at ' + REDIS_URL);
  });

  redisClient.on('error', () => {
    isRedisConnected = false;
  });
} catch {
  isRedisConnected = false;
}

let sbUrl = process.env.VITE_SUPABASE_URL;
let sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
try {
  const rootEnvPath = path.resolve(__dirname, '../.env');
  if (fs.existsSync(rootEnvPath)) {
    const rootEnv = fs.readFileSync(rootEnvPath, 'utf-8');
    sbUrl = sbUrl || rootEnv.match(/SUPABASE_URL=(.*)/)?.[1]?.trim();
    const sKey = rootEnv.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)?.[1]?.trim();
    if (sKey) sbKey = sKey;
  }
} catch {}
try {
  const envContent = fs.readFileSync(path.resolve(__dirname, '.env'), 'utf-8');
  sbUrl = sbUrl || envContent.match(/VITE_SUPABASE_URL=(.*)/)?.[1]?.trim();
  const sKey = envContent.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)?.[1]?.trim();
  if (sKey) sbKey = sKey;
  if (!sbKey) sbKey = envContent.match(/VITE_SUPABASE_ANON_KEY=(.*)/)?.[1]?.trim();
} catch {}

const supabaseServer = sbUrl && sbKey ? createClient(sbUrl, sbKey) : null;

function computeAppIntent(cleanUrl, appParam) {
  let app = (appParam || '').toLowerCase();
  if (!app) {
    if (cleanUrl.includes('youtube.com') || cleanUrl.includes('youtu.be')) app = 'youtube';
    else if (cleanUrl.includes('instagram.com')) app = 'instagram';
    else if (cleanUrl.includes('spotify.com')) app = 'spotify';
    else if (cleanUrl.includes('linkedin.com')) app = 'linkedin';
    else if (cleanUrl.includes('twitter.com') || cleanUrl.includes('x.com')) app = 'twitter';
    else if (cleanUrl.includes('t.me')) app = 'telegram';
    else if (cleanUrl.includes('wa.me')) app = 'whatsapp';
    else if (cleanUrl.includes('snapchat.com')) app = 'snapchat';
  }

  const strippedHttp = cleanUrl.replace(/^https?:\/\//i, '');
  let intent = '';
  let scheme = '';

  if (app === 'youtube') {
    const vid = cleanUrl.match(/[?&]v=([a-zA-Z0-9_-]+)/) || cleanUrl.match(/youtu\.be\/([a-zA-Z0-9_-]+)/) || cleanUrl.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]+)/);
    if (vid && vid[1]) {
      intent = `intent://www.youtube.com/watch?v=${vid[1]}#Intent;package=com.google.android.youtube;scheme=https;end`;
      scheme = `vnd.youtube://${vid[1]}`;
    } else {
      intent = `intent://${strippedHttp}#Intent;package=com.google.android.youtube;scheme=https;end`;
      scheme = `youtube://${strippedHttp}`;
    }
  } else if (app === 'linkedin') {
    const inM = cleanUrl.match(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/);
    if (inM && inM[1]) {
      intent = `intent://linkedin.com/in/${inM[1]}#Intent;package=com.linkedin.android;scheme=https;end`;
      scheme = `linkedin://profile/${inM[1]}`;
    } else {
      intent = `intent://${strippedHttp}#Intent;package=com.linkedin.android;scheme=https;end`;
      scheme = `linkedin://`;
    }
  } else if (app === 'instagram') {
    const reelMatch = cleanUrl.match(/instagram\.com\/(?:reel|p)\/([a-zA-Z0-9_-]+)/);
    const userMatch = cleanUrl.match(/instagram\.com\/([a-zA-Z0-9_.]+)/);
    if (reelMatch && reelMatch[1]) {
      intent = `intent://${strippedHttp}#Intent;package=com.instagram.android;scheme=https;end`;
      scheme = `instagram://media?id=${reelMatch[1]}`;
    } else if (userMatch && userMatch[1] && !['explore', 'reels', 'stories'].includes(userMatch[1])) {
      intent = `intent://instagram.com/_u/${userMatch[1]}#Intent;package=com.instagram.android;scheme=https;end`;
      scheme = `instagram://user?username=${userMatch[1]}`;
    } else {
      intent = `intent://${strippedHttp}#Intent;package=com.instagram.android;scheme=https;end`;
      scheme = `instagram://app`;
    }
  } else if (app === 'spotify') {
    const spMatch = cleanUrl.match(/open\.spotify\.com\/(track|playlist|album|artist)\/([a-zA-Z0-9]+)/);
    if (spMatch) {
      intent = `intent://open.spotify.com/${spMatch[1]}/${spMatch[2]}#Intent;package=com.spotify.music;scheme=https;end`;
      scheme = `spotify:${spMatch[1]}:${spMatch[2]}`;
    } else {
      intent = `intent://${strippedHttp}#Intent;package=com.spotify.music;scheme=https;end`;
      scheme = `spotify://`;
    }
  } else if (app === 'telegram') {
    const tgMatch = cleanUrl.match(/t\.me\/(\+?[a-zA-Z0-9_-]+)/);
    if (tgMatch && tgMatch[1]) {
      const target = tgMatch[1];
      if (target.startsWith('+')) {
        intent = `tg://join?invite=${target.replace('+', '')}`;
        scheme = `tg://join?invite=${target.replace('+', '')}`;
      } else {
        intent = `tg://resolve?domain=${target}`;
        scheme = `tg://resolve?domain=${target}`;
      }
    } else {
      intent = `tg://`;
      scheme = `tg://`;
    }
  } else if (app === 'twitter') {
    const tweetMatch = cleanUrl.match(/(?:twitter|x)\.com\/[a-zA-Z0-9_]+\/status\/([0-9]+)/);
    const userMatch = cleanUrl.match(/(?:twitter|x)\.com\/([a-zA-Z0-9_]+)/);
    if (tweetMatch && tweetMatch[1]) {
      intent = `intent://${strippedHttp}#Intent;package=com.twitter.android;scheme=https;end`;
      scheme = `twitter://status?id=${tweetMatch[1]}`;
    } else if (userMatch && userMatch[1]) {
      intent = `intent://twitter.com/${userMatch[1]}#Intent;package=com.twitter.android;scheme=https;end`;
      scheme = `twitter://user?screen_name=${userMatch[1]}`;
    } else {
      intent = `intent://${strippedHttp}#Intent;package=com.twitter.android;scheme=https;end`;
      scheme = `twitter://`;
    }
  } else if (app === 'whatsapp') {
    const waMatch = cleanUrl.match(/wa\.me\/([0-9+]+)/);
    const phone = waMatch ? waMatch[1].replace(/[^0-9]/g, '') : '';
    intent = phone ? `intent://send?phone=${phone}#Intent;package=com.whatsapp;scheme=whatsapp;end` : `intent://${strippedHttp}#Intent;package=com.whatsapp;scheme=whatsapp;end`;
    scheme = phone ? `whatsapp://send?phone=${phone}` : `whatsapp://`;
  } else if (app === 'snapchat') {
    const snapMatch = cleanUrl.match(/snapchat\.com\/add\/([a-zA-Z0-9_.-]+)/);
    const snapUser = snapMatch ? snapMatch[1] : '';
    intent = snapUser ? `intent://add/${snapUser}#Intent;package=com.snapchat.android;scheme=snapchat;end` : `intent://${strippedHttp}#Intent;package=com.snapchat.android;scheme=snapchat;end`;
    scheme = snapUser ? `snapchat://add/${snapUser}` : `snapchat://`;
  } else {
    intent = `intent://${strippedHttp}#Intent;scheme=https;end`;
    scheme = cleanUrl;
  }

  return { intent, scheme };
}

export function attachDevMiddleware(server) {
  server.middlewares.use(async (req, res, next) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;

    if (pathname === '/open' || pathname.startsWith('/open/')) {
      let targetUrl = parsedUrl.searchParams.get('url');
      const directParam = parsedUrl.searchParams.get('direct');
      const appParam = (parsedUrl.searchParams.get('app') || '').toLowerCase();
      const isDirect = directParam === '1' || directParam === 'true' || directParam === 'yes';

      if (!targetUrl && pathname.startsWith('/open/')) {
        const openSlug = pathname.replace(/^\/open\/?/i, '').toLowerCase();
        if (openSlug) {
          targetUrl = serverMemoryCache.get(openSlug);
          if (targetUrl && targetUrl.startsWith('__APPOPENER__:')) {
            targetUrl = targetUrl.replace('__APPOPENER__:', '');
          }
        }
      }

      if (targetUrl) {
        let cleanUrl = String(targetUrl).trim();
        if (!/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith('intent://') && !cleanUrl.startsWith('tg://')) {
          cleanUrl = `https://${cleanUrl}`;
        }

        const ua = req.headers['user-agent'] || '';
        const isAndroid = /Android/i.test(ua);
        const isIOS = /iPhone|iPad|iPod/i.test(ua);

        if (!isAndroid && !isIOS) {
          res.writeHead(302, {
            Location: cleanUrl,
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'X-Engine': 'Zero-UI-Desktop-Hop',
          });
          return res.end();
        }

        if (isDirect) {
          const { intent, scheme } = computeAppIntent(cleanUrl, appParam);
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'X-Engine': 'Zero-UI-Zero-CSS-Mobile-Launcher',
          });
          return res.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Opening...</title><script>(function(){var isAndroid=${isAndroid},isIOS=${isIOS};var target=${JSON.stringify(cleanUrl)},intent=${JSON.stringify(intent)},scheme=${JSON.stringify(scheme)};if(isAndroid&&intent){window.location.replace(intent);setTimeout(function(){window.location.replace(target);},1200);}else if(isIOS&&scheme){window.location.replace(scheme);setTimeout(function(){window.location.replace(target);},1200);}else{window.location.replace(target);}})();</script></head><body style="background:transparent;margin:0;padding:0;"></body></html>`);
        }
      }
    }

    if (pathname === '/api/redis-status' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          connected: isRedisConnected,
          redisUrl: REDIS_URL,
          memoryKeysCount: serverMemoryCache.size,
          version: 'Redis 8.x Open Source',
        })
      );
    }

    if (pathname === '/api/cache-sync' && req.method === 'POST') {
      const clientIp = req.socket?.remoteAddress || '';
      const host = req.headers.host || '';
      const isLocal = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === '::ffff:127.0.0.1' || host.includes('localhost') || host.includes('127.0.0.1');
      if (!isLocal) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Forbidden' }));
      }

      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', async () => {
        try {
          const { slug, targetUrl, action, isAppOpener } = JSON.parse(body);
          const cleanSlug = slug?.toLowerCase();

          if (action === 'delete') {
            serverMemoryCache.set(cleanSlug, '__DELETED__');
            if (isRedisConnected && redisClient) {
              await redisClient.del(`qr:${cleanSlug}`).catch(() => {});
              await redisClient.del(`opener:${cleanSlug}`).catch(() => {});
              await redisClient.set(`deleted:${cleanSlug}`, '1', 'EX', 86400).catch(() => {});
            }
            if (supabaseServer) {
              await supabaseServer.from('dynamic_qr_codes').delete().eq('slug', cleanSlug).catch(() => {});
            }
          } else if (action === 'pause') {
            serverMemoryCache.set(cleanSlug, '__PAUSED__');
            if (isRedisConnected && redisClient) {
              await redisClient.del(`qr:${cleanSlug}`).catch(() => {});
              await redisClient.del(`opener:${cleanSlug}`).catch(() => {});
              await redisClient.set(`paused:${cleanSlug}`, '1', 'EX', 86400).catch(() => {});
            }
            if (supabaseServer) {
              await supabaseServer
                .from('dynamic_qr_codes')
                .update({ is_active: false, updated_at: new Date().toISOString() })
                .eq('slug', cleanSlug)
                .catch(() => {});
            }
          } else if (action === 'resume') {
            serverMemoryCache.delete(cleanSlug);
            if (isRedisConnected && redisClient) {
              await redisClient.del(`paused:${cleanSlug}`).catch(() => {});
            }
            if (supabaseServer) {
              await supabaseServer
                .from('dynamic_qr_codes')
                .update({ is_active: true, updated_at: new Date().toISOString() })
                .eq('slug', cleanSlug)
                .catch(() => {});
            }
          } else if (cleanSlug && targetUrl) {
            serverMemoryCache.delete(cleanSlug);
            const safeUrl = String(targetUrl).trim();
            const isSafeProtocol = /^(https?:|tel:|mailto:|wa\.me)/i.test(safeUrl);
            if (!isSafeProtocol) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              return res.end(JSON.stringify({ error: 'Invalid URL scheme' }));
            }

            if (isAppOpener) {
              serverMemoryCache.set(cleanSlug, `__APPOPENER__:${safeUrl}`);
              if (isRedisConnected && redisClient) {
                await redisClient.set(`opener:${cleanSlug}`, safeUrl, 'EX', 86400).catch(() => {});
                await redisClient.set(`qr:${cleanSlug}`, safeUrl, 'EX', 86400).catch(() => {});
                await redisClient.del(`deleted:${cleanSlug}`).catch(() => {});
                await redisClient.del(`paused:${cleanSlug}`).catch(() => {});
              }
            } else {
              serverMemoryCache.set(cleanSlug, safeUrl);
              if (isRedisConnected && redisClient) {
                await redisClient.set(`qr:${cleanSlug}`, safeUrl, 'EX', 86400).catch(() => {});
                await redisClient.del(`deleted:${cleanSlug}`).catch(() => {});
                await redisClient.del(`opener:${cleanSlug}`).catch(() => {});
                await redisClient.del(`paused:${cleanSlug}`).catch(() => {});
              }
            }
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(
            JSON.stringify({
              success: true,
              count: serverMemoryCache.size,
              redisSaved: isRedisConnected,
            })
          );
        } catch {
          res.writeHead(400);
          return res.end('Invalid JSON');
        }
      });
      return;
    }

    if (pathname === '/api/qr-toggle-status' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', async () => {
        try {
          const { slug, isActive } = JSON.parse(body);
          const cleanSlug = String(slug || '').toLowerCase().trim();
          if (cleanSlug) {
            if (isActive) {
              serverMemoryCache.delete(cleanSlug);
              if (isRedisConnected && redisClient) {
                await redisClient.del(`paused:${cleanSlug}`).catch(() => {});
              }
            } else {
              serverMemoryCache.set(cleanSlug, '__PAUSED__');
              if (isRedisConnected && redisClient) {
                await redisClient.del(`qr:${cleanSlug}`).catch(() => {});
                await redisClient.del(`opener:${cleanSlug}`).catch(() => {});
                await redisClient.set(`paused:${cleanSlug}`, '1', 'EX', 86400).catch(() => {});
              }
            }
            if (supabaseServer) {
              await supabaseServer
                .from('dynamic_qr_codes')
                .update({ is_active: Boolean(isActive), updated_at: new Date().toISOString() })
                .eq('slug', cleanSlug);
            }
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ success: true, slug: cleanSlug, is_active: Boolean(isActive) }));
        } catch (e) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }

    if (pathname === '/api/cache-get' && req.method === 'GET') {
      const slug = parsedUrl.searchParams.get('slug')?.toLowerCase();
      const start = performance.now();
      let target = serverMemoryCache.get(slug);
      let source = 'memory-cache';

      if (target === '__PAUSED__') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ isPaused: true, targetUrl: null, latencyMs: 0.05, source: 'memory-paused' }));
      }

      if (!target && isRedisConnected && redisClient) {
        try {
          const isPaused = await redisClient.get(`paused:${slug}`);
          if (isPaused) {
            serverMemoryCache.set(slug, '__PAUSED__');
            res.writeHead(200, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ isPaused: true, targetUrl: null, latencyMs: 0.1, source: 'redis-paused' }));
          }
          target = await redisClient.get(`qr:${slug}`);
          if (target) {
            source = 'redis-open-source';
            serverMemoryCache.set(slug, target);
          }
        } catch {}
      }

      const latencyMs = Number((performance.now() - start).toFixed(3));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          targetUrl: target || null,
          latencyMs,
          source,
          redisConnected: isRedisConnected,
        })
      );
    }

    const match = pathname.match(/^\/r\/(?:(em|email|yt|youtube|qr|url|wa|whatsapp|ph|tel|phone|wi|wifi|vc|vcard|tx|text|app)\/)?([a-zA-Z0-9-_]+)/i);
    if (match) {
      const prefix = match[1] ? match[1].toLowerCase() : null;
      const slug = match[2].toLowerCase();
      const start = performance.now();

      if (prefix === 'em' || prefix === 'email' || prefix === 'ph' || prefix === 'wi' || prefix === 'vc' || prefix === 'tx') {
        next();
        return;
      }

      let target = serverMemoryCache.get(slug);
      if (target === '__DELETED__' || target === '__PAUSED__') {
        next();
        return;
      }

      if (!target && isRedisConnected && redisClient) {
        try {
          const isDel = await redisClient.get(`deleted:${slug}`);
          if (isDel) {
            serverMemoryCache.set(slug, '__DELETED__');
            next();
            return;
          }
          const isOpener = await redisClient.get(`opener:${slug}`);
          if (isOpener) {
            target = `__APPOPENER__:${isOpener}`;
            serverMemoryCache.set(slug, target);
          } else {
            const qrTarget = await redisClient.get(`qr:${slug}`);
            if (qrTarget) {
              target = qrTarget;
              serverMemoryCache.set(slug, target);
            }
          }
        } catch {}
      }

      if (!target && supabaseServer) {
        try {
          const { data } = await supabaseServer
            .from('dynamic_qr_codes')
            .select('id, target_url, scan_count, is_active, title, content_type, meta_data')
            .eq('slug', slug)
            .maybeSingle();

          if (data) {
            if (data.is_active === false) {
              serverMemoryCache.set(slug, '__PAUSED__');
              next();
              return;
            }
            if (data.title === '[DELETED]') {
              serverMemoryCache.set(slug, '__DELETED__');
              next();
              return;
            }
            if (data.target_url) {
              const isVCardItem = data.content_type === 'vcard' || data.target_url.startsWith('BEGIN:VCARD');
              if (!isVCardItem && (data.content_type === 'appopener' || data.meta_data?.isAppOpener)) {
                target = `__APPOPENER__:${data.target_url}`;
                serverMemoryCache.set(slug, target);
              } else {
                target = data.target_url;
                serverMemoryCache.set(slug, target);
              }
            }
          }
        } catch {}
      }

      // Check if this request is from localhost / local development - Block all localhost scan recording
      const reqHost = (req.headers.host || '').toLowerCase();
      const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toLowerCase();
      const isLocalhostScan = reqHost.includes('localhost') || reqHost.includes('127.0.0.1') || clientIp.includes('127.0.0.1') || clientIp.includes('::1') || clientIp.includes('localhost');

      if (target && target.startsWith('__APPOPENER__:')) {
        const actualUrl = target.replace('__APPOPENER__:', '');
        const ua = req.headers['user-agent'] || '';
        const isAndroid = /Android/i.test(ua);
        const isIOS = /iPhone|iPad|iPod/i.test(ua);

        // Block all localhost scan recording: only record real production scans
        if (supabaseServer && !isLocalhostScan) {
          supabaseServer
            .from('qr_scans')
            .insert([{
              slug,
              referer: req.headers.referer || 'Direct / Camera Scan',
              user_agent: ua,
              event_type: 'scan',
              device: (isAndroid || isIOS) ? 'Mobile' : 'Desktop',
              location: 'Direct Scan',
              scanned_at: new Date().toISOString()
            }])
            .then(() => {})
            .catch(() => {});
        }

        if (!isAndroid && !isIOS) {
          res.writeHead(302, {
            Location: actualUrl,
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'X-Engine': 'Zero-UI-Desktop-Hop',
          });
          return res.end();
        }

        const { intent, scheme } = computeAppIntent(actualUrl, prefix === 'yt' ? 'youtube' : null);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'X-Engine': 'Zero-UI-Mobile-Hop',
        });
        return res.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Opening...</title><script>(function(){var isAndroid=${isAndroid},isIOS=${isIOS};var target=${JSON.stringify(actualUrl)},intent=${JSON.stringify(intent)},scheme=${JSON.stringify(scheme)};if(isAndroid&&intent){window.location.replace(intent);setTimeout(function(){window.location.replace(target);},1200);}else if(isIOS&&scheme){window.location.replace(scheme);setTimeout(function(){window.location.replace(target);},1200);}else{window.location.replace(target);}})();</script></head><body style="background:transparent;margin:0;padding:0;"></body></html>`);
      }

      if (target) {
        const now = new Date().toISOString();
        const ref = req.headers.referer || 'Direct / Camera Scan';
        const ua = req.headers['user-agent'] || 'Unknown';
        const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);

        // Block all localhost scan recording: only record real production scans
        if (supabaseServer && !isLocalhostScan) {
          supabaseServer
            .from('qr_scans')
            .insert([{
              slug,
              referer: ref,
              user_agent: ua,
              event_type: 'scan',
              device: isMobile ? 'Mobile' : 'Desktop',
              location: 'Direct Scan',
              scanned_at: now
            }])
            .then(() => {})
            .catch(() => {});
        }

        if (isRedisConnected && redisClient && !isLocalhostScan) {
          redisClient.incr(`scan:${slug}`).catch(() => {});
        }

        const elapsed = (performance.now() - start).toFixed(3);
        let finalLocation = target;
        if (finalLocation.includes('wa.me') && !finalLocation.startsWith('http')) {
          finalLocation = `https://${finalLocation}`;
        }

        const isWebHttp = finalLocation.startsWith('http://') || finalLocation.startsWith('https://');
        if (!isWebHttp) {
          next();
          return;
        }

        res.writeHead(302, {
          Location: finalLocation,
          'X-Redirect-Latency-Ms': elapsed,
          'X-Engine': isRedisConnected ? 'OpenSource-Redis-8' : 'Direct-Edge-Hop',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        });
        return res.end();
      }
    }

    // Serve pre-rendered static editorial & policy pages (/blog, /blog/:slug, /about, /contact, /privacy, /terms)
    const cleanRoute = pathname.replace(/^\/+|\/+$/g, '');
    if (
      cleanRoute === 'blog' ||
      cleanRoute.startsWith('blog/') ||
      cleanRoute === 'about' ||
      cleanRoute === 'contact' ||
      cleanRoute === 'privacy' ||
      cleanRoute === 'terms'
    ) {
      const staticHtmlPath = path.join(__dirname, 'public', cleanRoute, 'index.html');
      if (fs.existsSync(staticHtmlPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(fs.readFileSync(staticHtmlPath, 'utf-8'));
      }
    }

    next();
  });
}

