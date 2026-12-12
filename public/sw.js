const CACHE_NAME = 'sarang-media-cache-v1';
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll([OFFLINE_URL]);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Handle page navigation offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => {
        return caches.open(CACHE_NAME).then((cache) => {
          return cache.match(OFFLINE_URL) || Response.error();
        });
      })
    );
    return;
  }

  // Only intercept GET requests for media/static assets from our origin or Unsplash
  if (request.method !== 'GET') return;

  const isMedia = url.pathname.includes('/photo/') || 
                  url.pathname.includes('/videos/') ||
                  url.pathname.endsWith('.mp4') ||
                  url.pathname.endsWith('.webm') ||
                  url.pathname.endsWith('.png') ||
                  url.pathname.endsWith('.jpg') ||
                  url.pathname.endsWith('.jpeg') ||
                  url.pathname.endsWith('.svg') ||
                  url.pathname.endsWith('.webp') ||
                  url.pathname.endsWith('.avif') ||
                  url.hostname.includes('unsplash.com');

  if (!isMedia) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(request);
      if (cachedResponse) {
        // Handle HTTP Range requests for video scrubbing compatibility
        const rangeHeader = request.headers.get('range');
        if (rangeHeader) {
          return returnRangeResponse(cachedResponse, rangeHeader);
        }
        return cachedResponse;
      }

      const rangeHeader = request.headers.get('range');

      // If the request has a Range header, attempt to fetch full resource to store in cache as 200 OK
      if (rangeHeader) {
        try {
          const cleanRequest = new Request(request.url, { method: 'GET', headers: {} });
          const networkResponse = await fetch(cleanRequest);

          if (networkResponse.status === 200) {
            await cache.put(request.url, networkResponse.clone());
            return returnRangeResponse(networkResponse, rangeHeader);
          }
        } catch (err) {
          // If clean fetch fails, fall through to default fetch
        }
      }

      // Fetch from network, cache on the fly, and return the response
      return fetch(request).then((networkResponse) => {
        // CRITICAL FIX: Cache API (cache.put) DOES NOT support status 206 (Partial Content).
        // Only cache status 200 (OK) or opaque responses (status 0).
        if (networkResponse.status === 200 || (networkResponse.type === 'opaque' && networkResponse.status === 0)) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      }).catch((err) => {
        console.warn('[SW Fetch Error]', err);
        return new Response('Offline media resource not found', { status: 404 });
      });
    })
  );
});

// Slices cached blob to return partial content (206) for Range requests
async function returnRangeResponse(response, rangeHeader) {
  const blob = await response.blob();
  const parts = rangeHeader.replace(/bytes=/, "").split("-");
  const start = parseInt(parts[0], 10);
  const end = parts[1] ? parseInt(parts[1], 10) : blob.size - 1;
  const slicedBlob = blob.slice(start, end + 1);

  return new Response(slicedBlob, {
    status: 206,
    statusText: 'Partial Content',
    headers: new Headers({
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': slicedBlob.size,
      'Content-Type': response.headers.get('content-type') || 'video/mp4'
    })
  });
}
