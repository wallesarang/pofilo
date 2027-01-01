'use client';
/* eslint-disable react-doctor/no-giant-component, react-doctor/prefer-useReducer, react-doctor/no-fetch-in-effect */
import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { FiToggleLeft, FiToggleRight, FiRefreshCw } from 'react-icons/fi';
import { useLiveVisitorStream, mergeLiveVisitIntoStats } from '@/hooks/useLiveVisitorStream';

const SOURCE_COLORS = {
  'Instagram':   { bg: 'bg-pink-500/15',    text: 'text-pink-400',    dot: 'bg-pink-400'    },
  'Google':      { bg: 'bg-blue-500/15',    text: 'text-blue-400',    dot: 'bg-blue-400'    },
  'LinkedIn':    { bg: 'bg-sky-500/15',     text: 'text-sky-400',     dot: 'bg-sky-400'     },
  'Twitter / X': { bg: 'bg-slate-500/15',   text: 'text-slate-300',   dot: 'bg-slate-300'   },
  'Facebook':    { bg: 'bg-indigo-500/15',  text: 'text-indigo-400',  dot: 'bg-indigo-400'  },
  'YouTube':     { bg: 'bg-red-500/15',     text: 'text-red-400',     dot: 'bg-red-400'     },
  'Reddit':      { bg: 'bg-orange-500/15',  text: 'text-orange-400',  dot: 'bg-orange-400'  },
  'WhatsApp':    { bg: 'bg-green-500/15',   text: 'text-green-400',   dot: 'bg-green-400'   },
  'Bing':        { bg: 'bg-teal-500/15',    text: 'text-teal-400',    dot: 'bg-teal-400'    },
  'DuckDuckGo':  { bg: 'bg-yellow-500/15',  text: 'text-yellow-400',  dot: 'bg-yellow-400'  },
  'TikTok':      { bg: 'bg-white/8',        text: 'text-white/70',    dot: 'bg-white/60'    },
  'Snapchat':    { bg: 'bg-yellow-400/15',  text: 'text-yellow-300',  dot: 'bg-yellow-300'  },
  'Telegram':    { bg: 'bg-sky-500/15',     text: 'text-sky-400',     dot: 'bg-sky-400'     },
  'LINE':        { bg: 'bg-green-500/15',   text: 'text-green-400',   dot: 'bg-green-400'   },
  'Pinterest':   { bg: 'bg-red-500/15',     text: 'text-red-400',     dot: 'bg-red-400'     },
  'Direct':      { bg: 'bg-white/8',        text: 'text-white/50',    dot: 'bg-white/40'    },
  // AI tools
  'ChatGPT':     { bg: 'bg-emerald-500/15', text: 'text-emerald-400', dot: 'bg-emerald-400' },
  'Gemini':      { bg: 'bg-violet-500/15',  text: 'text-violet-400',  dot: 'bg-violet-400'  },
  'Claude':      { bg: 'bg-[#ff6b1a]/15',   text: 'text-[#ff6b1a]',  dot: 'bg-[#ff6b1a]'  },
  'Perplexity':  { bg: 'bg-cyan-500/15',    text: 'text-cyan-400',    dot: 'bg-cyan-400'    },
  'Copilot':     { bg: 'bg-blue-400/15',    text: 'text-blue-300',    dot: 'bg-blue-300'    },
  'Grok':        { bg: 'bg-white/8',        text: 'text-white/60',    dot: 'bg-white/40'    },
  'Meta AI':     { bg: 'bg-sky-600/15',     text: 'text-sky-300',     dot: 'bg-sky-300'     },
  'You.com':     { bg: 'bg-purple-500/15',  text: 'text-purple-400',  dot: 'bg-purple-400'  },
  'DeepSeek':    { bg: 'bg-blue-600/15',    text: 'text-blue-400',    dot: 'bg-blue-400'    },
  'Kimi':        { bg: 'bg-amber-500/15',   text: 'text-amber-400',   dot: 'bg-amber-400'   },
  'Poe':         { bg: 'bg-purple-500/15',  text: 'text-purple-400',  dot: 'bg-purple-400'  },
  'Phind':       { bg: 'bg-teal-500/15',    text: 'text-teal-400',    dot: 'bg-teal-400'    },
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function sourceMeta(s) {
  return SOURCE_COLORS[s] ?? { bg: 'bg-white/8', text: 'text-white/40', dot: 'bg-white/30' };
}

function parseSourceClient(referrer, source, userAgent) {
  // 1. Check explicit source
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
    if (SOURCE_COLORS[source]) return source;
  }

  // 2. Check referrer
  if (referrer && referrer !== 'Direct' && referrer !== 'direct') {
    const lowerRef = referrer.toLowerCase().trim();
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
    if (lowerRef.includes('github')) return 'GitHub';
    if (lowerRef.includes('vercel')) return 'Vercel';
    if (lowerRef.includes('tiktok')) return 'TikTok';
    if (lowerRef.includes('telegram')) return 'Telegram';
    if (lowerRef.includes('pinterest')) return 'Pinterest';
    if (lowerRef.includes('snapchat')) return 'Snapchat';

    try {
      const fullUrl = (referrer.startsWith('http://') || referrer.startsWith('https://')) ? referrer : 'https://' + referrer;
      return new URL(fullUrl).hostname.replace(/^www\./, '');
    } catch { return 'Direct'; }
  }

  // 3. Check userAgent
  if (userAgent) {
    const u = userAgent.toLowerCase();
    if (u.includes('instagram')) return 'Instagram';
    if (u.includes('fban') || u.includes('fbav') || u.includes('fbios') || u.includes('facebook')) return 'Facebook';
    if (u.includes('whatsapp')) return 'WhatsApp';
    if (u.includes('telegram')) return 'Telegram';
    if (u.includes('tiktok') || u.includes('musical_ly')) return 'TikTok';
    if (u.includes('snapchat')) return 'Snapchat';
    if (u.includes('twitter') || u.includes('tweet')) return 'Twitter / X';
    if (u.includes('linkedin')) return 'LinkedIn';
    if (u.includes('pinterest')) return 'Pinterest';
    if (u.includes('line/')) return 'LINE';
  }

  return 'Direct';
}

