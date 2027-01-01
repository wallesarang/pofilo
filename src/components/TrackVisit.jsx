'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

let ipCheckPromise = null;
let isBlockedCache = null;
let isClarityInitialized = false;

async function checkIpBlocked() {
  try {
    if (typeof window !== 'undefined') {
      const cached = sessionStorage.getItem('sarang_ip_blocked');
      if (cached === 'true' || cached === 'false') {
        return cached === 'true';
      }
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const res = await fetch('/api/ip', { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) return false;
    const data = await res.json();
    const blocked = !!data.isBlocked;
    try {
      sessionStorage.setItem('sarang_ip_blocked', blocked ? 'true' : 'false');
    } catch {}
    return blocked;
  } catch (err) {
    console.warn('IP block check failed or timed out. Defaulting to not blocked.', err);
    return false;
  }
}

function getIpBlockStatus() {
  if (!ipCheckPromise) {
    ipCheckPromise = checkIpBlocked();
  }
  return ipCheckPromise;
}

export default function TrackVisit() {
  const pathname = usePathname();

  useEffect(() => {
    const hostname = window.location.hostname.toLowerCase();
    if (hostname.startsWith('admin.') || pathname?.startsWith('/admin')) return;

    if (typeof window !== 'undefined') {
      // Global error handler for cross-origin iframe security errors (GSAP / Clarity / AdSense)
      if (!window.__securityErrorHandled) {
        window.__securityErrorHandled = true;
        window.addEventListener('error', (e) => {
          if (
            e.error?.name === 'SecurityError' ||
            e.message?.includes('constructor') ||
            e.message?.includes('cross-origin')
          ) {
            e.preventDefault();
            return true;
          }
        });
      }

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js', { scope: '/' })
          .then((reg) => console.log('Service Worker registered successfully with scope:', reg.scope))
          .catch((err) => console.warn('Service Worker registration failed:', err));
      }
    }

    let active = true;
    let intervalId = null;

    getIpBlockStatus().then((isBlocked) => {
      isBlockedCache = isBlocked;
      if (!active) return;
      if (isBlocked) {
        console.log('Tracking is disabled for this IP address.');
        return;
      }

      if (typeof window !== 'undefined' && !window.sessionTrackingId) {
        window.sessionTrackingId = crypto.randomUUID();
      }
      const sessionId = typeof window !== 'undefined' ? window.sessionTrackingId : '';

      // Microsoft Clarity Tracking
      const clarityId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
      if (clarityId) {
        import('@microsoft/clarity').then((Clarity) => {
          if (!active) return;
          try {
            if (!isClarityInitialized) {
              Clarity.default.init(clarityId);
              isClarityInitialized = true;
            }
            if (sessionId && typeof window !== 'undefined' && typeof window.clarity === 'function') {
              Clarity.default.identify(sessionId);
              Clarity.default.setTag("page", pathname || "home");
            }
          } catch (err) {
            console.warn('[Clarity init/tag error ignored]', err);
          }
        }).catch(() => {});
      }

      // Firebase Analytics Connection
      if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
        import('@/lib/firebase').catch(() => {});
      }

      const source = new URLSearchParams(window.location.search).get('source') || '';

      const sendVisit = (modelName = '', gpuName = '') => {
        fetch('/api/analytics/visit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            page: pathname,
            referrer: document.referrer || '',
            source,
            deviceModel: modelName,
            gpu: gpuName,
            search: window.location.search || ''
          }),
        }).then(response => {
          if (!response.ok) console.warn('[Analytics] Visit could not be recorded:', response.status);
        }).catch(() => {});
      };

      const getGPU = () => {
        try {
          const canvas = document.createElement('canvas');
          const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
          if (!gl) return '';
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
        } catch {
          return '';
        }
      };

      const gpu = getGPU();

      if (typeof navigator !== 'undefined' && navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
        navigator.userAgentData.getHighEntropyValues(['model'])
          .then((uaData) => {
            sendVisit(uaData.model || '', gpu);
          })
          .catch(() => {
            sendVisit('', gpu);
          });
      } else {
        sendVisit('', gpu);
      }

      // Track search query from URL params (utm_term, q, search, etc.)
      const params = new URLSearchParams(window.location.search);
      const query =
        params.get('utm_term') || params.get('q') || params.get('query') || params.get('search');
      if (query && query.trim().length >= 2) {
        fetch('/api/analytics/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: query.trim() }),
        }).catch(() => {});
      }

      // Live Users Ping Logic (60s interval, paused when tab is hidden to save Vercel Fluid CPU)
      if (typeof window !== 'undefined') {
        const ping = () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
          fetch('/api/analytics/ping', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: window.sessionTrackingId, page: pathname }),
            keepalive: true
          }).catch(() => {});
        };

        ping(); // Initial ping
        intervalId = setInterval(ping, 150000); // Ping every 2.5 minutes (saves Vercel CPU)
      }
    });

    const cleanup = () => {
      if (isBlockedCache === true) return;
      if (typeof window !== 'undefined' && window.sessionTrackingId) {
        fetch('/api/analytics/ping-leave', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: window.sessionTrackingId }),
          keepalive: true
        }).catch(() => {});
      }
    };

    window.addEventListener('beforeunload', cleanup);
    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener('beforeunload', cleanup);
    };
  }, [pathname]);

  return null;
}
