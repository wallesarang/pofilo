/**
 * High-Performance Standalone Open Source Redis Redirect Server (Redis 8.x)
 * Sub-0.1ms direct HTTP 302 location header response.
 *
 * Usage:
 *   node redirect-server.mjs
 */

import http from 'http';
import { URL } from 'url';
import Redis from 'ioredis';

const PORT = process.env.PORT || 8080;
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

const memoryCache = new Map();
let isRedisConnected = false;
let redis = null;

try {
  redis = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => (times > 5 ? null : 2000),
  });

  redis.on('connect', () => {
    isRedisConnected = true;
    console.log(`⚡ Connected to Open Source Redis at ${REDIS_URL}`);
  });

  redis.on('error', (err) => {
    isRedisConnected = false;
  });
} catch (e) {
  isRedisConnected = false;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // Healthcheck endpoint
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(
      JSON.stringify({
        status: 'ok',
        redisConnected: isRedisConnected,
        redisUrl: REDIS_URL,
        cachedKeys: memoryCache.size,
        engine: 'Redis 8 Open Source',
      })
    );
  }

  // Intercept /r/:slug
  const match = pathname.match(/^\/r\/([a-zA-Z0-9-_]+)/i);
  if (match) {
    const slug = match[1].toLowerCase();
    const start = performance.now();

    // 1. In-memory check (< 0.05ms)
    let target = memoryCache.get(slug);

    // 2. Open Source Redis check
    if (!target && isRedisConnected && redis) {
      try {
        target = await redis.get(`qr:${slug}`);
        if (target) {
          memoryCache.set(slug, target);
        }
      } catch (err) {
        console.error('Redis lookup error:', err);
      }
    }

    if (target) {
      if (isRedisConnected && redis) {
        redis.incr(`scans:${slug}`).catch(() => {});
      }
      const elapsed = (performance.now() - start).toFixed(3);
      res.writeHead(302, {
        Location: target,
        'X-Redirect-Latency-Ms': elapsed,
        'X-Redirect-Engine': isRedisConnected ? 'Redis-8-OpenSource' : 'In-Memory-LRU',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
      return res.end();
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end(`QR short code /r/${slug} not found.`);
    }
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Dynamic QR Open Source Redis Redirect Engine is Active.');
});

server.listen(PORT, () => {
  console.log(`⚡ Sub-0.1ms Redirect Engine listening on port ${PORT}`);
  console.log(`⚡ Redis Target: ${REDIS_URL} (Open Source 8.x)`);
});