const MODEL_LOOKUP = {
  '23049pcd8g': 'POCO F5',
  '23049pcd8i': 'POCO F5',
  '2311drk48g': 'POCO X6 Pro',
  '2311drk48i': 'POCO X6 Pro',
  '23122pcd3g': 'POCO X6 5G',
  '23122pcd3i': 'POCO X6 5G',
  '22101320g': 'POCO M5',
  '23076pc4dg': 'POCO M6 Pro 5G',
  '2201116pg': 'POCO X4 Pro 5G',
  '2201116sg': 'POCO M4 Pro',
  'm2012k11ag': 'POCO F3',
  'm2102j20sg': 'POCO X3 Pro',
  'm2102j20si': 'POCO X3 Pro',
  'm2007j20cg': 'POCO X3 NFC',
  'm2007j20ci': 'POCO X3 NFC',
  'm2010j19cg': 'POCO M3',
  '22081212ug': 'POCO F4',
  '22041216g': 'POCO F4 GT',
  '22041219g': 'POCO X4 GT',
  '2312fpca6g': 'POCO M6 Pro',
  '24069pc21g': 'POCO F6',
  '24053py09g': 'POCO F6 Pro',
  '23043pn8dg': 'Xiaomi 13 Ultra',
  '23127pn0cg': 'Xiaomi 14',
  '2210132g': 'Xiaomi 13 Pro',
  '2112123ag': 'Xiaomi 12',
  '24091cfadg': 'Xiaomi 14T Pro',
  '23090ra98g': 'Redmi Note 13 Pro+',
  '2312dra50g': 'Redmi Note 13 Pro',
  '2312dra50i': 'Redmi Note 13 Pro',
};

function getDeviceType(ua) {
  if (!ua) return 'Unknown';
  const u = ua.toLowerCase();
  
  // Apple Devices
  if (u.includes('ipad')) return 'iPad (Apple)';
  if (u.includes('iphone')) return 'iPhone (Apple)';
  if (u.includes('macintosh') || u.includes('mac os')) {
    if (u.includes('mobile')) return 'iPhone (Apple)';
    return 'Mac (Apple)';
  }
  
  // PCs
  if (u.includes('windows')) return 'Windows PC';
  if (u.includes('cros')) return 'Chromebook';
  
  // Android Devices
  if (u.includes('android')) {
    const isMobile = u.includes('mobile');
    const typeSuffix = isMobile ? '' : ' Tab';
    
    // Extract the device model from parentheses
    let model = '';
    const match = ua.match(/\bAndroid\s+[^;]+;\s*([^;\)]+)/i);
    if (match && match[1]) {
      model = match[1].replace(/\s+build\/[^\s\)]+/i, '').trim();
    }
    
    let brand = '';
    const modelLower = model.toLowerCase();
    
    // Check lookup first
    if (MODEL_LOOKUP[modelLower]) {
      return `${MODEL_LOOKUP[modelLower]}${typeSuffix}`;
    }
    
    if (u.includes('samsung') || u.includes('galaxy') || modelLower.startsWith('sm-')) {
      brand = 'Samsung';
    } else if (u.includes('poco') || modelLower.includes('poco') || modelLower.includes('pcd')) {
      brand = 'POCO (Xiaomi)';
    } else if (u.includes('redmi') || modelLower.includes('redmi')) {
      brand = 'Redmi (Xiaomi)';
    } else if (u.includes('xiaomi') || u.includes('miui') || modelLower.startsWith('mi ') || modelLower.includes('miui') || /^\d{4,}/.test(modelLower)) {
      if (modelLower.includes('pcd') || modelLower.includes('pc')) {
        brand = 'POCO (Xiaomi)';
      } else {
        brand = 'Xiaomi';
      }
    } else if (u.includes('realme') || modelLower.startsWith('rmx')) {
      brand = 'Realme';
    } else if (u.includes('oneplus') || modelLower.startsWith('kb') || modelLower.startsWith('in') || modelLower.startsWith('hd') || u.includes('nord')) {
      brand = 'OnePlus';
    } else if (u.includes('oppo') || modelLower.startsWith('cph')) {
      brand = 'Oppo';
    } else if (u.includes('vivo') || modelLower.startsWith('v20') || modelLower.startsWith('v21') || modelLower.startsWith('v22') || modelLower.startsWith('v23') || modelLower.startsWith('v1')) {
      brand = 'Vivo';
    } else if (u.includes('pixel')) {
      brand = 'Google Pixel';
    } else if (u.includes('huawei') || u.includes('honor')) {
      brand = 'Huawei';
    } else if (u.includes('motorola') || u.includes('moto ') || modelLower.startsWith('xt')) {
      brand = 'Motorola';
    } else if (u.includes('asus') || modelLower.startsWith('zs') || modelLower.startsWith('ze')) {
      brand = 'Asus';
    }
    
    if (brand && model) {
      const cleanModel = modelLower.includes(brand.toLowerCase().split(' ')[0]) 
        ? model 
        : `${brand} ${model}`;
      return `${cleanModel}${typeSuffix}`;
    }
    
    if (brand) return `${brand}${typeSuffix}`;
    if (model) return `${model}${typeSuffix}`;
    
    return isMobile ? 'Android Mobile' : 'Android Tab';
  }
  
  if (u.includes('linux')) return 'Linux PC';

  return 'Unknown';
}

function timeAgo(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '';
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 10)  return 'just now';
  if (s < 60)  return `${s}s ago`;
  if (s < 3600)return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const days = Math.floor(s / 86400);
  return `${days}d ago`;
}

