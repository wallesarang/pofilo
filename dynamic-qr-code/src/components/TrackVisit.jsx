import { useEffect } from 'react';
import { supabase } from '../lib/supabase';

const CONTINENT_MAP = {
  IN: 'Asia', US: 'North America', CA: 'North America', MX: 'North America',
  GB: 'Europe', DE: 'Europe', FR: 'Europe', NL: 'Europe', PL: 'Europe', SE: 'Europe', IT: 'Europe', ES: 'Europe',
  BR: 'South America', AR: 'South America', CO: 'South America',
  AU: 'Oceania', NZ: 'Oceania',
  JP: 'Asia', SG: 'Asia', AE: 'Asia', ID: 'Asia', PH: 'Asia', VN: 'Asia', KR: 'Asia', CN: 'Asia',
  ZA: 'Africa', NG: 'Africa', EG: 'Africa', KE: 'Africa',
};

function getContinent(countryCode) {
  if (!countryCode) return '';
  const code = String(countryCode).trim().toUpperCase();
  if (code === 'DEV' || code === 'LOCALHOST') return 'Localhost';
  return CONTINENT_MAP[code] || 'Other';
}

function detectSource(referrer, ua, utmSource) {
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

  if (referrer && referrer !== 'Direct' && referrer !== 'direct') {
    const refStr = referrer.trim();
    const lowerRef = refStr.toLowerCase();
    if (lowerRef.includes('chatgpt')) return 'ChatGPT';
    if (lowerRef.includes('gemini')) return 'Gemini';
    if (lowerRef.includes('claude')) return 'Claude';
    if (lowerRef.includes('perplexity')) return 'Perplexity';
    if (lowerRef.includes('copilot')) return 'Copilot';
    if (lowerRef.includes('grok')) return 'Grok';
    if (lowerRef.includes('instagram')) return 'Instagram';
    if (lowerRef.includes('google.')) return 'Google';
    if (lowerRef.includes('bing.')) return 'Bing';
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
      if (h.includes('qrwalla') || h === 'localhost' || h.startsWith('127.')) return 'Direct';
      return h.replace(/^www\./, '');
    } catch {}
  }

  if (ua) {
    const u = ua.toLowerCase();
    if (u.includes('instagram')) return 'Instagram';
    if (u.includes('fban') || u.includes('fbav') || u.includes('fbios')) return 'Facebook';
    if (u.includes('whatsapp')) return 'WhatsApp';
    if (u.includes('telegram')) return 'Telegram';
    if (u.includes('tiktok') || u.includes('musical_ly')) return 'TikTok';
    if (u.includes('snapchat')) return 'Snapchat';
    if (u.includes('twitterandroid') || u.includes('twitterios')) return 'Twitter / X';
    if (u.includes('linkedinapp')) return 'LinkedIn';
  }

  return 'Direct';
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

export default function TrackVisit({ activeTab = 'home' }) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Block all localhost / 127.0.0.1 / development visitor telemetry
    const hostname = (window.location.hostname || '').toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '0.0.0.0' ||
      hostname.endsWith('.local') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('172.')
    ) {
      return; // Never record visits on localhost/dev
    }

    const rawPath = window.location.pathname || '/';
    const pageTag = activeTab === 'dashboard' && rawPath === '/'
      ? 'qrwalla.in/dashboard'
      : `qrwalla.in${rawPath.startsWith('/') ? rawPath : '/' + rawPath}`;

    // Deduplicate identical page hits within 4 seconds (prevents React StrictMode double-fire)
    try {
      const lastKey = sessionStorage.getItem('qrwalla_last_visit_key');
      const lastTs = Number(sessionStorage.getItem('qrwalla_last_visit_ts') || '0');
      if (lastKey === pageTag && Date.now() - lastTs < 4000) {
        return;
      }
      sessionStorage.setItem('qrwalla_last_visit_key', pageTag);
      sessionStorage.setItem('qrwalla_last_visit_ts', String(Date.now()));
    } catch {}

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

    const recordVisit = async (modelName = '', gpuName = '') => {
      const params = new URLSearchParams(window.location.search);
      const sourceParam = params.get('utm_source') || params.get('source') || '';
      const referrer = document.referrer || '';
      const rawUA = navigator.userAgent || '';

      let resolvedModel = modelName;
      if (!resolvedModel || resolvedModel.toLowerCase() === 'k') {
        resolvedModel = estimateDeviceFromGPU(gpuName);
      }

      let userAgent = rawUA;
      if (resolvedModel && resolvedModel.toLowerCase() !== 'k' && userAgent.includes('; K')) {
        userAgent = userAgent.replace(/; K\b/, '; ' + resolvedModel);
      }

      const detectedSource = detectSource(referrer, userAgent, sourceParam);

      // 1. Primary: Send to Portfolio Analytics API (captures server-side Vercel headers + logs to portfolio)
      const portfolioApiUrl = import.meta.env.VITE_PORTFOLIO_API_URL || 'https://www.5araang.in/api/analytics/visit';
      try {
        const res = await fetch(portfolioApiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            site: 'qrwalla',
            page: pageTag,
            referrer,
            source: sourceParam,
            deviceModel: resolvedModel,
            gpu: gpuName,
            search: window.location.search || '',
          }),
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) return;
      } catch {
        // Fallback to direct Supabase insert if cross-origin API is unreachable
      }

      // 2. Fallback: Insert directly into shared Supabase `visits` table
      if (!supabase) return;

      let ip = '';
      let city = '';
      let country = '';

      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (isLocal) {
        ip = '127.0.0.1';
        city = 'Localhost';
        country = 'Dev';
      } else {
        try {
          const geoRes = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(2000) });
          if (geoRes.ok) {
            const geo = await geoRes.json();
            if (geo && geo.success !== false) {
              ip = geo.ip || '';
              city = geo.city || '';
              country = geo.country_code || '';
            }
          }
        } catch {}
      }

      const visitData = {
        page: pageTag,
        referrer,
        source: detectedSource,
        useragent: userAgent,
        ip,
        country,
        city,
        continent: getContinent(country),
      };

      try {
        const { error } = await supabase.from('visits').insert([visitData]);
        if (error && (error.message?.includes('continent') || error.message?.includes('source'))) {
          const { continent: _c, source: _s, ...backupData } = visitData;
          await supabase.from('visits').insert([backupData]);
        }
      } catch {}
    };

    const gpu = getGPU();
    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      navigator.userAgentData
        .getHighEntropyValues(['model'])
        .then((uaData) => recordVisit(uaData.model || '', gpu))
        .catch(() => recordVisit('', gpu));
    } else {
      recordVisit('', gpu);
    }
  }, [activeTab]);

  return null;
}