function formatVisitTime(dateInput) {
  if (!dateInput) return { isToday: false, primary: '—', relative: '', time: '' };
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return { isToday: false, primary: '—', relative: '', time: '' };

  const istDay = (dt) => dt.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const now = new Date();
  const isToday = istDay(d) === istDay(now);
  const timeStr = d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  if (isToday) {
    return {
      isToday: true,
      time: timeStr,
      primary: `Today, ${timeStr}`,
      relative: timeAgo(d),
    };
  }

  const yesterday = new Date(now.getTime() - 86400000);
  const isYesterday = istDay(d) === istDay(yesterday);
  if (isYesterday) {
    return {
      isToday: false,
      time: timeStr,
      primary: `Yesterday, ${timeStr}`,
      relative: timeAgo(d),
    };
  }

  const dateStr = d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric' });
  return {
    isToday: false,
    time: timeStr,
    primary: `${dateStr}, ${timeStr}`,
    relative: timeAgo(d),
  };
}

const EMPTY_STATS = {
  totalVisits: 0, todayVisits: 0, qrwallaTodayVisits: 0, qrwallaTotalVisits: 0,
  totalClicks: 0, totalReviews: 0,
  totalDownloads: 0, activeUsers: 0, topSearches: [], recentVisits: [],
  clicksByLabel: [], visitsByPage: [], visitsBySource: [], aiVisits: [],
  visitsPerHourToday: [], visitsPerDay: [], visitsPerDay30: [],
  visitsPerMonth6: [], visitsPerMonth12: [],
  visitsByCountry: [], visitsByContinent: [],
};

let regionNamesFormatter;
try {
  regionNamesFormatter = new Intl.DisplayNames(['en'], { type: 'region' });
} catch (e) {
  // fallback if not supported
}

function getCountryName(code) {
  if (!code) return "Unknown";
  let clean = code.trim();
  
  // Convert regional indicators (emojis) to normal letters
  let letters = "";
  for (let i = 0; i < clean.length; i++) {
    const cp = clean.codePointAt(i);
    if (cp >= 127462 && cp <= 127487) {
      letters += String.fromCharCode(cp - 127397);
      // skip surrogate pair
      if (clean.charCodeAt(i) !== clean.codePointAt(i)) i++;
    } else {
      const char = clean.charAt(i);
      if (/[A-Za-z]/.test(char)) {
        letters += char.toUpperCase();
      }
    }
  }
  
  const upper = letters.slice(0, 2);
  if (!upper) {
    if (clean.toLowerCase().includes('dev') || clean.toLowerCase().includes('local')) return "Localhost / Dev";
    return clean;
  }
  
  if (upper === "DV" || (upper === "DE" && clean.toLowerCase().includes('dev'))) return "Localhost / Dev";
  
  try {
    if (regionNamesFormatter) {
      return regionNamesFormatter.of(upper) || clean;
    }
    throw new Error();
  } catch (e) {
    const custom = {
      IN: "India",
      US: "United States",
      BR: "Brazil",
      NL: "Netherlands",
      FR: "France",
      PL: "Poland",
      SE: "Sweden",
      GB: "United Kingdom",
      DE: "Germany",
      CA: "Canada",
      AU: "Australia",
      JP: "Japan",
    };
    return custom[upper] || clean;
  }
}

export default function AdminDashboard() {
  const [stats, setStats]           = useState(null);
  const [statsError, setStatsError] = useState('');
  const [loading, setLoading]       = useState(true);
  const refreshingRef               = useRef(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [comingSoon, setComingSoon] = useState(false);
  const [csToggling, setCsToggling] = useState(false);
  const [showLocationsModal, setShowLocationsModal] = useState(false);
  const [locationsTab, setLocationsTab]             = useState('country'); // 'country' | 'continent'
  const [showSourcesModal, setShowSourcesModal]     = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showClicksModal, setShowClicksModal] = useState(false);
  const [showSearchesModal, setShowSearchesModal] = useState(false);
  const [showPagesModal, setShowPagesModal] = useState(false);
  const [chartPeriod, setChartPeriod] = useState('7d'); // '7d' | '1m' | '6m' | '1y'
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [logsPage, setLogsPage] = useState(1);
  const [fullLogs, setFullLogs] = useState([]);
  const [fullLogsLoading, setFullLogsLoading] = useState(false);
  const [fullLogsTotal, setFullLogsTotal] = useState(0);
  
  const currentYear = new Date().getFullYear();
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear]   = useState('');
  
  const { push } = useRouter();

  // ── Fetch stats ───────────────────────────────────────────────────────────
  const fetchStats = useCallback(async (silent = false) => {
    if (!silent) refreshingRef.current = true;
    const params = new URLSearchParams();
    if (!silent) params.set('fresh', '1');
    if (filterMonth) params.set('month', filterMonth);
    if (filterYear) params.set('year', filterYear);
    const url = '/api/analytics/stats' + (params.toString() ? `?${params.toString()}` : '');
    
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (r.status === 401) { push('/admin/login'); return; }
      const data = await r.json().catch(() => null);
      if (!r.ok || !data || data.error) throw new Error(data?.error || 'Analytics could not be loaded. Please retry.');
      setStats(data);
      setStatsError('');
      setLastUpdated(new Date());
    } catch (error) {
      setStatsError(error.message || 'Analytics could not be loaded. Please retry.');
    } finally {
      setLoading(false);
      refreshingRef.current = false;
    }

  }, [push, filterMonth, filterYear]);

  useEffect(() => {
    fetchStats(false);
  }, [fetchStats]);

  // Real-time WSS updates (replaces 5s polling to eliminate Vercel Fluid CPU usage)
  const handleLiveVisitor = useCallback((visitor) => {
    setStats((prev) => mergeLiveVisitIntoStats(prev, visitor, 'portfolio'));
    setLastUpdated(new Date());
  }, []);
  useLiveVisitorStream(handleLiveVisitor);

  // ── Coming soon ───────────────────────────────────────────────────────────
  useEffect(() => {
    fetch('/api/settings?key=coming_soon')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setComingSoon(d.value === true); })
      .catch(() => {});
  }, []);

  const toggleComingSoon = async () => {
    setCsToggling(true);
    const next = !comingSoon;
    await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'coming_soon', value: next }),
    });
    setComingSoon(next);
    setCsToggling(false);
  };

  // ── Fetch full logs for modal ──────────────────────────────────────────────
  const fetchFullLogs = useCallback(async (page = 1) => {
    setFullLogsLoading(true);
    const params = new URLSearchParams();
    params.set('logPage', page);
    params.set('logLimit', '50');
    if (filterMonth) params.set('month', filterMonth);
    if (filterYear) params.set('year', filterYear);
    const r = await fetch(`/api/analytics/stats?${params.toString()}`).catch(() => null);
    if (r?.ok) {
      const data = await r.json().catch(() => null);
      if (data) {
        setFullLogs(data.recentVisits || []);
        setFullLogsTotal(data.totalLogs || 0);
        setLogsPage(page);
      }
    }
    setFullLogsLoading(false);
  }, [filterMonth, filterYear]);

  const openLogsModal = () => {
    setShowLogsModal(true);
    fetchFullLogs(1);
  };

  if (loading) return <LoadingState />;
  if (!stats) return (
    <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-amber-100">
      <h1 className="font-semibold mb-2">Portfolio analytics unavailable</h1>
      <p className="text-sm">{statsError || 'No analytics response was received.'}</p>
      <button type="button" onClick={() => fetchStats(false)} className="mt-3 underline text-sm">Retry analytics</button>
    </div>
  );

  const s         = stats || EMPTY_STATS;
  const totalV    = s.totalVisits || 1;
  const maxClicks  = s.clicksByLabel?.[0]?.count  || 1;
  const maxCountry = s.visitsByCountry?.[0]?.count || 1;
  const maxAI      = s.aiVisits?.[0]?.count        || 1;

  // Chart data based on selected period
  const chartData = chartPeriod === 'today' ? (s.visitsPerHourToday || [])
    : chartPeriod === '7d' ? (s.visitsPerDay || []) 
    : chartPeriod === '1m' ? (s.visitsPerDay30 || []) 
    : chartPeriod === '6m' ? (s.visitsPerMonth6 || []) 
    : (s.visitsPerMonth12 || []);
  const maxChart = Math.max(...(chartData.map(v => v.count) || [1]), 1);
  const chartLabel = chartPeriod === 'today' ? 'Today (Hourly)'
    : chartPeriod === '7d' ? 'Last 7 Days' 
    : chartPeriod === '1m' ? 'Last 30 Days' 
    : chartPeriod === '6m' ? 'Last 6 Months' 
    : 'Last 12 Months';
  const chartTotal = chartData.reduce((sum, v) => sum + v.count, 0);

  // Format chart bar labels
  const formatChartLabel = (id) => {
    if (!id) return '';
    if (chartPeriod === 'today') {
      const hour = parseInt(id.split(':')[0], 10);
      const ampm = hour >= 12 ? 'pm' : 'am';
      const h12 = hour % 12 || 12;
      return `${h12}${ampm}`;
    }
    if (chartPeriod === '7d' || chartPeriod === '1m') return id.slice(5); // MM-DD
    // For monthly: show short month name
    const [y, m] = id.split('-');
    const monthShort = MONTH_NAMES[parseInt(m, 10) - 1]?.slice(0, 3) || m;
    return chartPeriod === '6m' ? monthShort : `${monthShort} '${y.slice(2)}`;
  };

  // Pagination info for inline logs
  const logStart = 1;
  const logEnd = Math.min(s.recentVisits?.length || 0, 50);
  const totalLogsCount = s.totalLogs || s.recentVisits?.length || 0;

  return (
    <div>
      {statsError && <div role="alert" className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">{statsError} Showing the last successfully loaded counts.</div>}
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-0 mb-4 md:mb-1">
        <div>
          <h1 className="text-white text-2xl font-bold">Dashboard</h1>
          <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3 mt-1">
            <p className="text-white/30 text-sm">Overview of your portfolio performance.</p>
            {lastUpdated && (
              <span className="text-[10px] text-white/20 tracking-widest hidden md:inline">
                · Updated {timeAgo(lastUpdated)}
              </span>
            )}
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterMonth}
            onChange={(e) => { setFilterMonth(e.target.value); if (e.target.value && !filterYear) setFilterYear(String(currentYear)); }}
            className="bg-[#111] border border-white/5 text-white/70 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-white/20"
          >
            <option value="">All Months</option>
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>
                {MONTH_NAMES[i]}
              </option>
            ))}
          </select>

          <select
            value={filterYear}
            onChange={(e) => { setFilterYear(e.target.value); if (!e.target.value) setFilterMonth(''); }}
            className="bg-[#111] border border-white/5 text-white/70 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-white/20"
          >
            <option value="">All Years</option>
            {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => fetchStats(false)}
            title="Refresh full analytics"
            className="flex items-center gap-1.5 bg-[#111] border border-white/10 hover:border-white/25 text-white/70 hover:text-white text-xs rounded-xl px-3 py-1.5 transition-colors cursor-pointer"
          >
            <FiRefreshCw size={12} />
            Refresh
          </button>
        </div>
      </div>

      {/* Coming Soon toggle */}
      <div className="flex items-center justify-between bg-[#111] border border-white/5 rounded-2xl px-4 md:px-6 py-3 md:py-4 mb-6">
        <div>
          <p className="text-white text-sm font-semibold">Coming Soon Mode</p>
          <p className="text-white/30 text-xs mt-0.5">When on, all visitors see the coming soon page.</p>
        </div>
        <button
          onClick={toggleComingSoon}
          disabled={csToggling}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all ${
            comingSoon
              ? 'bg-[#ff6b1a]/15 text-[#ff6b1a] border border-[#ff6b1a]/30'
              : 'bg-white/5 text-white/40 border border-white/10 hover:border-white/20'
          }`}
        >
          {comingSoon ? <FiToggleRight size={16} /> : <FiToggleLeft size={16} />}
          {csToggling ? 'Saving…' : comingSoon ? 'On' : 'Off'}
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3 md:gap-4 mb-8">
        <StatCard label="Total Visits"     value={s.totalVisits}        color="#ff6b1a" />
        <StatCard label="Today's Visits"   value={s.todayVisits}        color="#38bdf8" />
        <StatCard label="QRWALLA Today"    value={s.qrwallaTodayVisits} color="#22C55E" onClick={() => push('/admin/qrwalla')} sublabel={`Total: ${(s.qrwallaTotalVisits ?? 0).toLocaleString()}`} />
        <StatCard label="Link Clicks"      value={s.totalClicks}        color="#a78bfa" />
        <StatCard label="Reviews"          value={s.totalReviews}       color="#34d399" />
        <StatCard label="Downloads"        value={s.totalDownloads}     color="#fbbf24" />
        <StatCard label="Active Now"       value={s.activeUsers}        color="#f43f5e" />
      </div>

      {/* Multi-period visits chart */}
      <div className="bg-[#111] border border-white/5 rounded-2xl p-4 md:p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-white/70 text-sm font-medium">Visits — {chartLabel}</h2>
            <p className="text-white/25 text-xs mt-0.5">{chartTotal.toLocaleString()} total visits</p>
          </div>
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
            {[
              { key: 'today', label: 'Today' },
              { key: '7d', label: '7D' },
              { key: '1m', label: '1M' },
              { key: '6m', label: '6M' },
              { key: '1y', label: '1Y' },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setChartPeriod(key)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  chartPeriod === key
                    ? 'bg-[#ff6b1a] text-black shadow-md'
                    : 'text-white/50 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-end gap-1 md:gap-1.5 h-44 overflow-x-auto overflow-y-hidden pt-3 pb-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
          {chartData.length ? chartData.map((v, i) => {
            const hasVisits = v.count > 0;
            const pct = hasVisits
              ? Math.max(Math.round((v.count / maxChart) * 100), 6)
              : 2;
            return (
              <div
                key={i}
                className="flex-1 min-w-[20px] md:min-w-[24px] h-full flex flex-col justify-end items-center group relative cursor-pointer"
                title={`${v._id}: ${v.count.toLocaleString()} visit${v.count === 1 ? '' : 's'}`}
              >
                {/* Count label on top */}
                <span className="text-[10px] font-mono leading-none mb-1 text-white/40 group-hover:text-white transition-colors">
                  {hasVisits ? v.count : ''}
                </span>

                {/* Bar track container */}
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[22px] rounded-t-sm transition-all duration-200 ${
                      hasVisits
                        ? 'bg-gradient-to-t from-[#ff6b1a] to-[#ff8c4a] group-hover:brightness-125 shadow-sm shadow-[#ff6b1a]/20'
                        : 'bg-white/5 group-hover:bg-white/10'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>

                {/* Date/Time label below */}
                <span className="text-[8px] md:text-[9px] font-medium leading-none whitespace-nowrap mt-1.5 text-white/30 group-hover:text-white/80 transition-colors">
                  {formatChartLabel(v._id)}
                </span>
              </div>
            );
          }) : <p className="text-white/20 text-sm m-auto">No data yet</p>}
        </div>
      </div>

      {/* Traffic sources + AI Traffic + Link clicks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">

        {/* Traffic Sources */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">Traffic Sources</h2>
            {s.visitsBySource?.length > 0 && (
              <button 
                onClick={() => setShowSourcesModal(true)}
                className="text-xs text-[#ff6b1a] hover:text-[#ff6b1a]/80 transition-colors uppercase tracking-widest font-semibold"
              >
                View Full
              </button>
            )}
          </div>
          <p className="text-white/25 text-xs mb-5">Where visitors come from</p>
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {s.visitsBySource?.length ? s.visitsBySource.map((src, i) => {
              const meta = sourceMeta(src.source);
              const pct  = Math.round((src.count / totalV) * 100);
              return (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                      <span className={`text-sm ${meta.text}`}>{src.source}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-white/25 text-xs">{pct}%</span>
                      <span className={`text-xs font-semibold ${meta.text}`}>{src.count}</span>
                    </div>
                  </div>
                  <div className="h-1 bg-white/5 rounded-full">
                    <div className={`h-full rounded-full ${meta.dot} opacity-60`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            }) : <p className="text-white/20 text-sm">No traffic data yet</p>}
          </div>
        </div>

        {/* AI Traffic */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">AI Traffic</h2>
            {s.aiVisits?.length > 0 && (
              <button 
                onClick={() => setShowAiModal(true)}
                className="text-xs text-[#ff6b1a] hover:text-[#ff6b1a]/80 transition-colors uppercase tracking-widest font-semibold"
              >
                View Full
              </button>
            )}
          </div>
          <p className="text-white/25 text-xs mb-5">Visitors referred by AI tools</p>
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {s.aiVisits?.length ? s.aiVisits.map((v, i) => {
              const meta = sourceMeta(v.source);
              const pct  = Math.round((v.count / maxAI) * 100);
              return (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                      <span className={`text-sm ${meta.text}`}>{v.source}</span>
                    </div>
                    <span className={`text-xs font-semibold ${meta.text}`}>{v.count}</span>
                  </div>
                  <div className="h-1 bg-white/5 rounded-full">
                    <div className={`h-full rounded-full ${meta.dot} opacity-60`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            }) : (
              <p className="text-white/20 text-sm">No AI referrals yet</p>
            )}
          </div>
        </div>

        {/* Link Clicks */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">Link Clicks</h2>
            {s.clicksByLabel?.length > 0 && (
              <button 
                onClick={() => setShowClicksModal(true)}
                className="text-xs text-[#a78bfa] hover:text-[#a78bfa]/80 transition-colors uppercase tracking-widest font-semibold"
              >
                View Full
              </button>
            )}
          </div>
          <p className="text-white/25 text-xs mb-5">CTAs and shared links, sorted by clicks</p>
          <div className="space-y-3">
            {s.clicksByLabel?.length ? s.clicksByLabel.slice(0, 8).map((c, i) => {
              const pct = Math.round((c.count / maxClicks) * 100);
              return (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-white/60 text-sm truncate">{c._id}</span>
                    <span className="text-[#a78bfa] text-xs font-semibold ml-2 shrink-0">{c.count}</span>
                  </div>
                  <div className="h-1 bg-white/5 rounded-full">
                    <div className="h-full bg-[#a78bfa]/50 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  {c.url && <p className="text-white/15 text-[10px] mt-0.5 truncate">{c.url}</p>}
                </div>
              );
            }) : <p className="text-white/20 text-sm">No clicks yet</p>}
          </div>
        </div>
      </div>

      {/* Searches + Pages + Countries */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">

        {/* Top Searches */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white/70 text-sm font-medium">Top Searches</h2>
            {s.topSearches?.length > 0 && (
              <button 
                onClick={() => setShowSearchesModal(true)}
                className="text-xs text-[#ff6b1a] hover:text-[#ff6b1a]/80 transition-colors uppercase tracking-widest font-semibold"
              >
                View Full
              </button>
            )}
          </div>
          <div className="space-y-3">
            {s.topSearches?.length ? s.topSearches.slice(0, 8).map((q, i) => (
              <div key={i} className="flex items-center justify-between">
                <span className="text-white/60 text-sm truncate">{q.query}</span>
                <span className="text-[#ff6b1a] text-sm font-medium ml-2 shrink-0">{q.count}</span>
              </div>
            )) : <p className="text-white/20 text-sm">No searches yet</p>}
          </div>
        </div>

        {/* Pages */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white/70 text-sm font-medium">Visits by Page</h2>
            {s.visitsByPage?.length > 0 && (
              <button 
                onClick={() => setShowPagesModal(true)}
                className="text-xs text-[#ff6b1a] hover:text-[#ff6b1a]/80 transition-colors uppercase tracking-widest font-semibold"
              >
                View Full
              </button>
            )}
          </div>
          <div className="space-y-3">
            {s.visitsByPage?.length ? s.visitsByPage.slice(0, 8).map((v, i) => {
              const pct = Math.round((v.count / totalV) * 100);
              return (
                <div key={i} className="flex items-center gap-3">
                  <a href={v._id || '/'} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-[#ff6b1a] text-white/60 text-xs w-20 shrink-0 truncate transition-colors">
                    {v._id || '/'}
                  </a>
                  <div className="flex-1 h-1.5 bg-white/5 rounded-full">
                    <div className="h-full bg-[#ff6b1a]/60 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-white/30 text-xs w-8 text-right shrink-0">{v.count}</span>
                </div>
              );
            }) : <p className="text-white/20 text-sm">No page data yet</p>}
          </div>
        </div>

        {/* Visitor Locations */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">Visitor Locations</h2>
            {s.visitsByCountry?.length > 0 && (
              <button 
                onClick={() => setShowLocationsModal(true)}
                className="text-xs text-[#38bdf8] hover:text-[#38bdf8]/80 transition-colors uppercase tracking-widest font-semibold"
              >
                View Full
              </button>
            )}
          </div>
          <p className="text-white/25 text-xs mb-5">Top countries</p>
          <div className="space-y-3">
            {s.visitsByCountry?.length ? s.visitsByCountry.slice(0, 8).map((c, i) => {
              const pct = Math.round((c.count / maxCountry) * 100);
              return (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-white/60 text-sm truncate">{getCountryName(c.country)}</span>
                    <span className="text-[#38bdf8] text-xs font-semibold ml-2 shrink-0">{c.count}</span>
                  </div>
                  <div className="h-1 bg-white/5 rounded-full">
                    <div className="h-full bg-[#38bdf8]/50 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            }) : <p className="text-white/20 text-sm">Location data will appear as visitors arrive</p>}
          </div>
        </div>
      </div>

      {/* Recent visits */}
      <div className="bg-[#111] border border-white/5 rounded-2xl p-4 md:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-white/70 text-sm font-medium">Recent Visits</h2>
            <p className="text-white/25 text-xs mt-0.5">
              Showing {logStart}–{logEnd} of {totalLogsCount.toLocaleString()} logs
            </p>
          </div>
          {totalLogsCount > 0 && (
            <button
              onClick={openLogsModal}
              className="text-xs text-[#ff6b1a] hover:text-[#ff6b1a]/80 transition-colors uppercase tracking-widest font-semibold"
            >
              View Full Logs
            </button>
          )}
        </div>

        {!s.recentVisits?.length && (
          <p className="text-white/20 text-sm py-4">No visits recorded yet.</p>
        )}

        {/* Mobile cards */}
        <div className="md:hidden space-y-2">
          {s.recentVisits?.map((v, i) => {
            const src  = parseSourceClient(v.referrer, v.source, v.useragent || v.userAgent || v.user_agent);
            const meta = sourceMeta(src);
            const device = getDeviceType(v.useragent || v.userAgent || v.user_agent);
            const loc = v.city
              ? `${v.city}, ${v.country}`
              : v.country || null;
            const vt = formatVisitTime(v.createdAt);
            return (
              <div key={i} className="border border-white/5 rounded-xl p-3 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}>
                    <span className={`w-1 h-1 rounded-full ${meta.dot}`} />
                    {src}
                  </span>
                  {vt.isToday ? (
                    <div className="flex items-center gap-1.5" suppressHydrationWarning>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] animate-pulse" />
                      <span className="text-[#ff6b1a] text-[11px] font-semibold">{vt.time}</span>
                      <span className="text-[9px] bg-[#ff6b1a]/20 text-[#ff6b1a] font-bold px-1 rounded">Today</span>
                      <span className="text-white/25 text-[10px]">· {vt.relative}</span>
                    </div>
                  ) : (
                    <span className="text-white/25 text-[10px]" suppressHydrationWarning>{vt.primary} · {vt.relative}</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <a href={v.page || '/'} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-[#ff6b1a] text-white/60 text-xs font-medium transition-colors">
                    {v.page || '/'}
                  </a>
                  {loc && <span className="text-white/30 text-xs">· {getCountryName(v.country)}</span>}
                  <span className="text-white/25 text-xs">· {device}</span>
                </div>
                {v.ip && (
                  <p className="text-white/15 text-[10px] mt-1 font-mono">{v.ip}</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-white/25 text-xs border-b border-white/5">
                <th className="text-left pb-3 font-normal">Time</th>
                <th className="text-left pb-3 font-normal">Page</th>
                <th className="text-left pb-3 font-normal">Location</th>
                <th className="text-left pb-3 font-normal">Device & Platform</th>
                <th className="text-left pb-3 font-normal">Source</th>
                <th className="text-left pb-3 font-normal">IP</th>
                <th className="text-left pb-3 font-normal">Referrer URL</th>
              </tr>
            </thead>
            <tbody>
              {s.recentVisits?.map((v, i) => {
                const src  = parseSourceClient(v.referrer, v.source, v.useragent || v.userAgent || v.user_agent);
                const meta = sourceMeta(src);
                const safeDec = (str) => {
                  if (!str) return '';
                  try { return decodeURIComponent(str.replace(/\+/g, ' ')).trim(); } catch { return str.trim(); }
                };
                const cleanCity = safeDec(v.city);
                const cleanCountry = safeDec(v.country);
                const loc  = (cleanCity || cleanCountry) ? `${cleanCity ? cleanCity + ', ' : ''}${getCountryName(cleanCountry)}` : '—';
                const device = getDeviceType(v.useragent || v.userAgent || v.user_agent);
                const vt = formatVisitTime(v.createdAt);
                return (
                  <tr key={i} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02] transition-colors">
                    <td className="py-2.5 text-xs whitespace-nowrap pr-4" suppressHydrationWarning>
                      {vt.isToday ? (
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] animate-pulse" />
                            <span className="text-[#ff6b1a] font-semibold">{vt.time}</span>
                            <span className="text-[9px] bg-[#ff6b1a]/20 text-[#ff6b1a] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">Today</span>
                          </div>
                          <span className="text-white/30 text-[10px] block mt-0.5">{vt.relative}</span>
                        </div>
                      ) : (
                        <div>
                          <span className="text-white/70">{vt.primary}</span>
                          <span className="text-white/25 text-[10px] block mt-0.5">{vt.relative}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 text-white/60 pr-4 text-xs font-mono">
                      <a href={v.page || '/'} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-[#ff6b1a] transition-colors">
                        {v.page || '/'}
                      </a>
                    </td>
                    <td className="py-2.5 text-white/70 pr-4 text-xs font-medium whitespace-nowrap">{loc}</td>
                    <td className="py-2.5 text-white/70 pr-4 text-xs whitespace-nowrap">
                      <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded-lg text-white/80 text-[11px] font-medium">
                        {device}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {src}
                      </span>
                    </td>
                    <td className="py-2.5 text-white/20 text-xs font-mono pr-4 whitespace-nowrap">
                      {v.ip || '—'}
                    </td>
                    <td className="py-2.5 text-white/25 text-xs truncate max-w-[200px]">
                      {v.referrer || 'Direct / App Visit'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Locations Modal */}
      {showLocationsModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowLocationsModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Visitor Locations</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Full country breakdown</p>
              </div>
              <button 
                onClick={() => setShowLocationsModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 mb-6 bg-white/5 p-1 rounded-xl">
              <button
                onClick={() => setLocationsTab('country')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  locationsTab === 'country'
                    ? 'bg-[#38bdf8] text-black shadow-md'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                Countries
              </button>
              <button
                onClick={() => setLocationsTab('continent')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  locationsTab === 'continent'
                    ? 'bg-[#38bdf8] text-black shadow-md'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                Continents
              </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {locationsTab === 'country' ? (
                s.visitsByCountry?.map((c, i) => {
                  const pct = Math.round((c.count / maxCountry) * 100);
                  return (
                    <div key={i} className="group">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-white font-bold text-sm">
                            {getCountryName(c.country)}
                          </span>
                          <span className="text-[10px] text-white/30 bg-white/5 px-2 py-0.5 rounded uppercase tracking-wider font-semibold">
                            {c.country}
                          </span>
                        </div>
                        <span className="text-[#38bdf8] text-sm font-black tracking-wide">{c.count}</span>
                      </div>
                      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#38bdf8]/40 to-[#38bdf8]/80 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              ) : (
                s.visitsByContinent?.map((c, i) => {
                  const maxContVal = s.visitsByContinent[0]?.count || 1;
                  const pct = Math.round((c.count / maxContVal) * 100);
                  return (
                    <div key={i} className="group">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-white font-bold text-sm">
                          {c.continent}
                        </span>
                        <span className="text-[#38bdf8] text-sm font-black tracking-wide">{c.count}</span>
                      </div>
                      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#38bdf8]/40 to-[#38bdf8]/80 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sources Modal */}
      {showSourcesModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowSourcesModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] animate-fade-in">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Traffic Sources</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Full referrer breakdown</p>
              </div>
              <button 
                onClick={() => setShowSourcesModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.visitsBySource?.map((src, i) => {
                const meta = sourceMeta(src.source);
                const pct  = Math.round((src.count / totalV) * 100);
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                        <span className="text-white font-bold text-sm">{src.source}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-white/40 text-xs">{pct}%</span>
                        <span className={`text-[#ff6b1a] text-sm font-black tracking-wide`}>{src.count}</span>
                      </div>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${meta.dot} opacity-80`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* AI Traffic Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowAiModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] animate-fade-in">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">AI Traffic</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Visitors referred by AI</p>
              </div>
              <button 
                onClick={() => setShowAiModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.aiVisits?.map((v, i) => {
                const meta = sourceMeta(v.source);
                const pct  = Math.round((v.count / maxAI) * 100);
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                        <span className="text-white font-bold text-sm">{v.source}</span>
                      </div>
                      <span className={`text-[#ff6b1a] text-sm font-black tracking-wide`}>{v.count}</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${meta.dot} opacity-80`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Link Clicks Modal */}
      {showClicksModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowClicksModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] animate-fade-in">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Link Clicks</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Full interaction breakdown</p>
              </div>
              <button 
                onClick={() => setShowClicksModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.clicksByLabel?.map((c, i) => {
                const pct = Math.round((c.count / maxClicks) * 100);
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-white font-bold text-sm truncate max-w-[250px]">{c._id}</span>
                      <span className="text-[#a78bfa] text-sm font-black tracking-wide">{c.count} clicks</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden mb-1.5">
                      <div className="h-full bg-gradient-to-r from-[#a78bfa]/40 to-[#a78bfa]/80 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    {c.url && (
                      <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-white/30 hover:text-white/50 text-[10px] break-all block transition-colors">
                        {c.url}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Top Searches Modal */}
      {showSearchesModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowSearchesModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] animate-fade-in">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Top Searches</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Queries visitors searched</p>
              </div>
              <button 
                onClick={() => setShowSearchesModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.topSearches?.map((q, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                  <span className="text-white font-medium text-sm">{q.query}</span>
                  <span className="text-[#ff6b1a] text-sm font-black tracking-wide">{q.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Visits by Page Modal */}
      {showPagesModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowPagesModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] animate-fade-in">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Visits by Page</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Full pages visited breakdown</p>
              </div>
              <button 
                onClick={() => setShowPagesModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.visitsByPage?.map((v, i) => {
                const pct = Math.round((v.count / totalV) * 100);
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-white font-bold text-sm truncate max-w-[250px]">{v._id || '/'}</span>
                      <span className="text-[#ff6b1a] text-sm font-black tracking-wide">{v.count} visits</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-[#ff6b1a]/60 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full Logs Modal */}
      {showLogsModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowLogsModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-4xl p-6 md:p-8 shadow-2xl flex flex-col max-h-[90vh] animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Full Visit Logs</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">
                  Page {logsPage} · {fullLogsTotal.toLocaleString()} total logs
                </p>
              </div>
              <button 
                onClick={() => setShowLogsModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            {/* Log list */}
            <div className="flex-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {fullLogsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-white/20 text-sm">Loading logs…</div>
                </div>
              ) : fullLogs.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-white/25 text-xs border-b border-white/5">
                        <th className="text-left pb-3 font-normal">#</th>
                        <th className="text-left pb-3 font-normal">Time</th>
                        <th className="text-left pb-3 font-normal">Page</th>
                        <th className="text-left pb-3 font-normal">Location</th>
                        <th className="text-left pb-3 font-normal">Source</th>
                        <th className="text-left pb-3 font-normal">IP</th>
                        <th className="text-left pb-3 font-normal">Referrer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fullLogs.map((v, i) => {
                        const src = parseSourceClient(v.referrer, v.source, v.useragent || v.userAgent || v.user_agent);
                        const meta = sourceMeta(src);
                        const safeDecModal = (str) => {
                          if (!str) return '';
                          try { return decodeURIComponent(str.replace(/\+/g, ' ')).trim(); } catch { return str.trim(); }
                        };
                        const modalCity = safeDecModal(v.city);
                        const modalCountry = safeDecModal(v.country);
                        const loc = (modalCity || modalCountry) ? `${modalCity ? modalCity + ', ' : ''}${getCountryName(modalCountry)}` : '—';
                        const vt = formatVisitTime(v.createdAt);
                        return (
                          <tr key={i} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02] transition-colors">
                            <td className="py-2 text-white/15 text-[10px] pr-2">{(logsPage - 1) * 50 + i + 1}</td>
                            <td className="py-2 text-xs whitespace-nowrap pr-3" suppressHydrationWarning>
                              {vt.isToday ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] animate-pulse" />
                                  <span className="text-[#ff6b1a] font-semibold">{vt.time}</span>
                                  <span className="text-[9px] bg-[#ff6b1a]/20 text-[#ff6b1a] font-bold px-1 rounded">Today</span>
                                </div>
                              ) : (
                                <span className="text-white/60">{vt.primary}</span>
                              )}
                            </td>
                            <td className="py-2 text-white/60 text-xs font-mono pr-3">
                              <a href={v.page || '/'} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-[#ff6b1a] transition-colors">
                                {v.page || '/'}
                              </a>
                            </td>
                            <td className="py-2 text-white/50 text-xs whitespace-nowrap pr-3">{loc}</td>
                            <td className="py-2 pr-3">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}>
                                <span className={`w-1 h-1 rounded-full ${meta.dot}`} />
                                {src}
                              </span>
                            </td>
                            <td className="py-2 text-white/20 text-xs font-mono pr-3 whitespace-nowrap">
                              {v.ip || '—'}
                            </td>
                            <td className="py-2 text-white/25 text-xs truncate max-w-[180px]">
                              {v.referrer || 'Direct'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-white/20 text-sm py-8 text-center">No logs found.</p>
              )}
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/5">
              <p className="text-white/25 text-xs">
                Showing {((logsPage - 1) * 50) + 1}–{Math.min(logsPage * 50, fullLogsTotal)} of {fullLogsTotal.toLocaleString()}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchFullLogs(logsPage - 1)}
                  disabled={logsPage <= 1 || fullLogsLoading}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    logsPage <= 1
                      ? 'text-white/15 cursor-not-allowed'
                      : 'text-white/60 hover:text-white bg-white/5 hover:bg-white/10'
                  }`}
                >
                  ← Prev
                </button>
                <span className="text-white/30 text-xs">Page {logsPage} of {Math.ceil(fullLogsTotal / 50)}</span>
                <button
                  onClick={() => fetchFullLogs(logsPage + 1)}
                  disabled={logsPage * 50 >= fullLogsTotal || fullLogsLoading}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    logsPage * 50 >= fullLogsTotal
                      ? 'text-white/15 cursor-not-allowed'
                      : 'text-white/60 hover:text-white bg-white/5 hover:bg-white/10'
                  }`}
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function StatCard({ label, value, color, onClick, sublabel }) {
  return (
    <div
      onClick={onClick}
      className={`bg-[#111] border border-white/5 rounded-2xl p-3 md:p-5 ${onClick ? 'cursor-pointer hover:border-[#22C55E]/40 transition-colors' : ''}`}
    >
      <p className="text-white/35 text-[10px] md:text-xs mb-2 md:mb-3 leading-tight">{label}</p>
      <p className="text-xl md:text-3xl font-bold" style={{ color }}>{(value ?? 0).toLocaleString()}</p>
      {sublabel && <p className="text-white/25 text-[10px] mt-1 font-mono">{sublabel}</p>}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="text-white/20 text-sm">Loading…</div>
    </div>
  );
}
