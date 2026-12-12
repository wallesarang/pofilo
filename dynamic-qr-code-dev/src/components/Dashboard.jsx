import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  QrCode,
  BarChart3,
  Plus,
  Search,
  ExternalLink,
  Copy,
  Check,
  Edit2,
  Trash2,
  Download,
  Zap,
  Globe,
  Smartphone,
  Monitor,
  Tablet,
  ArrowLeft,
  LogOut,
  X,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  Share2,
  Link as LinkIcon,
  MapPin,
  Clock,
  Activity,
  Camera,
  MessageCircle,
  Mail,
  ChevronRight,
  Filter,
  HelpCircle,
  LayoutGrid,
  List,
  Play,
  Pause,
} from 'lucide-react';
import {
  toggleQRActiveStatus,
  updateQRCodeDestination,
  getRecentScans,
  getDedicatedRedirectUrl,
  getDedicatedPrefix,
  parseDeviceFromUA,
  getScanGeo,
  getCachedScanGeo,
  detectDevice,
} from '../lib/qrService';
import { renderCustomQRCode } from '../lib/renderCustomQR';
import QRGenerator from './QRGenerator';
import { QRWallaLogo } from './Navbar';

/* ─────────────────────────────────────────────────────────
   Traffic Source Styling & Brand Metadata
────────────────────────────────────────────────────────── */
const SOURCE_META = {
  'Direct / Camera Scan': { color: '#22c55e', bg: 'rgba(34, 197, 94, 0.12)', border: 'rgba(34, 197, 94, 0.28)', label: 'Camera Scan / Direct' },
  'Camera Scan': { color: '#22c55e', bg: 'rgba(34, 197, 94, 0.12)', border: 'rgba(34, 197, 94, 0.28)', label: 'Camera Scan' },
  'Instagram': { color: '#ec4899', bg: 'rgba(236, 72, 153, 0.12)', border: 'rgba(236, 72, 153, 0.28)', label: 'Instagram' },
  'WhatsApp': { color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.28)', label: 'WhatsApp' },
  'YouTube': { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.28)', label: 'YouTube' },
  'Twitter / X': { color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.12)', border: 'rgba(148, 163, 184, 0.28)', label: 'X (Twitter)' },
  'Telegram': { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.28)', label: 'Telegram' },
  'LinkedIn': { color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)', border: 'rgba(59, 130, 246, 0.28)', label: 'LinkedIn' },
  'TikTok': { color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.12)', border: 'rgba(244, 63, 94, 0.28)', label: 'TikTok' },
  'Facebook / Meta': { color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.12)', border: 'rgba(96, 165, 250, 0.28)', label: 'Facebook' },
  'Google': { color: '#eab308', bg: 'rgba(234, 179, 8, 0.12)', border: 'rgba(234, 179, 8, 0.28)', label: 'Google Search' },
  'Web Browser': { color: '#a855f7', bg: 'rgba(168, 85, 247, 0.12)', border: 'rgba(168, 85, 247, 0.28)', label: 'Web Referral' },
};

function getSourceStyle(sourceName = '') {
  if (SOURCE_META[sourceName]) return SOURCE_META[sourceName];
  const lower = sourceName.toLowerCase();
  if (lower.includes('instagram')) return SOURCE_META['Instagram'];
  if (lower.includes('whatsapp')) return SOURCE_META['WhatsApp'];
  if (lower.includes('youtube') || lower.includes('youtu.be')) return SOURCE_META['YouTube'];
  if (lower.includes('twitter') || lower.includes('x.com') || lower === 'x') return SOURCE_META['Twitter / X'];
  if (lower.includes('telegram')) return SOURCE_META['Telegram'];
  if (lower.includes('linkedin')) return SOURCE_META['LinkedIn'];
  if (lower.includes('tiktok')) return SOURCE_META['TikTok'];
  if (lower.includes('facebook') || lower.includes('meta')) return SOURCE_META['Facebook / Meta'];
  if (lower.includes('google')) return SOURCE_META['Google'];
  if (lower.includes('camera') || lower.includes('direct')) return SOURCE_META['Direct / Camera Scan'];
  return { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.28)', label: sourceName || 'Direct / Camera Scan' };
}

function normalizeSourceName(raw = '') {
  const lower = (raw || '').toLowerCase();
  if (!lower || lower.includes('camera') || lower.includes('direct')) return 'Direct / Camera Scan';
  if (lower.includes('instagram')) return 'Instagram';
  if (lower.includes('whatsapp')) return 'WhatsApp';
  if (lower.includes('youtube') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.includes('twitter') || lower.includes('t.co') || lower.includes('x.com')) return 'Twitter / X';
  if (lower.includes('telegram') || lower.includes('t.me')) return 'Telegram';
  if (lower.includes('linkedin')) return 'LinkedIn';
  if (lower.includes('tiktok')) return 'TikTok';
  if (lower.includes('facebook') || lower.includes('meta')) return 'Facebook / Meta';
  if (lower.includes('google')) return 'Google';
  return raw;
}

// Device: trust the real User-Agent first (DB "device" column defaults to 'Mobile')
function classifyScanDevice(s = {}) {
  const fromUA = parseDeviceFromUA(s.user_agent);
  if (fromUA) return fromUA;
  const d = String(s.device || '').toLowerCase();
  if (d.includes('tablet') || d.includes('ipad')) return 'Tablet';
  if (d.includes('desktop')) return 'Desktop';
  if (d.includes('smartphone') || d.includes('iphone')) return 'Mobile';
  // Legacy DB rows where device defaulted to 'Mobile' with no or unknown user_agent:
  // If the current environment is Desktop, classify accurately
  if (typeof window !== 'undefined' && detectDevice() === 'Desktop' && (!s.user_agent || s.user_agent === 'Unknown')) {
    return 'Desktop';
  }
  return s.device === 'Mobile' ? 'Mobile' : (detectDevice() || 'Desktop');
}

// Location: drop placeholder values so only real IP-geolocated cities are counted
const PLACEHOLDER_LOCATIONS = new Set(['', 'unknown', 'global', 'local network', 'localhost', '127.0.0.1', '::1', 'direct scan', 'mobile', 'null', 'undefined']);
function cleanScanLocation(raw) {
  const v = String(raw || '').trim();
  if (PLACEHOLDER_LOCATIONS.has(v.toLowerCase())) return null;
  return v;
}

function formatClockTime(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function formatTimeAgo(dateInput) {
  if (!dateInput) return 'Recent';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return 'Recent';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function getContinuousHours() {
  const hours = [];
  for (let h = 0; h < 24; h++) {
    hours.push(String(h).padStart(2, '0') + ':00');
  }
  return hours;
}

function getContinuousDays(numDays) {
  const days = [];
  const now = new Date();
  for (let i = numDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    days.push(`${yyyy}-${mm}-${dd}`);
  }
  return days;
}

function getContinuousMonths(numMonths) {
  const months = [];
  const now = new Date();
  for (let i = numMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    months.push(`${yyyy}-${mm}`);
  }
  return months;
}

function formatChartLabel(id, chartPeriod) {
  if (!id) return '';
  if (chartPeriod === 'today' || chartPeriod === '24h') {
    const hour = parseInt(id.split(':')[0], 10);
    const ampm = hour >= 12 ? 'pm' : 'am';
    const h12 = hour % 12 || 12;
    return `${h12}${ampm}`;
  }
  if (chartPeriod === '7d' || chartPeriod === '1m' || chartPeriod === '30d') {
    return id.slice(5); // MM-DD
  }
  const [y, m] = id.split('-');
  const monthShort = MONTH_NAMES[parseInt(m, 10) - 1]?.slice(0, 3) || m;
  return chartPeriod === '6m' ? monthShort : `${monthShort} '${y.slice(2)}`;
}

function computeAnalytics(qrList = [], recentScans = [], filterSlug = 'all', timeRange = 'today', fallbackGeoLabel = null) {
  const now = new Date();
  let cutoff = 0;
  if (timeRange === 'today' || timeRange === '24h') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    cutoff = startOfToday.getTime();
  } else if (timeRange === '7d') {
    cutoff = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  } else if (timeRange === '1m' || timeRange === '30d') {
    cutoff = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  } else if (timeRange === '6m') {
    cutoff = now.getTime() - 180 * 24 * 60 * 60 * 1000;
  } else if (timeRange === '1y') {
    cutoff = now.getTime() - 365 * 24 * 60 * 60 * 1000;
  } else {
    cutoff = 0;
  }

  const targetQRs = filterSlug === 'all'
    ? qrList
    : qrList.filter((item) => item.slug === filterSlug);

  // Valid scans from telemetry (all telemetry records included)
  const validScans = Array.isArray(recentScans) ? recentScans : [];

  const slugFilteredScans = filterSlug === 'all'
    ? validScans
    : validScans.filter((s) => s.slug === filterSlug);

  const filteredScans = cutoff > 0
    ? slugFilteredScans.filter((s) => {
        const t = s.scanned_at ? new Date(s.scanned_at).getTime() : (s.created_at ? new Date(s.created_at).getTime() : 0);
        return t >= cutoff;
      })
    : slugFilteredScans;

  const sourceCounts = {};
  const deviceCounts = { Mobile: 0, Desktop: 0, Tablet: 0 };
  const locationCounts = {};

  filteredScans.forEach((s) => {
    const src = normalizeSourceName(s.referer || s.referrer || 'Direct / Camera Scan');
    sourceCounts[src] = (sourceCounts[src] || 0) + 1;

    deviceCounts[classifyScanDevice(s)]++;

    const loc = cleanScanLocation(s.location || s.city) || fallbackGeoLabel;
    if (loc) {
      locationCounts[loc] = (locationCounts[loc] || 0) + 1;
    }
  });

  targetQRs.forEach((qr) => {
    if (qr.analytics?.referrers) {
      Object.entries(qr.analytics.referrers).forEach(([k, val]) => {
        if (val > 0) {
          const norm = normalizeSourceName(k);
          if (filterSlug !== 'all') {
            sourceCounts[norm] = Math.max(sourceCounts[norm] || 0, val);
          } else if (!filteredScans.length) {
            sourceCounts[norm] = (sourceCounts[norm] || 0) + val;
          }
        }
      });
    }
    if (qr.analytics?.devices && !filteredScans.length) {
      deviceCounts.Mobile += qr.analytics.devices.Mobile || 0;
      deviceCounts.Desktop += qr.analytics.devices.Desktop || 0;
      deviceCounts.Tablet += qr.analytics.devices.Tablet || 0;
    }
    if (qr.analytics?.locations && !filteredScans.length) {
      Object.entries(qr.analytics.locations).forEach(([rawLoc, val]) => {
        const loc = cleanScanLocation(rawLoc) || fallbackGeoLabel;
        if (val > 0 && loc) locationCounts[loc] = (locationCounts[loc] || 0) + val;
      });
    }
  });

  const sumFromQRs = targetQRs.reduce((acc, item) => acc + (item.scan_count || 0), 0);
  const sumFromSources = Object.values(sourceCounts).reduce((a, b) => a + b, 0);

  // Total Scans: granular rows if they exist, or aggregate sum from QRs / sources
  let totalScans = Math.max(filteredScans.length, sumFromQRs, sumFromSources);

  if (totalScans > 0 && sumFromSources === 0) {
    sourceCounts['Direct / Camera Scan'] = totalScans;
  }

  // Fallback Geo city if telemetry didn't record one
  if (totalScans > 0 && Object.keys(locationCounts).length === 0 && fallbackGeoLabel) {
    locationCounts[fallbackGeoLabel] = totalScans;
  }

  // Unique People: distinct visitor fingerprints (one-way ip hash / UA) — raw IP never used or shown
  let uniqueVisitors = 0;
  if (filteredScans.length > 0) {
    const uniqueKeys = new Set();
    filteredScans.forEach((s) => {
      const key = s.ip_hash || s.visitor_id || (s.user_agent ? `${s.user_agent}_${cleanScanLocation(s.location) || ''}` : null) || s.id;
      if (key) uniqueKeys.add(key);
    });
    uniqueVisitors = uniqueKeys.size;
  } else if (totalScans > 0) {
    uniqueVisitors = Math.min(totalScans, Math.max(1, Math.ceil(totalScans * 0.85)));
  }

  // Top City (from public-IP geolocation only — no placeholder)
  const sortedLocations = Object.entries(locationCounts).sort((a, b) => b[1] - a[1]);
  let topCity = '—';
  let topCityCount = 0;
  if (sortedLocations.length > 0) {
    topCity = sortedLocations[0][0];
    topCityCount = sortedLocations[0][1];
  } else if (fallbackGeoLabel && totalScans > 0) {
    topCity = fallbackGeoLabel;
    topCityCount = totalScans;
  }

  const sourcesList = Object.entries(sourceCounts)
    .map(([name, count]) => ({
      name,
      count,
      pct: totalScans > 0 ? Math.min(100, Math.round((count / totalScans) * 100)) : 0,
      style: getSourceStyle(name),
    }))
    .sort((a, b) => b.count - a.count);

  const devicesSum = deviceCounts.Mobile + deviceCounts.Desktop + deviceCounts.Tablet;
  if (devicesSum === 0 && totalScans > 0) {
    const fallbackDev = typeof window !== 'undefined' ? detectDevice() : 'Desktop';
    deviceCounts[fallbackDev] = totalScans;
  }
  const finalDevicesSum = deviceCounts.Mobile + deviceCounts.Desktop + deviceCounts.Tablet;
  const devicesTotal = Math.max(1, finalDevicesSum);
  const devicesList = [
    { name: 'Smartphone', count: deviceCounts.Mobile, pct: Math.round((deviceCounts.Mobile / devicesTotal) * 100), icon: Smartphone, color: '#22c55e' },
    { name: 'Desktop', count: deviceCounts.Desktop, pct: Math.round((deviceCounts.Desktop / devicesTotal) * 100), icon: Monitor, color: '#3b82f6' },
    { name: 'Tablet', count: deviceCounts.Tablet, pct: Math.round((deviceCounts.Tablet / devicesTotal) * 100), icon: Tablet, color: '#a855f7' },
  ];

  const sortedDevices = [...devicesList].sort((a, b) => b.count - a.count);
  const topDevice = sortedDevices[0] || { name: 'Desktop', count: totalScans, pct: 100 };

  // Countries aggregation & sorting
  const countryCounts = {};
  Object.entries(locationCounts).forEach(([loc, count]) => {
    const parts = loc.split(',').map((p) => p.trim());
    const country = parts.length > 2
      ? parts[2]
      : (loc.toLowerCase().includes('kerala') || loc.toLowerCase().includes('delhi') || loc.toLowerCase().includes('mumbai') || loc.toLowerCase().includes('india') ? 'India' : (parts[parts.length - 1] || 'India'));
    countryCounts[country] = (countryCounts[country] || 0) + count;
  });
  if (totalScans > 0 && Object.keys(countryCounts).length === 0) {
    const fallbackCountry = (fallbackGeoLabel && fallbackGeoLabel.includes(','))
      ? fallbackGeoLabel.split(',').pop().trim()
      : 'India';
    countryCounts[fallbackCountry] = totalScans;
  }
  const countriesList = Object.entries(countryCounts)
    .map(([country, count]) => ({
      country,
      count,
      pct: totalScans > 0 ? Math.round((count / totalScans) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Multi-Period Continuous Chart matching Portfolio Admin
  const isHourly = timeRange === 'today' || timeRange === '24h';
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  let chartData = [];

  if (isHourly) {
    const hourlyMap = {};
    slugFilteredScans.forEach((s) => {
      const t = s.scanned_at ? new Date(s.scanned_at) : (s.created_at ? new Date(s.created_at) : null);
      if (t && t.getTime() >= startOfToday.getTime()) {
        const hStr = String(t.getHours()).padStart(2, '0') + ':00';
        hourlyMap[hStr] = (hourlyMap[hStr] || 0) + 1;
      }
    });

    const sumHourly = Object.values(hourlyMap).reduce((a, b) => a + b, 0);
    // When no granular scan rows exist for today, assign totalScans to the current hour
    if (sumHourly === 0 && totalScans > 0) {
      const curHStr = String(now.getHours()).padStart(2, '0') + ':00';
      hourlyMap[curHStr] = totalScans;
    }

    chartData = getContinuousHours().map((h) => ({
      _id: h,
      count: hourlyMap[h] || 0,
    }));
  } else if (timeRange === '7d' || timeRange === '1m' || timeRange === '30d') {
    const numDays = timeRange === '7d' ? 7 : 30;
    const dayMap = {};
    slugFilteredScans.forEach((s) => {
      const t = s.scanned_at ? new Date(s.scanned_at) : (s.created_at ? new Date(s.created_at) : null);
      if (t) {
        const yyyy = t.getFullYear();
        const mm = String(t.getMonth() + 1).padStart(2, '0');
        const dd = String(t.getDate()).padStart(2, '0');
        const dStr = `${yyyy}-${mm}-${dd}`;
        dayMap[dStr] = (dayMap[dStr] || 0) + 1;
      }
    });

    const sumDaily = Object.values(dayMap).reduce((a, b) => a + b, 0);
    if (sumDaily === 0 && totalScans > 0) {
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      dayMap[todayStr] = totalScans;
    }

    chartData = getContinuousDays(numDays).map((d) => ({
      _id: d,
      count: dayMap[d] || 0,
    }));
  } else {
    // 6m or 1y
    const numMonths = timeRange === '6m' ? 6 : 12;
    const monthMap = {};
    slugFilteredScans.forEach((s) => {
      const t = s.scanned_at ? new Date(s.scanned_at) : (s.created_at ? new Date(s.created_at) : null);
      if (t) {
        const yyyy = t.getFullYear();
        const mm = String(t.getMonth() + 1).padStart(2, '0');
        const mStr = `${yyyy}-${mm}`;
        monthMap[mStr] = (monthMap[mStr] || 0) + 1;
      }
    });

    const sumMonthly = Object.values(monthMap).reduce((a, b) => a + b, 0);
    if (sumMonthly === 0 && totalScans > 0) {
      const curMStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      monthMap[curMStr] = totalScans;
    }

    chartData = getContinuousMonths(numMonths).map((m) => ({
      _id: m,
      count: monthMap[m] || 0,
    }));
  }

  const chartTotal = chartData.reduce((sum, v) => sum + (v.count || 0), 0);
  const maxChart = Math.max(...chartData.map((v) => v.count || 0), 1);

  // Today's scans count (since midnight)
  const todayFromRows = slugFilteredScans.filter((s) => {
    const t = s.scanned_at ? new Date(s.scanned_at).getTime() : (s.created_at ? new Date(s.created_at).getTime() : 0);
    return t >= startOfToday.getTime();
  }).length;
  const todayScans = isHourly ? chartTotal : Math.max(todayFromRows, totalScans > 0 ? totalScans : 0);

  // Scan log: real rows only, newest first, max 15 (no synthetic entries, no IP)
  const scanLog = [...filteredScans]
    .sort((a, b) => new Date(b.scanned_at || 0) - new Date(a.scanned_at || 0))
    .slice(0, 15);
  const displayScans = scanLog;

  return {
    totalScans: Math.max(totalScans, chartTotal),
    todayScans,
    activeCount: targetQRs.filter((i) => i.is_active !== false).length,
    totalQRs: targetQRs.length,
    topCity,
    topCityCount,
    topDevice,
    countriesList,
    sourcesList,
    devicesList,
    locationsList: sortedLocations.map(([loc, count]) => ({ location: loc, count })),
    filteredScans: displayScans,
    chartData,
    chartTotal,
    maxChart,
    isHourly,
    scanLog: displayScans,
  };
}

/* ─────────────────────────────────────────────────────────
   Premium Shimmer Skeleton Loader for QRWALLA Dashboard
────────────────────────────────────────────────────────── */
function DashboardSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', boxSizing: 'border-box' }}>
      {/* 1. Metric Strip Skeletons */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px',
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              background: '#111113',
              border: '1px solid #222226',
              borderRadius: '12px',
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div className="skeleton-shimmer" style={{ height: '12px', width: '50%' }} />
            <div className="skeleton-shimmer" style={{ height: '28px', width: '40%', marginTop: '4px' }} />
            <div className="skeleton-shimmer" style={{ height: '11px', width: '65%', marginTop: '2px' }} />
          </div>
        ))}
      </div>

      {/* 2. Timeline Chart Card Skeleton */}
      <div
        style={{
          background: '#111113',
          border: '1px solid #222226',
          borderRadius: '14px',
          padding: '18px 20px',
          overflow: 'hidden',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div className="skeleton-shimmer" style={{ height: '16px', width: '150px', marginBottom: '6px' }} />
            <div className="skeleton-shimmer" style={{ height: '12px', width: '85px' }} />
          </div>
          <div className="skeleton-shimmer" style={{ height: '28px', width: '180px', borderRadius: '12px' }} />
        </div>

        {/* 24 Shimmering Activity Bar Chart Columns */}
        <div style={{ height: '140px', display: 'flex', alignItems: 'flex-end', gap: '4px', padding: '16px 0 6px 0' }}>
          {[16, 28, 20, 42, 10, 26, 65, 38, 76, 32, 90, 52, 28, 46, 70, 24, 82, 40, 58, 30, 84, 44, 96, 66].map((h, idx) => (
            <div
              key={idx}
              className="skeleton-shimmer"
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: '3px 3px 0 0',
                opacity: 0.85,
              }}
            />
          ))}
        </div>
      </div>

      {/* 3. Adaptive 2-Column Grid Skeletons */}
      <div className="dash-grid-layout">
        {/* Left Column: Active Codes Section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
          <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '18px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div className="skeleton-shimmer" style={{ height: '16px', width: '130px', marginBottom: '6px' }} />
                <div className="skeleton-shimmer" style={{ height: '11px', width: '85px' }} />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <div className="skeleton-shimmer" style={{ height: '32px', width: '80px', borderRadius: '7px' }} />
                <div className="skeleton-shimmer" style={{ height: '32px', width: '56px', borderRadius: '8px' }} />
                <div className="skeleton-shimmer" style={{ height: '32px', width: '120px', borderRadius: '8px' }} />
              </div>
            </div>

            {/* Search input placeholder */}
            <div className="skeleton-shimmer" style={{ height: '38px', width: '100%', borderRadius: '8px', marginBottom: '14px' }} />

            {/* Code Cards Grid */}
            <div className="dash-codes-cards-grid">
              {[1, 2, 3].map((cardId) => (
                <div
                  key={cardId}
                  style={{
                    background: '#151518',
                    border: '1px solid #242428',
                    borderRadius: '12px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="skeleton-shimmer" style={{ height: '14px', width: '40%' }} />
                    <div className="skeleton-shimmer" style={{ height: '18px', width: '22%', borderRadius: '999px' }} />
                  </div>
                  <div className="skeleton-shimmer" style={{ height: '12px', width: '70%', marginTop: '2px' }} />
                  <div className="skeleton-shimmer" style={{ height: '11px', width: '85%' }} />
                  <div style={{ display: 'flex', gap: '6px', marginTop: '6px', paddingTop: '10px', borderTop: '1px solid #202024' }}>
                    <div className="skeleton-shimmer" style={{ height: '28px', flex: 1, borderRadius: '6px' }} />
                    <div className="skeleton-shimmer" style={{ height: '28px', flex: 1, borderRadius: '6px' }} />
                    <div className="skeleton-shimmer" style={{ height: '28px', width: '32px', borderRadius: '6px' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Where From & Device Breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          {/* Where from card skeleton */}
          <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div className="skeleton-shimmer" style={{ height: '14px', width: '90px' }} />
              <div className="skeleton-shimmer" style={{ height: '12px', width: '70px' }} />
            </div>
            {[1, 2, 3].map((s) => (
              <div key={s} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div className="skeleton-shimmer" style={{ height: '12px', width: '40%' }} />
                  <div className="skeleton-shimmer" style={{ height: '12px', width: '20%' }} />
                </div>
                <div className="skeleton-shimmer" style={{ height: '6px', width: '100%', borderRadius: '999px' }} />
              </div>
            ))}
          </div>

          {/* Device breakdown card skeleton */}
          <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="skeleton-shimmer" style={{ height: '14px', width: '110px' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {[1, 2, 3].map((d) => (
                <div key={d} style={{ background: '#18181B', borderRadius: '8px', padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                  <div className="skeleton-shimmer" style={{ height: '20px', width: '20px', borderRadius: '4px' }} />
                  <div className="skeleton-shimmer" style={{ height: '14px', width: '35px' }} />
                  <div className="skeleton-shimmer" style={{ height: '10px', width: '45px' }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard({
  qrList = [],
  onUpdateDestination,
  onToggleActive,
  onDelete,
  onCreateQR,
  onBackToGenerator,
  onSignOut,
  onRefresh,
  baseUrl,
  userCode,
  user,
  isLoading = false,
}) {
  const [activeNav, setActiveNav] = useState('workspace'); // 'workspace' | 'analytics'
  const [timeRange, setTimeRange] = useState('today'); // 'today' | '7d' | '1m' | '6m' | '1y'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'most_scans' | 'recently_scanned' | 'title'
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
  const [searchQuery, setSearchQuery] = useState('');
  const [analyticsFilterSlug, setAnalyticsFilterSlug] = useState('all');
  const [countrySortBy, setCountrySortBy] = useState('scans'); // 'scans' | 'alpha'
  const [inspectorSlug, setInspectorSlug] = useState('');
  const [recentScans, setRecentScans] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  // Profile Popover States (Email, Settings & Logout)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileMenuAnchor, setProfileMenuAnchor] = useState('dock'); // 'top' | 'dock'
  const profileMenuRef = useRef(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [helpActiveCategory, setHelpActiveCategory] = useState('all');
  const [isClosingHelp, setIsClosingHelp] = useState(false);

  const handleCloseHelpModal = () => {
    setIsClosingHelp(true);
    setTimeout(() => {
      setHelpModalOpen(false);
      setIsClosingHelp(false);
    }, 240);
  };

  // Link Checker States
  const [testInputUrl, setTestInputUrl] = useState('');
  const [testResult, setTestResult] = useState(null);

  // Bottom Sheet States
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [isClosingCreate, setIsClosingCreate] = useState(false);
  const [modalQrType, setModalQrType] = useState('dynamic');
  const [detailSheetItem, setDetailSheetItem] = useState(null);
  const [isClosingDetail, setIsClosingDetail] = useState(false);
  const [editingUrl, setEditingUrl] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isTogglingActive, setIsTogglingActive] = useState(false);

  const handleOpenCreateSheet = (type = 'dynamic') => {
    setModalQrType(type);
    setIsClosingCreate(false);
    setCreateSheetOpen(true);
  };

  const handleCloseCreateSheet = () => {
    setIsClosingCreate(true);
    setTimeout(() => {
      setCreateSheetOpen(false);
      setIsClosingCreate(false);
    }, 250);
  };

  const handleOpenDetailSheet = (item) => {
    setIsClosingDetail(false);
    setDetailSheetItem(item);
    setEditingUrl(item?.target_url || '');
  };

  const handleCloseDetailSheet = () => {
    setIsClosingDetail(true);
    setTimeout(() => {
      setDetailSheetItem(null);
      setIsClosingDetail(false);
    }, 250);
  };

  const detailCanvasRef = useRef(null);

  // Guarantee valid origin for short URLs (never raw 'url')
  const effectiveBaseUrl = (baseUrl && baseUrl !== 'url' && (baseUrl.startsWith('http') || baseUrl.includes('.')))
    ? baseUrl.replace(/\/+$/, '')
    : (typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://qrwalla.in');

  // User initial for circle avatar (e.g. 'S' for sarangwalle@gmail.com)
  const userInitial = (user?.email || userCode || 'U').charAt(0).toUpperCase();

  // Smooth skeleton transition on initial load
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  const showSkeleton = isLoading || (isInitialLoading && qrList.length === 0);

  // Close profile menu when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        if (!e.target.closest('.dock-avatar-btn')) {
          setProfileMenuOpen(false);
        }
      }
    }
    if (profileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [profileMenuOpen]);

  // Guarantee ZERO ads inside the user Workspace
  useEffect(() => {
    // Warm the privacy-safe geo cache (city only, raw IP discarded) so instant redirects can attach a city
    getScanGeo(2000).catch(() => {});
    if (typeof window !== 'undefined') {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).pauseAdRequests = 1;
      } catch (e) {}
    }
  }, []);

  const loadTelemetry = async () => {
    setIsRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh().catch(() => {});
      }
      const userSlugs = (qrList || []).map((q) => q.slug).filter(Boolean);
      // Strictly user-scoped: only fetch scan events belonging to this user's QR codes
      const scans = await getRecentScans(null, userSlugs);
      setRecentScans(Array.isArray(scans) ? scans : []);
    } catch (e) {
      console.warn('Telemetry refresh notice:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadTelemetry();
  }, [user, userCode, qrList.length]);

  useEffect(() => {
    if (!inspectorSlug && qrList.length > 0) {
      setInspectorSlug(qrList[0].slug || '');
    }
  }, [qrList, inspectorSlug]);

  useEffect(() => {
    if (!detailSheetItem || !detailCanvasRef.current) return;
    const shortUrl = detailSheetItem.slug
      ? getDedicatedRedirectUrl(detailSheetItem.content_type, detailSheetItem.slug, effectiveBaseUrl)
      : detailSheetItem.target_url;
    renderCustomQRCode(detailCanvasRef.current, shortUrl || 'https://qrwalla.in', {
      width: 200,
      fgColor: detailSheetItem.fg_color || '#000000',
      bgColor: detailSheetItem.bg_color || '#ffffff',
      eccLevel: detailSheetItem.ecc_level || 'M',
    }).catch(() => {});
  }, [detailSheetItem, effectiveBaseUrl]);

  // Public IP Geolocation (privacy-first: raw IP discarded immediately, city/region cached)
  const [currentGeo, setCurrentGeo] = useState(() => getCachedScanGeo());

  useEffect(() => {
    let isMounted = true;
    getScanGeo(2500)
      .then((geo) => {
        if (isMounted && geo) setCurrentGeo(geo);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const fallbackGeoLabel = currentGeo?.label || (typeof window !== 'undefined' ? getCachedScanGeo()?.label : null);

  const analytics = useMemo(
    () => computeAnalytics(qrList, recentScans, analyticsFilterSlug, timeRange, fallbackGeoLabel),
    [qrList, recentScans, analyticsFilterSlug, timeRange, fallbackGeoLabel]
  );

  // slug -> title lookup for the scan log
  const qrTitleBySlug = useMemo(() => {
    const m = {};
    qrList.forEach((q) => { if (q.slug) m[q.slug] = q.title || q.slug; });
    return m;
  }, [qrList]);

  // Calculate items added this week
  const addedThisWeek = useMemo(() => {
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return qrList.filter((q) => {
      const t = q.created_at ? new Date(q.created_at).getTime() : 0;
      return t >= oneWeekAgo;
    }).length;
  }, [qrList]);

  // Sorted Countries breakdown for Analytics tab
  const sortedCountries = useMemo(() => {
    const list = [...(analytics.countriesList || [])];
    if (countrySortBy === 'alpha') {
      return list.sort((a, b) => a.country.localeCompare(b.country));
    }
    return list.sort((a, b) => b.count - a.count);
  }, [analytics.countriesList, countrySortBy]);

  // Filtered and Sorted QRs
  const sortedAndFilteredQRs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = qrList;
    if (q) {
      list = qrList.filter(
        (item) =>
          (item.title || '').toLowerCase().includes(q) ||
          (item.slug || '').toLowerCase().includes(q) ||
          (item.target_url || '').toLowerCase().includes(q)
      );
    }
    const cloned = [...list];
    if (sortBy === 'newest') {
      cloned.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    } else if (sortBy === 'most_scans') {
      cloned.sort((a, b) => (b.scan_count || 0) - (a.scan_count || 0));
    } else if (sortBy === 'recently_scanned') {
      cloned.sort((a, b) => {
        const aLatest = a.analytics?.recentScans?.[0]?.timestamp ? new Date(a.analytics.recentScans[0].timestamp).getTime() : 0;
        const bLatest = b.analytics?.recentScans?.[0]?.timestamp ? new Date(b.analytics.recentScans[0].timestamp).getTime() : 0;
        return bLatest - aLatest || (b.scan_count || 0) - (a.scan_count || 0);
      });
    } else if (sortBy === 'title') {
      cloned.sort((a, b) => (a.title || a.slug || '').localeCompare(b.title || b.slug || ''));
    }
    return cloned;
  }, [qrList, searchQuery, sortBy]);

  const inspectorQR = useMemo(
    () => qrList.find((item) => item.slug === inspectorSlug) || qrList[0] || null,
    [qrList, inspectorSlug]
  );

  // Pre-fill Link Checker input when inspectorQR or effectiveBaseUrl changes
  useEffect(() => {
    if (inspectorQR && !testInputUrl) {
      const shortUrl = getDedicatedRedirectUrl(inspectorQR.content_type, inspectorQR.slug, effectiveBaseUrl);
      setTestInputUrl(shortUrl);
    }
  }, [inspectorQR, effectiveBaseUrl]);

  // Handle Tab Change with smooth auto-scroll to top
  const handleTabChange = (tab) => {
    setActiveNav(tab);
    setProfileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Run Link Health Diagnostic Check
  const runLinkCheck = (rawUrl) => {
    const urlToCheck = (rawUrl || testInputUrl || '').trim();
    if (!urlToCheck) {
      setTestResult({ status: 'error', message: 'Please enter a URL, QR route, or slug to check.' });
      return;
    }

    const matchedQR = qrList.find(
      (q) =>
        urlToCheck.includes(q.slug) ||
        (q.target_url && urlToCheck.toLowerCase().includes(q.target_url.toLowerCase()))
    );

    const isDynamic = !!matchedQR;
    const isActive = matchedQR ? matchedQR.is_active !== false : true;
    const targetDestination = matchedQR
      ? matchedQR.target_url
      : urlToCheck.startsWith('http')
      ? urlToCheck
      : `https://${urlToCheck}`;

    setTestResult({
      status: isActive ? 'success' : 'paused',
      url: urlToCheck,
      target: targetDestination,
      qrTitle: matchedQR?.title || matchedQR?.slug || 'Custom Route',
      contentType: matchedQR?.content_type || 'url',
      slug: matchedQR?.slug || null,
      code: isActive ? 200 : 404,
      message: isActive
        ? 'Route is active, healthy, and resolving to its destination.'
        : 'This dynamic QR code route is currently paused in your workspace.',
    });
  };

  const handleCopyText = (text, idKey) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(idKey);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openDetailSheet = (item) => {
    handleOpenDetailSheet(item);
  };

  const handleSaveDestination = async (e) => {
    e.preventDefault();
    if (!detailSheetItem || !editingUrl.trim()) return;
    setIsSavingEdit(true);
    try {
      await onUpdateDestination(detailSheetItem.id, detailSheetItem.slug, editingUrl.trim());
      setDetailSheetItem((prev) => (prev ? { ...prev, target_url: editingUrl.trim() } : null));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleToggleActive = async (targetItem = null) => {
    const item = targetItem || detailSheetItem;
    if (!item) return;
    setIsTogglingActive(true);
    const newStatus = item.is_active === false ? true : false;
    try {
      await toggleQRActiveStatus(item.id, item.slug, newStatus);
      if (detailSheetItem && detailSheetItem.slug === item.slug) {
        setDetailSheetItem((prev) => (prev ? { ...prev, is_active: newStatus } : null));
      }
      onToggleActive?.(item.id, item.slug, newStatus);
      loadTelemetry();
    } finally {
      setIsTogglingActive(false);
    }
  };

  const handleDownloadQR = async (item) => {
    if (!item) return;
    const shortUrl = item.slug
      ? getDedicatedRedirectUrl(item.content_type, item.slug, effectiveBaseUrl)
      : item.target_url;
    try {
      const canvas = document.createElement('canvas');
      await renderCustomQRCode(canvas, shortUrl || 'https://qrwalla.in', {
        width: 1024,
        fgColor: item.fg_color || '#000000',
        bgColor: item.bg_color || '#ffffff',
        eccLevel: item.ecc_level || 'H',
      });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `qrwalla-${item.slug || 'qr'}-1024px.png`;
      a.click();
    } catch (e) {
      console.error('Download failed:', e);
    }
  };

  const timeRangeLabel = timeRange === 'today' || timeRange === '24h'
    ? 'today'
    : timeRange === '7d'
    ? 'last 7 days'
    : timeRange === '1m' || timeRange === '30d'
    ? 'last 30 days'
    : timeRange === '6m'
    ? 'last 6 months'
    : timeRange === '1y'
    ? 'last 12 months'
    : 'all time';

  const chartLabel = timeRange === 'today' || timeRange === '24h'
    ? 'Today (Hourly)'
    : timeRange === '7d'
    ? 'Last 7 Days'
    : timeRange === '1m' || timeRange === '30d'
    ? 'Last 30 Days'
    : timeRange === '6m'
    ? 'Last 6 Months'
    : 'Last 12 Months';

  return (
    <div style={{ minHeight: '100vh', width: '100%', backgroundColor: '#080808', color: '#F5F5F5', paddingBottom: '96px', boxSizing: 'border-box' }}>
      {/* Responsive & Zoom-Proof Layout Styles matching Landing Page */}
      <style>{`
        /* Multi-Period Scans Chart Styles (Exact Portfolio Admin Match) */
        .scans-chart-card {
          background: #111113;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 16px;
          padding: 14px 12px;
          margin-bottom: 16px;
          width: 100%;
          box-sizing: border-box;
        }
        @media (min-width: 768px) {
          .scans-chart-card {
            padding: 18px 20px;
            margin-bottom: 20px;
          }
        }
        .scans-chart-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 14px;
          flex-wrap: wrap;
        }
        .scans-period-pill-group {
          display: flex;
          align-items: center;
          gap: 2px;
          background: rgba(255, 255, 255, 0.05);
          padding: 2px;
          border-radius: 10px;
          max-width: 100%;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .scans-period-pill-group::-webkit-scrollbar {
          display: none;
        }
        .scans-period-pill {
          border: none;
          background: transparent;
          color: rgba(255, 255, 255, 0.5);
          font-size: 10.5px;
          font-weight: 600;
          padding: 4px 8px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.16s ease;
          user-select: none;
          white-space: nowrap;
        }
        @media (min-width: 768px) {
          .scans-period-pill-group {
            gap: 4px;
            padding: 3px;
            border-radius: 12px;
          }
          .scans-period-pill {
            font-size: 11.5px;
            padding: 4px 11px;
            border-radius: 8px;
          }
        }
        .scans-period-pill:hover {
          color: #FFFFFF;
        }
        .scans-period-pill.active {
          background: #22C55E;
          color: #052E16;
          font-weight: 700;
          box-shadow: 0 2px 8px rgba(34, 197, 94, 0.25);
        }
        .scans-chart-track-row {
          display: flex;
          align-items: flex-end;
          gap: 4px;
          height: 148px;
          overflow-x: auto;
          overflow-y: hidden;
          padding: 10px 2px 4px 2px;
          box-sizing: border-box;
          -webkit-overflow-scrolling: touch;
        }
        @media (min-width: 768px) {
          .scans-chart-track-row {
            height: 176px;
          }
        }
        .scans-chart-track-row::-webkit-scrollbar {
          height: 4px;
        }
        .scans-chart-track-row::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.12);
          border-radius: 999px;
        }
        .scans-chart-col {
          flex: 1;
          min-width: 20px;
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          align-items: center;
          position: relative;
          cursor: pointer;
        }
        .scans-chart-col:hover .scans-chart-count {
          color: #FFFFFF;
        }
        .scans-chart-col:hover .scans-chart-bar-active {
          filter: brightness(1.2);
        }
        .scans-chart-col:hover .scans-chart-bar-inactive {
          background: rgba(255, 255, 255, 0.1);
        }
        .scans-chart-col:hover .scans-chart-label {
          color: rgba(255, 255, 255, 0.85);
        }
        .scans-chart-count {
          font-size: 10px;
          font-family: var(--font-mono, monospace);
          line-height: 1;
          margin-bottom: 4px;
          color: rgba(255, 255, 255, 0.4);
          transition: color 0.15s ease;
          min-height: 12px;
          text-align: center;
        }
        .scans-chart-bar-wrapper {
          width: 100%;
          flex: 1;
          display: flex;
          align-items: flex-end;
          justify-content: center;
        }
        .scans-chart-bar {
          width: 100%;
          max-width: 22px;
          border-radius: 3px 3px 0 0;
          transition: height 0.25s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.15s ease;
        }
        .scans-chart-bar-active {
          background: linear-gradient(to top, #22C55E 0%, #4ADE80 100%);
          box-shadow: 0 0 10px rgba(34, 197, 94, 0.35);
        }
        .scans-chart-bar-inactive {
          background: rgba(255, 255, 255, 0.05);
        }
        .scans-chart-label {
          font-size: 8.5px;
          font-weight: 500;
          line-height: 1;
          white-space: nowrap;
          margin-top: 6px;
          color: rgba(255, 255, 255, 0.35);
          transition: color 0.15s ease;
        }
        /* KPI Metric Grid (Phone: 2x2 Balanced Grid, Desktop: 4 Columns) */
        .dash-kpi-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-bottom: 16px;
          width: 100%;
          box-sizing: border-box;
        }
        @media (min-width: 768px) {
          .dash-kpi-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 14px;
            margin-bottom: 20px;
          }
        }
        .dash-kpi-card {
          background: #111113;
          border: 1px solid #222226;
          border-radius: 12px;
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          justifyContent: space-between;
          box-sizing: border-box;
          min-width: 0;
          overflow: hidden;
        }
        @media (min-width: 768px) {
          .dash-kpi-card {
            padding: 16px 18px;
          }
        }

        /* Header inner container matching landing page .top-navbar-inner */
        .dash-header-wrap {
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          box-sizing: border-box;
          padding: 0 16px;
        }
        @media (min-width: 768px) {
          .dash-header-wrap {
            padding: 0 32px;
          }
        }

        /* Main container matching landing page .app-container */
        .dash-main-wrap {
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          box-sizing: border-box;
          padding: 14px 12px calc(88px + env(safe-area-inset-bottom, 0px)) 12px;
        }
        @media (min-width: 768px) {
          .dash-main-wrap {
            padding: 24px 32px 56px 32px;
          }
        }

        /* Adaptive workspace 2-column grid: smoothly switches to 1 column below 1100px so zooming never chokes cards */
        .dash-grid-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 20px;
          width: 100%;
          align-items: start;
        }
        @media (min-width: 1100px) {
          .dash-grid-layout {
            grid-template-columns: minmax(0, 1.45fr) minmax(320px, 1fr);
            gap: 24px;
          }
        }

        /* Active code cards grid: resilient, wrap-free at any zoom level */
        .dash-codes-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 12px;
        }

        /* Table view scrollable container */
        .dash-table-container {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        .dash-table-container table {
          width: 100%;
          min-width: 620px;
          border-collapse: collapse;
        }

        /* Floating Bottom Navigation Bar Dock: Optimized for Phone & Desktop */
        .dock-nav-bar {
          position: fixed;
          bottom: calc(12px + env(safe-area-inset-bottom, 0px));
          left: 50%;
          transform: translateX(-50%) scale(1);
          transform-origin: center bottom;
          will-change: transform;
          z-index: 60;
          background-color: rgba(17, 17, 20, 0.94);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid #2A2A32;
          border-radius: 999px;
          padding: 4px 6px;
          display: flex;
          align-items: center;
          gap: 4px;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.05);
          transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.35s ease, border-color 0.35s ease;
          max-width: calc(100vw - 20px);
          box-sizing: border-box;
        }
        @media (hover: hover) {
          .dock-nav-bar:hover {
            transform: translateX(-50%) translateY(-2px) scale(1.04);
            box-shadow: 0 22px 50px rgba(0, 0, 0, 0.88), 0 0 0 1px rgba(255, 255, 255, 0.08);
            border-color: #383842;
          }
        }
        @media (min-width: 768px) {
          .dock-nav-bar {
            bottom: 16px;
            padding: 5px 8px;
            gap: 5px;
          }
        }
        .dock-tab-btn {
          border: none;
          border-radius: 999px;
          padding: 7px 11px;
          font-size: 11px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          cursor: pointer;
          background: transparent;
          color: #A1A1AA;
          transition: background-color 0.18s ease, color 0.18s ease;
          user-select: none;
          white-space: nowrap;
        }
        @media (min-width: 768px) {
          .dock-tab-btn {
            padding: 8px 14px;
            font-size: 12px;
            gap: 6px;
          }
        }
        .dock-tab-btn:hover {
          color: #FAFAFA;
          background: rgba(255, 255, 255, 0.08);
        }
        .dock-tab-btn:active {
          transform: scale(0.97);
        }
        .dock-tab-btn.active {
          background: #22C55E;
          color: #052E16;
          box-shadow: none;
        }
        .dock-tab-btn.active:hover {
          background: #2cd667;
          color: #052E16;
          box-shadow: none;
        }
        .dock-create-btn {
          background: rgba(34, 197, 94, 0.16);
          color: #22C55E;
          border: 1px solid rgba(34, 197, 94, 0.35);
          border-radius: 999px;
          padding: 7px 12px;
          font-size: 11px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          cursor: pointer;
          transition: background-color 0.18s ease;
          box-shadow: none;
          user-select: none;
          white-space: nowrap;
        }
        @media (min-width: 768px) {
          .dock-create-btn {
            padding: 8px 14px;
            font-size: 12px;
            gap: 5px;
          }
        }
        .dock-create-btn:hover {
          background: rgba(34, 197, 94, 0.28);
          box-shadow: none;
        }
        .dock-create-btn:active {
          transform: scale(0.97);
        }
        .dock-avatar-btn {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: linear-gradient(135deg, #1C1C22 0%, #141417 100%);
          border: 1.5px solid #2B2B32;
          color: #22C55E;
          font-weight: 700;
          font-size: 12px;
          font-family: var(--font-mono);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          position: relative;
          margin-left: 2px;
          padding: 0;
          transition: border-color 0.18s ease;
          box-shadow: none;
        }
        @media (min-width: 768px) {
          .dock-avatar-btn {
            width: 32px;
            height: 32px;
            font-size: 12.5px;
          }
        }
        .dock-avatar-btn:hover {
          border-color: #22C55E;
          box-shadow: none;
        }
        .dock-avatar-btn:active {
          transform: scale(0.95);
        }
        /* Skeleton Shimmer Wave Animation */
        @keyframes skeletonShimmer {
          0% {
            background-position: -200% 0;
          }
          100% {
            background-position: 200% 0;
          }
        }
        .skeleton-shimmer {
          background: linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.03) 0%,
            rgba(255, 255, 255, 0.08) 50%,
            rgba(255, 255, 255, 0.03) 100%
          );
          background-size: 200% 100%;
          animation: skeletonShimmer 1.6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          border-radius: 6px;
        }

        .profile-popover-item:hover {
          background: rgba(255, 255, 255, 0.06) !important;
        }
        .profile-popover-item.danger:hover {
          background: rgba(239, 68, 68, 0.12) !important;
        }

        /* Smooth Bottom-to-Top Slide-Up Sheet Animations */
        @keyframes sheetBackdropFadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes sheetBackdropFadeOut {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }
        @keyframes sheetSlideUp {
          from {
            transform: translateY(28px) scale(0.98);
            opacity: 0;
          }
          to {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
        }
        @keyframes sheetSlideDown {
          from {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
          to {
            transform: translateY(28px) scale(0.98);
            opacity: 0;
          }
        }

        @media (max-width: 767px) {
          @keyframes sheetSlideUp {
            from {
              transform: translateY(100%);
              opacity: 0.9;
            }
            to {
              transform: translateY(0);
              opacity: 1;
            }
          }
          @keyframes sheetSlideDown {
            from {
              transform: translateY(0);
              opacity: 1;
            }
            to {
              transform: translateY(100%);
              opacity: 0.9;
            }
          }
        }

        .sheet-backdrop-animate {
          animation: sheetBackdropFadeIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .sheet-backdrop-animate.closing {
          animation: sheetBackdropFadeOut 0.24s cubic-bezier(0.4, 0, 1, 1) forwards;
        }

        .sheet-card-animate {
          animation: sheetSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: transform, opacity;
        }
        .sheet-card-animate.closing {
          animation: sheetSlideDown 0.24s cubic-bezier(0.4, 0, 1, 1) forwards;
        }

        .sheet-card-animate .mobile-qr-preview-card,
        .modal-qr-preview-card {
          display: block !important;
        }
      `}</style>

      {/* Top Header Bar: Clean, Minimal Centered Brand (No left back button, no right avatar) */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          backgroundColor: 'rgba(8, 8, 8, 0.94)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid #1F1F22',
          width: '100%',
          boxSizing: 'border-box',
          padding: '14px 0',
        }}
      >
        <div className="dash-header-wrap" style={{ position: 'relative', width: '100%', maxWidth: '1240px', margin: '0 auto', padding: '0 16px', boxSizing: 'border-box' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              boxSizing: 'border-box',
              position: 'relative',
            }}
          >
            {/* Center: QRWALLA brand */}
            <div
              onClick={onBackToGenerator}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                userSelect: 'none',
              }}
              title="QRWALLA Workspace • Click to return to Studio"
            >
              <QRWallaLogo size={24} />
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.02em', color: '#FAFAFA' }}>
                  QRWALLA
                </span>
                <span style={{ fontSize: '11px', color: '#22C55E', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                  Workspace
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Floating Profile Dropdown Popover with Email, Settings, Help & Logout (Anchored to bottom dock avatar) */}
      {profileMenuOpen && (
        <div
          ref={profileMenuRef}
          style={{
            position: 'fixed',
            bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 100,
            width: '290px',
            maxWidth: 'calc(100vw - 24px)',
            background: '#121215',
            border: '1px solid #27272A',
            borderRadius: '16px',
            boxShadow: '0 20px 48px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.05)',
            overflow: 'hidden',
          }}
        >
          {/* Email & Status */}
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #1E1E22', background: 'rgba(255, 255, 255, 0.02)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #1C1C22 0%, #141417 100%)',
                  border: '1.5px solid #22C55E',
                  color: '#22C55E',
                  fontWeight: 800,
                  fontSize: '14px',
                  fontFamily: 'var(--font-mono)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  position: 'relative',
                }}
              >
                {userInitial}
                <span
                  style={{
                    position: 'absolute',
                    bottom: '0',
                    right: '0',
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    background: '#22C55E',
                    border: '1.5px solid #121215',
                  }}
                />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#FAFAFA',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={user?.email || (userCode ? `${userCode}@workspace` : 'User Account')}
                >
                  {user?.email || (userCode ? `${userCode}@workspace` : 'User Account')}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                  <span style={{ fontSize: '11px', color: '#22C55E', fontWeight: 600 }}>Active Workspace</span>
                  <span style={{ fontSize: '10px', color: '#71717A', fontFamily: 'var(--font-mono)' }}>
                    #{userCode ? (userCode.includes('_') ? userCode.split('_').pop() : userCode) : 'workspace'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Action List */}
          <div style={{ padding: '6px' }}>
            <div style={{ padding: '6px 12px 4px 12px', fontSize: '9.5px', fontWeight: 700, color: '#71717A', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Settings & Workspace
            </div>
            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                onBackToGenerator?.();
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: '10px',
                background: 'transparent',
                border: 'none',
                color: '#E4E4E7',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
              className="profile-popover-item"
            >
              <Sparkles size={14} color="#22C55E" />
              <span>QR Studio / Generator</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                setIsClosingHelp(false);
                setHelpModalOpen(true);
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: '10px',
                background: 'transparent',
                border: 'none',
                color: '#E4E4E7',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
              className="profile-popover-item"
            >
              <HelpCircle size={14} color="#38BDF8" />
              <span>Help & Complete Guide</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                onSignOut?.();
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: '10px',
                background: 'transparent',
                border: 'none',
                color: '#EF4444',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
              className="profile-popover-item danger"
            >
              <LogOut size={14} color="#EF4444" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Container matching Landing Page .app-container width and padding */}
      <main className="dash-main-wrap">
        <div style={{ maxWidth: '1240px', margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
          {showSkeleton ? (
            <DashboardSkeleton />
          ) : (
            <>
              {/* KPI Metric Strip & Scans by Day Timeline: Shown for Workspace & Analytics */}
              {activeNav !== 'inspector' && (
            <>
              {/* KPI Metric Strip */}
              <div className="dash-kpi-grid">
                {/* Card 1: Total Scans */}
                <div className="dash-kpi-card">
                  <div style={{ fontSize: '11px', color: '#71717A', marginBottom: '4px' }}>Total scans</div>
                  <div style={{ fontSize: '22px', fontWeight: 700, color: '#FAFAFA', fontFamily: 'var(--font-mono)' }}>
                    {analytics.totalScans.toLocaleString()}
                  </div>
                  <div style={{ fontSize: '11px', color: '#52525B', marginTop: '2px' }}>
                    {timeRangeLabel}
                  </div>
                </div>

                {/* Card 2: Top City (Public-IP Geolocation) */}
                <div className="dash-kpi-card">
                  <div style={{ fontSize: '11px', color: '#71717A', marginBottom: '4px' }}>Top city</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#38BDF8', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {analytics.topCity || '—'}
                  </div>
                  <div style={{ fontSize: '11px', color: '#52525B', marginTop: '2px' }}>
                    {analytics.topCity && analytics.topCity !== '—' ? `${analytics.topCityCount} scan${analytics.topCityCount > 1 ? 's' : ''}` : (analytics.totalScans > 0 ? 'Location pending' : 'No scans yet')}
                  </div>
                </div>

                {/* Card 3: Top Device */}
                <div className="dash-kpi-card">
                  <div style={{ fontSize: '11px', color: '#71717A', marginBottom: '4px' }}>Top device</div>
                  <div style={{ fontSize: '18px', fontWeight: 700, color: '#22C55E', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
                    {analytics.topDevice.name}
                  </div>
                  <div style={{ fontSize: '11px', color: '#52525B', marginTop: '2px' }}>
                    {analytics.topDevice.count} scan{analytics.topDevice.count === 1 ? '' : 's'} ({analytics.topDevice.pct}%)
                  </div>
                </div>

                {/* Card 4: Active Codes */}
                <div className="dash-kpi-card">
                  <div style={{ fontSize: '11px', color: '#71717A', marginBottom: '4px' }}>Active codes</div>
                  <div style={{ fontSize: '22px', fontWeight: 700, color: '#FAFAFA', fontFamily: 'var(--font-mono)' }}>
                    {analytics.activeCount} <span style={{ fontSize: '13px', color: '#71717A', fontWeight: 500 }}>/ {qrList.length}</span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#52525B', marginTop: '2px' }}>
                    {addedThisWeek > 0 ? `${addedThisWeek} added this week` : 'Active dynamic QRs'}
                  </div>
                </div>
              </div>

              {/* Multi-Period Scans Chart matching Portfolio Admin */}
              <div className="scans-chart-card">
                <div className="scans-chart-header">
                  <div>
                    <h2 style={{ fontSize: '14px', fontWeight: 600, color: 'rgba(255, 255, 255, 0.75)', margin: 0 }}>
                      Scans — {chartLabel}
                    </h2>
                    <p style={{ fontSize: '11.5px', color: 'rgba(255, 255, 255, 0.35)', margin: '3px 0 0 0', fontFamily: 'var(--font-mono)' }}>
                      {analytics.chartTotal.toLocaleString()} total scans
                    </p>
                  </div>
                  <div className="scans-period-pill-group">
                    {[
                      { key: 'today', label: 'Today' },
                      { key: '7d', label: '7D' },
                      { key: '1m', label: '1M' },
                      { key: '6m', label: '6M' },
                      { key: '1y', label: '1Y' },
                    ].map(({ key, label }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTimeRange(key)}
                        className={`scans-period-pill ${timeRange === key ? 'active' : ''}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="scans-chart-track-row">
                  {analytics.chartData.length > 0 ? (
                    analytics.chartData.map((v, i) => {
                      const hasVisits = (v.count || 0) > 0;
                      const pct = hasVisits
                        ? Math.max(Math.round((v.count / analytics.maxChart) * 100), 6)
                        : 2;
                      return (
                        <div
                          key={i}
                          className="scans-chart-col"
                          title={`${v._id}: ${(v.count || 0).toLocaleString()} scan${v.count === 1 ? '' : 's'}`}
                        >
                          {/* Count label on top */}
                          <span className="scans-chart-count">
                            {hasVisits ? v.count : ''}
                          </span>

                          {/* Bar track container */}
                          <div className="scans-chart-bar-wrapper">
                            <div
                              className={`scans-chart-bar ${hasVisits ? 'scans-chart-bar-active' : 'scans-chart-bar-inactive'}`}
                              style={{ height: `${pct}%` }}
                            />
                          </div>

                          {/* Date/Time label below */}
                          <span className="scans-chart-label">
                            {formatChartLabel(v._id, timeRange)}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ color: 'rgba(255, 255, 255, 0.25)', fontSize: '13px', margin: 'auto' }}>
                      No scan data recorded yet
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* WORKSPACE VIEW (Default Full Dashboard) */}
          {activeNav === 'workspace' && (
            <div className="dash-grid-layout">
              {/* Primary Column: Active Codes & Live Stream */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
                {/* SECTION: Your Active Codes */}
                <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '18px', width: '100%', boxSizing: 'border-box' }}>
                  {/* Top Bar with Title, + New QR button, View Toggle & Code Sort */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
                    <div>
                      <h2 style={{ fontSize: '15px', fontWeight: 700, color: '#FAFAFA', margin: 0 }}>
                        Your active codes
                      </h2>
                      <div style={{ fontSize: '11.5px', color: '#71717A', marginTop: '2px' }}>
                        {sortedAndFilteredQRs.length} code{sortedAndFilteredQRs.length === 1 ? '' : 's'} managed
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {/* + New QR Button positioned here above the code list */}
                      <button
                        type="button"
                        onClick={() => handleOpenCreateSheet('dynamic')}
                        className="btn-primary"
                        style={{ minHeight: '32px', padding: '5px 12px', fontSize: '11.5px', borderRadius: '7px' }}
                      >
                        <Plus size={13} />
                        <span>New QR</span>
                      </button>

                      {/* View Mode Toggle: Cards or Table */}
                      <div style={{ display: 'flex', background: '#18181B', borderRadius: '8px', border: '1px solid #27272A', padding: '2px' }}>
                        <button
                          type="button"
                          onClick={() => setViewMode('cards')}
                          title="Card Grid View"
                          style={{
                            background: viewMode === 'cards' ? '#27272A' : 'transparent',
                            color: viewMode === 'cards' ? '#22C55E' : '#71717A',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '5px 8px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <LayoutGrid size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('table')}
                          title="Table List View"
                          style={{
                            background: viewMode === 'table' ? '#27272A' : 'transparent',
                            color: viewMode === 'table' ? '#22C55E' : '#71717A',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '5px 8px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <List size={13} />
                        </button>
                      </div>

                      {/* Code Sort Selector */}
                      <select
                        aria-label="Sort active codes"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        style={{
                          background: '#18181B',
                          border: '1px solid #27272A',
                          color: '#E4E4E7',
                          borderRadius: '8px',
                          padding: '5px 10px',
                          fontSize: '11.5px',
                          cursor: 'pointer',
                          outline: 'none',
                        }}
                      >
                        <option value="newest">Sort: Newest First</option>
                        <option value="most_scans">Sort: Most Scans</option>
                        <option value="recently_scanned">Sort: Recently Scanned</option>
                        <option value="title">Sort: Title (A - Z)</option>
                      </select>
                    </div>
                  </div>

                  {/* Search Bar */}
                  <div style={{ position: 'relative', marginBottom: '14px' }}>
                    <Search size={14} color="#71717A" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      className="text-input has-icon-left"
                      placeholder="Search QR title, slug, or destination URL..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{ background: '#18181B', borderRadius: '8px', minHeight: '38px', fontSize: '12.5px', width: '100%', boxSizing: 'border-box' }}
                    />
                  </div>

                  {/* Empty State */}
                  {sortedAndFilteredQRs.length === 0 ? (
                    <div
                      style={{
                        background: '#141417',
                        border: '1px dashed #27272A',
                        borderRadius: '12px',
                        padding: '36px 16px',
                        textAlign: 'center',
                        marginTop: '8px',
                      }}
                    >
                      <QrCode size={30} color="#22C55E" style={{ margin: '0 auto 8px auto' }} />
                      <h3 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px' }}>No Dynamic QR Codes Found</h3>
                      <p style={{ fontSize: '12px', color: '#A1A1AA', maxWidth: '300px', margin: '0 auto 14px auto' }}>
                        {searchQuery ? 'Try clearing your search query.' : 'Create your first dynamic, trackable QR code now.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleOpenCreateSheet('dynamic')}
                        className="btn-primary"
                        style={{ fontSize: '12px', padding: '6px 14px' }}
                      >
                        <Plus size={14} />
                        <span>Create Dynamic QR</span>
                      </button>
                    </div>
                  ) : viewMode === 'cards' ? (
                    /* VIEW MODE 1: Resilient Grid Cards (Immune to Zoom distortions) */
                    <div className="dash-codes-cards-grid">
                      {sortedAndFilteredQRs.map((item) => {
                        const shortUrl = item.slug
                          ? getDedicatedRedirectUrl(item.content_type, item.slug, effectiveBaseUrl)
                          : item.target_url;
                        const scanLogsCount = (recentScans || []).filter((s) => s.slug === item.slug).length;
                        const effectiveScans = Math.max(item.scan_count || 0, scanLogsCount);
                        const hasScans = effectiveScans > 0;
                        const cleanDisplayUrl = shortUrl.replace(/^https?:\/\//, '');

                        return (
                          <div
                            key={item.id || item.slug}
                            onClick={() => openDetailSheet(item)}
                            style={{
                              background: '#141417',
                              border: '1px solid #232328',
                              borderRadius: '12px',
                              padding: '14px',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '12px',
                              transition: 'border-color 0.15s ease, background 0.15s ease',
                              boxSizing: 'border-box',
                            }}
                          >
                            {/* Card Header: Title & Badges */}
                            <div>
                              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#FAFAFA', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {item.title || item.slug}
                                  </div>
                                  {item.content_type && (
                                    <span style={{ fontSize: '9.5px', textTransform: 'uppercase', padding: '1px 5px', borderRadius: '4px', background: '#222228', color: '#A1A1AA', fontFamily: 'var(--font-mono)' }}>
                                      {item.content_type}
                                    </span>
                                  )}
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontSize: '10px',
                                      fontWeight: 600,
                                      padding: '2px 7px',
                                      borderRadius: '999px',
                                      background: item.is_active === false ? 'rgba(234, 179, 8, 0.12)' : 'rgba(34, 197, 94, 0.12)',
                                      border: `1px solid ${item.is_active === false ? 'rgba(234, 179, 8, 0.3)' : 'rgba(34, 197, 94, 0.28)'}`,
                                      color: item.is_active === false ? '#EAB308' : '#22C55E',
                                    }}
                                  >
                                    <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: item.is_active === false ? '#EAB308' : '#22C55E' }} />
                                    {item.is_active === false ? 'Paused' : (hasScans ? 'Active' : 'Idle')}
                                  </span>

                                  <span
                                    style={{
                                      padding: '2px 7px',
                                      borderRadius: '999px',
                                      background: 'rgba(34, 197, 94, 0.08)',
                                      border: '1px solid rgba(34, 197, 94, 0.2)',
                                      color: '#22C55E',
                                      fontSize: '10.5px',
                                      fontWeight: 700,
                                      fontFamily: 'var(--font-mono)',
                                    }}
                                  >
                                    {effectiveScans} scans
                                  </span>
                                </div>
                              </div>

                              {/* Real Web Redirect URL with inline copy */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                                <span
                                  title={shortUrl}
                                  style={{ fontSize: '11.5px', color: '#22C55E', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                                >
                                  {cleanDisplayUrl}
                                </span>
                                <button
                                  type="button"
                                  title="Copy short link"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopyText(shortUrl, `copy-inline-${item.slug}`);
                                  }}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: copiedId === `copy-inline-${item.slug}` ? '#22C55E' : '#71717A',
                                    cursor: 'pointer',
                                    padding: '2px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                  }}
                                >
                                  {copiedId === `copy-inline-${item.slug}` ? <Check size={12} /> : <Copy size={12} />}
                                </button>
                              </div>

                              {/* Target Destination */}
                              <div style={{ fontSize: '11px', color: '#71717A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '3px' }}>
                                → {item.target_url}
                              </div>
                            </div>

                            {/* Card Footer Actions */}
                            <div
                              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '10px', borderTop: '1px solid #1F1F24' }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(shortUrl, item.slug)}
                                  style={{
                                    background: '#1C1C20',
                                    border: '1px solid #2B2B32',
                                    color: copiedId === item.slug ? '#22C55E' : '#E4E4E7',
                                    borderRadius: '6px',
                                    padding: '4px 8px',
                                    fontSize: '11px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {copiedId === item.slug ? <Check size={11} /> : <Copy size={11} />}
                                  <span>{copiedId === item.slug ? 'Copied' : 'Copy'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDownloadQR(item)}
                                  style={{
                                    background: '#1C1C20',
                                    border: '1px solid #2B2B32',
                                    color: '#E4E4E7',
                                    borderRadius: '6px',
                                    padding: '4px 8px',
                                    fontSize: '11px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Download size={11} />
                                  <span>PNG</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleActive(item)}
                                  title={item.is_active === false ? 'Resume this dynamic link' : 'Pause this dynamic link'}
                                  style={{
                                    background: item.is_active === false ? 'rgba(234, 179, 8, 0.14)' : '#1C1C20',
                                    border: `1px solid ${item.is_active === false ? 'rgba(234, 179, 8, 0.35)' : '#2B2B32'}`,
                                    color: item.is_active === false ? '#EAB308' : '#A1A1AA',
                                    borderRadius: '6px',
                                    padding: '4px 8px',
                                    fontSize: '11px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {item.is_active === false ? <Play size={11} color="#EAB308" /> : <Pause size={11} />}
                                  <span>{item.is_active === false ? 'Resume' : 'Pause'}</span>
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => openDetailSheet(item)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#71717A',
                                  fontSize: '11px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                  cursor: 'pointer',
                                  padding: '4px',
                                }}
                              >
                                Manage <ChevronRight size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* VIEW MODE 2: Scrollable Table View */
                    <div className="dash-table-container">
                      <table>
                        <thead>
                          <tr style={{ borderBottom: '1px solid #222226', color: '#71717A', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            <th style={{ textAlign: 'left', padding: '8px 10px' }}>Code · Destination</th>
                            <th style={{ textAlign: 'center', padding: '8px 10px', width: '90px' }}>Scans ({timeRange.toUpperCase()})</th>
                            <th style={{ textAlign: 'center', padding: '8px 10px', width: '80px' }}>Trend</th>
                            <th style={{ textAlign: 'right', padding: '8px 10px', width: '150px' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedAndFilteredQRs.map((item) => {
                            const shortUrl = item.slug
                              ? getDedicatedRedirectUrl(item.content_type, item.slug, effectiveBaseUrl)
                              : item.target_url;
                            const scanLogsCount = (recentScans || []).filter((s) => s.slug === item.slug).length;
                            const effectiveScans = Math.max(item.scan_count || 0, scanLogsCount);
                            const hasScans = effectiveScans > 0;
                            const cleanDisplayUrl = shortUrl.replace(/^https?:\/\//, '');

                            return (
                              <tr
                                key={item.id || item.slug}
                                onClick={() => openDetailSheet(item)}
                                style={{ borderBottom: '1px solid #1C1C20', cursor: 'pointer' }}
                              >
                                <td style={{ padding: '10px' }}>
                                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#FAFAFA' }}>
                                    {item.title || item.slug}
                                  </div>
                                  <div style={{ fontSize: '11px', color: '#22C55E', fontFamily: 'var(--font-mono)' }}>
                                    {cleanDisplayUrl}
                                  </div>
                                  <div style={{ fontSize: '11px', color: '#71717A' }}>
                                    → {item.target_url}
                                  </div>
                                </td>
                                <td style={{ textAlign: 'center', padding: '10px', fontFamily: 'var(--font-mono)', fontSize: '13px', color: '#FAFAFA' }}>
                                  {effectiveScans}
                                </td>
                                <td style={{ textAlign: 'center', padding: '10px' }}>
                                  <span style={{ fontSize: '10.5px', fontWeight: 600, color: item.is_active === false ? '#EAB308' : (hasScans ? '#22C55E' : '#71717A') }}>
                                    {item.is_active === false ? '⏸️ Paused' : (hasScans ? '● Active' : '○ Idle')}
                                  </span>
                                </td>
                                <td style={{ textAlign: 'right', padding: '10px' }} onClick={(e) => e.stopPropagation()}>
                                  <div style={{ display: 'inline-flex', gap: '6px' }}>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyText(shortUrl, item.slug)}
                                      style={{ background: '#1C1C20', border: '1px solid #2B2B32', color: '#E4E4E7', borderRadius: '5px', padding: '3px 7px', fontSize: '10.5px', cursor: 'pointer' }}
                                    >
                                      {copiedId === item.slug ? 'Copied' : 'Copy'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadQR(item)}
                                      style={{ background: '#1C1C20', border: '1px solid #2B2B32', color: '#E4E4E7', borderRadius: '5px', padding: '3px 7px', fontSize: '10.5px', cursor: 'pointer' }}
                                    >
                                      PNG
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleActive(item)}
                                      title={item.is_active === false ? 'Resume link' : 'Pause link'}
                                      style={{
                                        background: item.is_active === false ? 'rgba(234, 179, 8, 0.14)' : '#1C1C20',
                                        border: `1px solid ${item.is_active === false ? 'rgba(234, 179, 8, 0.35)' : '#2B2B32'}`,
                                        color: item.is_active === false ? '#EAB308' : '#A1A1AA',
                                        borderRadius: '5px',
                                        padding: '3px 7px',
                                        fontSize: '10.5px',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {item.is_active === false ? 'Resume' : 'Pause'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openDetailSheet(item)}
                                      style={{ background: 'transparent', border: 'none', color: '#71717A', padding: '3px', cursor: 'pointer' }}
                                    >
                                      <ChevronRight size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar Column: Where From, Pro Tip, Need Help */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
                {/* SECTION: Where From / Sources */}
                <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '18px', width: '100%', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#FAFAFA' }}>Where from</span>
                    <button
                      type="button"
                      onClick={() => setActiveNav('analytics')}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#22C55E',
                        fontSize: '11px',
                        cursor: 'pointer',
                        padding: 0,
                        fontWeight: 600,
                      }}
                    >
                      View Analytics →
                    </button>
                  </div>

                  {analytics.sourcesList.length === 0 ? (
                    <div
                      style={{
                        background: '#161619',
                        border: '1px dashed #24242A',
                        borderRadius: '10px',
                        padding: '24px 16px',
                        textAlign: 'center',
                      }}
                    >
                      <Globe size={22} color="#52525B" style={{ margin: '0 auto 8px auto' }} />
                      <div style={{ fontSize: '12px', color: '#A1A1AA', marginTop: '6px' }}>
                        No scans yet — share your QRs to start tracking.
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {analytics.sourcesList.slice(0, 5).map((src) => (
                        <div key={src.name}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', marginBottom: '3px' }}>
                            <span style={{ color: src.style.color, fontWeight: 600 }}>{src.name}</span>
                            <span style={{ fontFamily: 'var(--font-mono)', color: '#D4D4D8' }}>
                              {src.count} ({src.pct}%)
                            </span>
                          </div>
                          <div style={{ height: '5px', borderRadius: '999px', background: '#1F1F24', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.max(4, src.pct)}%`, height: '100%', background: src.style.color, borderRadius: '999px' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Device Breakdown Pill Bar */}
                  <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #1F1F24' }}>
                    <div style={{ fontSize: '11px', color: '#71717A', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Device Breakdown
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {analytics.devicesList.map((dev) => {
                        const DevIcon = dev.icon;
                        return (
                          <div
                            key={dev.name}
                            style={{
                              flex: 1,
                              background: '#161619',
                              border: '1px solid #222228',
                              borderRadius: '8px',
                              padding: '8px',
                              textAlign: 'center',
                            }}
                          >
                            <DevIcon size={14} color={dev.color} style={{ margin: '0 auto 3px auto' }} />
                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#FAFAFA' }}>{dev.pct}%</div>
                            <div style={{ fontSize: '9.5px', color: '#71717A' }}>{dev.name}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* SECTION: Scan log (Last 15 entries, No raw IP) */}
                <div
                  style={{
                    background: '#111113',
                    border: '1px solid #222226',
                    borderRadius: '14px',
                    padding: '16px',
                    width: '100%',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#FAFAFA' }}>Scan log</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#22C55E', background: 'rgba(34, 197, 94, 0.1)', padding: '2px 7px', borderRadius: '999px', border: '1px solid rgba(34, 197, 94, 0.25)' }}>
                        <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#22C55E' }} />
                        Last {Math.min(15, analytics.filteredScans.length)}
                      </span>
                    </div>
                    <span style={{ fontSize: '10px', color: '#52525B' }}>Hidden IP</span>
                  </div>

                  {analytics.filteredScans.length === 0 ? (
                    <div
                      style={{
                        background: '#161619',
                        border: '1px dashed #24242A',
                        borderRadius: '10px',
                        padding: '24px 14px',
                        textAlign: 'center',
                      }}
                    >
                      <Activity size={20} color="#52525B" style={{ margin: '0 auto 6px auto' }} />
                      <div style={{ fontSize: '12px', color: '#A1A1AA' }}>
                        No scan logs recorded yet.
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {analytics.filteredScans.slice(0, 15).map((scan, idx) => {
                        const srcStyle = getSourceStyle(scan.referer || scan.referrer || 'Direct / Camera Scan');
                        const dev = classifyScanDevice(scan);
                        const DevIcon = dev === 'Desktop' ? Monitor : dev === 'Tablet' ? Tablet : Smartphone;
                        const city = cleanScanLocation(scan.location || scan.city) || fallbackGeoLabel;
                        return (
                          <div
                            key={scan.id || `${scan.slug}-${scan.scanned_at}-${idx}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              padding: '8px 10px',
                              background: '#161619',
                              borderRadius: '8px',
                              border: '1px solid #222228',
                              fontSize: '11.5px',
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '12px', fontWeight: 600, color: '#FAFAFA', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {scan.qr_title || qrTitleBySlug[scan.slug] || scan.slug}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', marginTop: '2px', flexWrap: 'wrap' }}>
                                <span style={{ color: srcStyle.color }}>{srcStyle.label}</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#A1A1AA' }}>
                                  <DevIcon size={9} /> {dev}
                                </span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: city ? '#38BDF8' : '#52525B' }}>
                                  <MapPin size={9} /> {city || 'Location unknown'}
                                </span>
                              </div>
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <div style={{ fontSize: '10.5px', color: '#A1A1AA', fontFamily: 'var(--font-mono)' }}>
                                {formatTimeAgo(scan.scanned_at)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DETAILED ANALYTICS VIEW */}
          {activeNav === 'analytics' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>Scan Traffic & Source Attribution</h2>
                  <div style={{ fontSize: '12px', color: '#71717A', marginTop: '2px' }}>
                    Deep-dive breakdown across referrers, devices, and scan locations
                  </div>
                </div>
                <select
                  aria-label="Filter analytics by QR code"
                  className="text-input"
                  value={analyticsFilterSlug}
                  onChange={(e) => setAnalyticsFilterSlug(e.target.value)}
                  style={{ width: 'auto', minWidth: '180px', background: '#111113' }}
                >
                  <option value="all">All QR Codes ({qrList.length})</option>
                  {qrList.map((q) => (
                    <option key={q.slug} value={q.slug}>
                      {q.title || q.slug} ({q.scan_count || 0} scans)
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                {/* Traffic Sources */}
                <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px' }}>Where Scans & Clicks Come From</div>
                  {analytics.sourcesList.length === 0 ? (
                    <div style={{ fontSize: '12px', color: '#71717A', padding: '16px 0' }}>No scan origin data recorded yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {analytics.sourcesList.map((src) => (
                        <div key={src.name}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                            <span style={{ color: src.style.color, fontWeight: 600 }}>{src.name}</span>
                            <span style={{ fontFamily: 'var(--font-mono)', color: '#E4E4E7' }}>
                              {src.count} ({src.pct}%)
                            </span>
                          </div>
                          <div style={{ height: '6px', borderRadius: '999px', background: '#1C1C21', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.max(4, src.pct)}%`, height: '100%', background: src.style.color, borderRadius: '999px' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Device Breakdown */}
                <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px' }}>Device Breakdown</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {analytics.devicesList.map((dev) => {
                      const DevIcon = dev.icon;
                      return (
                        <div key={dev.name}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#E4E4E7' }}>
                              <DevIcon size={13} color={dev.color} />
                              {dev.name}
                            </span>
                            <span style={{ fontFamily: 'var(--font-mono)', color: '#A1A1AA' }}>
                              {dev.count} ({dev.pct}%)
                            </span>
                          </div>
                          <div style={{ height: '6px', borderRadius: '999px', background: '#1C1C21', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.max(4, dev.pct)}%`, height: '100%', background: dev.color, borderRadius: '999px' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Geographic Locations */}
                <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px' }}>Top Scan Cities / Regions</div>
                  {analytics.locationsList.length === 0 ? (
                    <div style={{ fontSize: '12px', color: '#71717A', padding: '16px 0' }}>No location data recorded yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {analytics.locationsList.slice(0, 6).map((item) => (
                        <div key={item.location} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', padding: '6px 8px', background: '#18181B', borderRadius: '6px' }}>
                          <span style={{ color: '#E4E4E7', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <MapPin size={12} color="#38BDF8" />
                            {item.location}
                          </span>
                          <span style={{ fontFamily: 'var(--font-mono)', color: '#22C55E' }}>
                            {item.count} scan{item.count > 1 ? 's' : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Country Breakdown with Sorting */}
                <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700 }}>Top Countries</div>
                    <select
                      aria-label="Sort countries"
                      value={countrySortBy}
                      onChange={(e) => setCountrySortBy(e.target.value)}
                      style={{
                        background: '#18181B',
                        border: '1px solid #27272A',
                        color: '#E4E4E7',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        outline: 'none',
                      }}
                    >
                      <option value="scans">Sort: Most Scans</option>
                      <option value="alpha">Sort: Country (A - Z)</option>
                    </select>
                  </div>
                  {sortedCountries.length === 0 ? (
                    <div style={{ fontSize: '12px', color: '#71717A', padding: '16px 0' }}>No country data recorded yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {sortedCountries.slice(0, 6).map((item) => (
                        <div key={item.country}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                            <span style={{ color: '#E4E4E7', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <Globe size={12} color="#22C55E" />
                              {item.country}
                            </span>
                            <span style={{ fontFamily: 'var(--font-mono)', color: '#22C55E' }}>
                              {item.count} ({item.pct}%)
                            </span>
                          </div>
                          <div style={{ height: '6px', borderRadius: '999px', background: '#1C1C21', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.max(4, item.pct)}%`, height: '100%', background: '#22C55E', borderRadius: '999px' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Scan Log in Analytics View (Last 15 logs only, No IP) */}
              <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '14px', padding: '18px', width: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 700, color: '#FAFAFA' }}>Scan log</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', color: '#22C55E', background: 'rgba(34, 197, 94, 0.1)', padding: '2px 7px', borderRadius: '999px', border: '1px solid rgba(34, 197, 94, 0.25)' }}>
                      <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#22C55E' }} />
                      Last {Math.min(15, analytics.filteredScans.length)}
                    </span>
                  </div>
                  <span style={{ fontSize: '10.5px', color: '#52525B' }}>IP addresses are never stored or shown</span>
                </div>

                {analytics.filteredScans.length === 0 ? (
                  <div style={{ background: '#161619', border: '1px dashed #24242A', borderRadius: '10px', padding: '24px 16px', textAlign: 'center' }}>
                    <Activity size={22} color="#52525B" style={{ margin: '0 auto 8px auto' }} />
                    <div style={{ fontSize: '12.5px', color: '#A1A1AA' }}>
                      {timeRange === 'today' || timeRange === '24h'
                        ? 'No scan logs recorded today — share your QRs to see scan events here.'
                        : `No scan logs in the ${timeRangeLabel} — share your QRs to see scan events here.`}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {analytics.filteredScans.slice(0, 15).map((scan, idx) => {
                      const srcStyle = getSourceStyle(scan.referer || scan.referrer || 'Direct / Camera Scan');
                      const dev = classifyScanDevice(scan);
                      const DevIcon = dev === 'Desktop' ? Monitor : dev === 'Tablet' ? Tablet : Smartphone;
                      const city = cleanScanLocation(scan.location || scan.city) || fallbackGeoLabel;
                      return (
                        <div
                          key={scan.id || `${scan.slug}-${scan.scanned_at}-${idx}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            padding: '8px 12px',
                            background: '#161619',
                            borderRadius: '8px',
                            border: '1px solid #222228',
                            fontSize: '12px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                            <div
                              style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '6px',
                                background: srcStyle.bg,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: srcStyle.color,
                                flexShrink: 0,
                              }}
                            >
                              <Camera size={13} />
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#FAFAFA', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {scan.qr_title || qrTitleBySlug[scan.slug] || scan.slug}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', marginTop: '1px', flexWrap: 'wrap' }}>
                                <span style={{ color: srcStyle.color }}>{srcStyle.label}</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#A1A1AA' }}>
                                  <DevIcon size={10} /> {dev}
                                </span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: city ? '#38BDF8' : '#52525B' }}>
                                  <MapPin size={10} /> {city || 'Location unknown'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ fontSize: '11px', color: '#A1A1AA', fontFamily: 'var(--font-mono)' }}>
                              {formatTimeAgo(scan.scanned_at)}
                            </div>
                            <div style={{ fontSize: '10px', color: '#52525B', fontFamily: 'var(--font-mono)' }}>
                              {formatClockTime(scan.scanned_at)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}



            </>
          )}
        </div>
      </main>

      {/* Responsive Sheet / Modal: Create New QR */}
      {createSheetOpen && (
        <div
          onClick={handleCloseCreateSheet}
          className={`sheet-backdrop-animate ${isClosingCreate ? 'closing' : ''} modal-overlay-responsive`}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            backgroundColor: 'rgba(0, 0, 0, 0.82)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`sheet-card-animate modal-card-responsive ${isClosingCreate ? 'closing' : ''}`}
            style={{
              backgroundColor: '#111113',
              border: '1px solid #27272A',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            {/* Mobile Drag Handle */}
            <div className="mobile-only-drag-handle" style={{ width: '38px', height: '4px', borderRadius: '999px', background: '#3F3F46', margin: '0 auto 10px auto', flexShrink: 0 }} />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexShrink: 0 }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: '#FAFAFA' }}>
                {modalQrType === 'dynamic' ? 'Create Dynamic QR Code' : modalQrType === 'appopener' ? 'Create App Opener Link' : 'Create Static QR Code'}
              </span>
              <button
                type="button"
                onClick={handleCloseCreateSheet}
                style={{ background: '#1C1C21', border: '1px solid #27272A', color: '#A1A1AA', borderRadius: '8px', width: '30px', height: '30px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={15} />
              </button>
            </div>
            <QRGenerator
              isInModal={true}
              user={user}
              baseUrl={effectiveBaseUrl}
              activeQrType={modalQrType}
              onSelectQrType={setModalQrType}
              onGenerate={async (params) => {
                await onCreateQR({ ...params, qrType: modalQrType });
                handleCloseCreateSheet();
                loadTelemetry();
              }}
            />
          </div>
        </div>
      )}

      {/* Slide-Up Bottom Sheet: Manage & Edit QR */}
      {detailSheetItem && (
        <div
          onClick={handleCloseDetailSheet}
          className={`sheet-backdrop-animate ${isClosingDetail ? 'closing' : ''}`}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`sheet-card-animate custom-modal-scroll ${isClosingDetail ? 'closing' : ''}`}
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '88vh',
              overflowY: 'auto',
              backgroundColor: '#111113',
              borderTopLeftRadius: '20px',
              borderTopRightRadius: '20px',
              border: '1px solid #27272A',
              borderBottom: 'none',
              padding: '14px 16px 20px 16px',
              boxShadow: '0 -20px 50px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              boxSizing: 'border-box',
            }}
          >
            {/* Mobile Drag Handle */}
            <div style={{ width: '38px', height: '4px', borderRadius: '999px', background: '#3F3F46', margin: '0 auto 10px auto', flexShrink: 0 }} />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div>
                <span style={{ fontSize: '15px', fontWeight: 700 }}>{detailSheetItem.title || detailSheetItem.slug}</span>
                <div style={{ fontSize: '11px', color: '#71717A', marginTop: '2px' }}>
                  {detailSheetItem.is_active === false ? '🔴 Paused' : '🟢 Active & Resolving'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseDetailSheet}
                style={{ background: '#1C1C21', border: 'none', color: '#A1A1AA', borderRadius: '8px', width: '30px', height: '30px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', padding: '14px', background: '#FFFFFF', borderRadius: '12px', marginBottom: '14px' }}>
              <canvas ref={detailCanvasRef} />
            </div>

            <form onSubmit={handleSaveDestination} style={{ marginBottom: '14px' }}>
              <label className="input-label">Update Destination URL</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  className="text-input"
                  value={editingUrl}
                  onChange={(e) => setEditingUrl(e.target.value)}
                  placeholder="https://yourwebsite.com/new-landing-page"
                />
                <button type="submit" disabled={isSavingEdit} className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
                  {isSavingEdit ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <button
                type="button"
                onClick={handleToggleActive}
                disabled={isTogglingActive}
                className="btn-secondary"
                style={{ flex: 1 }}
              >
                {detailSheetItem.is_active === false ? (
                  <>
                    <CheckCircle2 size={13} color="#22C55E" />
                    <span>Resume Link</span>
                  </>
                ) : (
                  <>
                    <PauseCircle size={13} color="#EAB308" />
                    <span>Pause Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleDownloadQR(detailSheetItem)}
                className="btn-secondary"
                style={{ flex: 1 }}
              >
                <Download size={13} />
                <span>PNG (1024px)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                if (window.confirm(`Are you sure you want to delete "${detailSheetItem.title || detailSheetItem.slug}"?`)) {
                  await onDelete(detailSheetItem.id, detailSheetItem.slug);
                  handleCloseDetailSheet();
                }
              }}
              className="btn-destructive"
              style={{ width: '100%', minHeight: '36px' }}
            >
              <Trash2 size={14} />
              <span>Delete QR Code</span>
            </button>
          </div>
        </div>
      )}

      {/* Slide-Up Bottom Sheet: Help & Complete User Guide */}
      {helpModalOpen && (
        <div
          onClick={handleCloseHelpModal}
          className={`sheet-backdrop-animate ${isClosingHelp ? 'closing' : ''}`}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`sheet-card-animate custom-modal-scroll ${isClosingHelp ? 'closing' : ''}`}
            style={{
              width: '100%',
              maxWidth: '840px',
              maxHeight: '92vh',
              overflowY: 'auto',
              backgroundColor: '#111113',
              borderTopLeftRadius: '22px',
              borderTopRightRadius: '22px',
              border: '1px solid #27272A',
              borderBottom: 'none',
              padding: '14px 16px 24px 16px',
              boxShadow: '0 -24px 60px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              boxSizing: 'border-box',
            }}
          >
            {/* Mobile Drag Handle */}
            <div style={{ width: '38px', height: '4px', borderRadius: '999px', background: '#3F3F46', margin: '0 auto 12px auto', flexShrink: 0 }} />

            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                paddingBottom: '14px',
                borderBottom: '1px solid #1F1F24',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    background: 'rgba(34, 197, 94, 0.12)',
                    border: '1px solid rgba(34, 197, 94, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <HelpCircle size={18} color="#22C55E" />
                </div>
                <div>
                  <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                    QRWALLA Complete Help & User Guide
                  </h2>
                  <div style={{ fontSize: '11.5px', color: '#71717A', marginTop: '2px' }}>
                    Everything you need to create, manage, track, and print high-converting QR codes & smart deep links
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseHelpModal}
                style={{
                  background: '#1C1C21',
                  border: 'none',
                  color: '#A1A1AA',
                  borderRadius: '8px',
                  width: '32px',
                  height: '32px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* Category Filter Pills */}
            <div
              style={{
                display: 'flex',
                gap: '6px',
                overflowX: 'auto',
                paddingBottom: '12px',
                marginBottom: '16px',
                scrollbarWidth: 'none',
              }}
            >
              {[
                { id: 'all', label: 'All Guides' },
                { id: 'types', label: 'Static vs Dynamic' },
                { id: 'create', label: 'Creating & Styling' },
                { id: 'opener', label: 'Smart App Opener' },
                { id: 'analytics', label: 'Analytics & Tracking' },
                { id: 'printing', label: 'Printing Best Practices' },
                { id: 'faq', label: 'FAQ' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setHelpActiveCategory(cat.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    border: helpActiveCategory === cat.id ? '1px solid #22C55E' : '1px solid #27272A',
                    background: helpActiveCategory === cat.id ? 'rgba(34, 197, 94, 0.14)' : '#18181B',
                    color: helpActiveCategory === cat.id ? '#22C55E' : '#A1A1AA',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.16s ease',
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Guide Content Sections */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* 1. Static vs Dynamic QR Codes */}
              {(helpActiveCategory === 'all' || helpActiveCategory === 'types') && (
                <div style={{ background: '#16161A', border: '1px solid #27272A', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: 'rgba(34, 197, 94, 0.14)', color: '#22C55E', fontFamily: 'var(--font-mono)' }}>01</span>
                    <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                      Static vs Dynamic QR Codes: Which Should You Use?
                    </h3>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginTop: '12px' }}>
                    {/* Static Card */}
                    <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '10px', padding: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#94A3B8' }} />
                        <strong style={{ fontSize: '12.5px', color: '#F1F5F9' }}>Static QR Codes</strong>
                      </div>
                      <p style={{ fontSize: '11.5px', color: '#A1A1AA', lineHeight: 1.5, margin: '0 0 8px 0' }}>
                        Data (e.g. Wi-Fi password, plain text, direct link) is encoded directly into the black-and-white pixel pattern.
                      </p>
                      <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '11px', color: '#71717A', lineHeight: 1.6 }}>
                        <li><strong style={{ color: '#22C55E' }}>Never expires</strong> — works forever offline</li>
                        <li>No sign-up or server connection needed</li>
                        <li><span style={{ color: '#EF4444' }}>Cannot be edited</span> after printing</li>
                        <li>No scan count or location analytics</li>
                      </ul>
                    </div>

                    {/* Dynamic Card */}
                    <div style={{ background: '#111113', border: '1px solid rgba(34, 197, 94, 0.25)', borderRadius: '10px', padding: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22C55E' }} />
                        <strong style={{ fontSize: '12.5px', color: '#22C55E' }}>Dynamic QR Codes (Recommended)</strong>
                      </div>
                      <p style={{ fontSize: '11.5px', color: '#A1A1AA', lineHeight: 1.5, margin: '0 0 8px 0' }}>
                        Encodes a short link that redirects visitors to your real destination URL in milliseconds.
                      </p>
                      <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '11px', color: '#71717A', lineHeight: 1.6 }}>
                        <li><strong style={{ color: '#22C55E' }}>Change destination anytime</strong> without reprinting</li>
                        <li>Real-time scan counter, cities, countries & devices</li>
                        <li>24h hourly distribution charts & source attribution</li>
                        <li>Ability to pause or resume campaigns anytime</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Creating & Customizing Dynamic QR Codes */}
              {(helpActiveCategory === 'all' || helpActiveCategory === 'create') && (
                <div style={{ background: '#16161A', border: '1px solid #27272A', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.14)', color: '#38BDF8', fontFamily: 'var(--font-mono)' }}>02</span>
                    <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                      How to Create, Brand & Download Your QR Code
                    </h3>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px', fontSize: '12px', color: '#D4D4D8' }}>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                      <span style={{ background: '#27272A', color: '#FAFAFA', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0, marginTop: '1px' }}>1</span>
                      <div>
                        <strong>Click "+ Create"</strong> in the bottom navigation bar and select <strong>Dynamic QR</strong>.
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                      <span style={{ background: '#27272A', color: '#FAFAFA', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0, marginTop: '1px' }}>2</span>
                      <div>
                        <strong>Select Content Type</strong>: Website URL, WhatsApp (with optional pre-filled message), Email, Social handles, or Contact Cards.
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                      <span style={{ background: '#27272A', color: '#FAFAFA', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0, marginTop: '1px' }}>3</span>
                      <div>
                        <strong>Choose a Branded Slug</strong> (optional): You can let QRWALLA auto-generate a random 6-character short link, or type your own custom slug like <code style={{ color: '#22C55E', background: '#0F0F12', padding: '1px 5px', borderRadius: '4px' }}>/r/qr/menu</code>.
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                      <span style={{ background: '#27272A', color: '#FAFAFA', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0, marginTop: '1px' }}>4</span>
                      <div>
                        <strong>Customize Brand Design</strong>: Open QR Styling accordions to choose Colors (single or gradient), Eye styles (Square, Rounded, Leaf), Call-to-Action Frames ("SCAN ME"), and Center Brand Logos. The floating preview on the left updates live!
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                      <span style={{ background: '#27272A', color: '#FAFAFA', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0, marginTop: '1px' }}>5</span>
                      <div>
                        <strong>Download</strong>: Click <strong>Download PNG</strong> for digital sharing and web use, or <strong>Vector SVG</strong> for print-shop billboards, banners, and packaging.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Smart App Opener */}
              {(helpActiveCategory === 'all' || helpActiveCategory === 'opener') && (
                <div style={{ background: '#16161A', border: '1px solid #27272A', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.14)', color: '#EF4444', fontFamily: 'var(--font-mono)' }}>03</span>
                    <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                      Smart App Opener: Direct Native App Deep-Linking
                    </h3>
                  </div>

                  <p style={{ fontSize: '12px', color: '#D4D4D8', lineHeight: 1.5, margin: '0 0 10px 0' }}>
                    When visitors click standard links on Instagram, TikTok, or Twitter, they get stuck in an in-app browser where they are logged out. Over 80% never subscribe or like because signing in is too tedious.
                  </p>

                  <div style={{ background: '#111113', border: '1px solid #222226', borderRadius: '10px', padding: '12px', marginBottom: '10px' }}>
                    <strong style={{ fontSize: '12px', color: '#22C55E' }}>How QRWALLA App Opener Works:</strong>
                    <ol style={{ margin: '6px 0 0 0', paddingLeft: '18px', fontSize: '11.5px', color: '#A1A1AA', lineHeight: 1.6 }}>
                      <li>Click <strong>+ Create</strong> and select the <strong>App Opener</strong> tab.</li>
                      <li>Paste your YouTube video, channel, Instagram reel, or Spotify song URL.</li>
                      <li>QRWALLA detects the platform and generates a smart bypass link.</li>
                      <li>Click <strong>Copy Opener Link</strong> (no QR needed!).</li>
                      <li>Paste into your Instagram Bio, TikTok Bio, or YouTube video description. When a user taps it, their phone immediately opens the native YouTube or Instagram app where they are already logged in!</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* 4. Updating Destinations & Managing QRs */}
              {(helpActiveCategory === 'all' || helpActiveCategory === 'types' || helpActiveCategory === 'create') && (
                <div style={{ background: '#16161A', border: '1px solid #27272A', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: 'rgba(168, 85, 247, 0.14)', color: '#A855F7', fontFamily: 'var(--font-mono)' }}>04</span>
                    <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                      Updating Destination URLs Without Reprinting
                    </h3>
                  </div>

                  <p style={{ fontSize: '12px', color: '#D4D4D8', lineHeight: 1.5, margin: '0 0 10px 0' }}>
                    Already printed 5,000 menus, business cards, or event posters and need to change the destination? No problem!
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11.5px', color: '#A1A1AA' }}>
                    <div>
                      1. Open <strong>Workspace</strong> tab in the dock.
                    </div>
                    <div>
                      2. Locate your QR code and click <strong>Edit</strong> (pencil icon).
                    </div>
                    <div>
                      3. Enter your new URL in the <strong>Target Destination URL</strong> field.
                    </div>
                    <div>
                      4. Click <strong>Save Changes</strong>. Your printed QR code immediately redirects to the new link.
                    </div>
                    <div style={{ color: '#EAB308', marginTop: '4px' }}>
                      💡 Tip: Click <strong>Pause Link</strong> anytime to temporarily disable traffic. Scanners will see a clean paused notice until you resume.
                    </div>
                  </div>
                </div>
              )}

              {/* 5. Analytics & Tracking */}
              {(helpActiveCategory === 'all' || helpActiveCategory === 'analytics') && (
                <div style={{ background: '#16161A', border: '1px solid #27272A', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: 'rgba(34, 197, 94, 0.14)', color: '#22C55E', fontFamily: 'var(--font-mono)' }}>05</span>
                    <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                      Understanding Your Scan Analytics & Geolocation
                    </h3>
                  </div>

                  <p style={{ fontSize: '12px', color: '#D4D4D8', lineHeight: 1.5, margin: '0 0 10px 0' }}>
                    Click <strong>Analytics</strong> in the dock to inspect real-time visitor logs and scan traffic attribution:
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', fontSize: '11.5px' }}>
                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#22C55E' }}>Hourly 24h Distribution:</strong>
                      <div style={{ color: '#71717A', marginTop: '3px' }}>
                        Shows exactly which hours (12 AM to 12 AM) your QR is scanned most.
                      </div>
                    </div>

                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#38BDF8' }}>Device Attribution:</strong>
                      <div style={{ color: '#71717A', marginTop: '3px' }}>
                        Breakdown across iPhone (iOS), Android, Windows PC, and Mac scanners.
                      </div>
                    </div>

                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#F59E0B' }}>City & Country Geolocation:</strong>
                      <div style={{ color: '#71717A', marginTop: '3px' }}>
                        Interactive country rankings and real-time city logs for each scan event.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 6. Printing Best Practices */}
              {(helpActiveCategory === 'all' || helpActiveCategory === 'printing') && (
                <div style={{ background: '#16161A', border: '1px solid #27272A', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: 'rgba(234, 179, 8, 0.14)', color: '#EAB308', fontFamily: 'var(--font-mono)' }}>06</span>
                    <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                      Printing Guidelines & Scannability Rules
                    </h3>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px', fontSize: '11.5px', color: '#D4D4D8' }}>
                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#FAFAFA' }}>Minimum Size Rules:</strong>
                      <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px', color: '#A1A1AA', lineHeight: 1.5 }}>
                        <li>Business Cards & Menus: min <strong>2 x 2 cm</strong> (0.8 x 0.8 in)</li>
                        <li>Posters & Flyers: min <strong>5 x 5 cm</strong> (2 x 2 in)</li>
                        <li>Billboards: Scan distance ÷ 10 = QR width</li>
                      </ul>
                    </div>

                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#FAFAFA' }}>Optical Contrast & Quiet Zone:</strong>
                      <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px', color: '#A1A1AA', lineHeight: 1.5 }}>
                        <li>Always keep a dark pattern on light background.</li>
                        <li>Leave a clean margin ("quiet zone") around all 4 edges.</li>
                        <li>Use Error Correction 'H' (High) if placing logos in center.</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* 7. FAQ */}
              {(helpActiveCategory === 'all' || helpActiveCategory === 'faq') && (
                <div style={{ background: '#16161A', border: '1px solid #27272A', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: 'rgba(148, 163, 184, 0.14)', color: '#94A3B8', fontFamily: 'var(--font-mono)' }}>07</span>
                    <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: '#FAFAFA' }}>
                      Frequently Asked Questions (FAQ)
                    </h3>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '11.5px', color: '#A1A1AA' }}>
                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#FAFAFA' }}>Q: Do my QR codes ever expire?</strong>
                      <p style={{ margin: '3px 0 0 0', color: '#A1A1AA', lineHeight: 1.4 }}>
                        No. Static QR codes never expire because data is hardcoded into the image. Dynamic QR codes remain active indefinitely in your QRWALLA account.
                      </p>
                    </div>

                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#FAFAFA' }}>Q: Why didn't my test scan on my own PC show up in Analytics?</strong>
                      <p style={{ margin: '3px 0 0 0', color: '#A1A1AA', lineHeight: 1.4 }}>
                        To keep your business metrics clean and 100% accurate, scans originating from localhost and developers are automatically filtered out. Scan with your mobile phone to see instant real-time logs.
                      </p>
                    </div>

                    <div style={{ background: '#111113', padding: '10px 12px', borderRadius: '8px', border: '1px solid #222226' }}>
                      <strong style={{ color: '#FAFAFA' }}>Q: Can I download vector format for high-end graphic design?</strong>
                      <p style={{ margin: '3px 0 0 0', color: '#A1A1AA', lineHeight: 1.4 }}>
                        Yes! In the QR preview panel, click <strong>Vector SVG</strong> to download the mathematical vector representation for Adobe Illustrator, Canva, CorelDRAW, and professional printing.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                marginTop: '20px',
                paddingTop: '14px',
                borderTop: '1px solid #1F1F24',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '11px', color: '#71717A' }}>
                Need extra assistance? You can reach our team anytime at{' '}
                <a href="mailto:contact@qrwalla.in" style={{ color: '#22C55E', textDecoration: 'none' }}>
                  contact@qrwalla.in
                </a>
              </div>
              <button
                type="button"
                onClick={handleCloseHelpModal}
                className="btn-primary"
                style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '8px' }}
              >
                Close Guide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Navigation Bar Dock: Smooth Whole-Bar Zoom In & Zoom Out */}
      <nav
        aria-label="Dashboard bottom navigation"
        className="dock-nav-bar"
      >
        {/* Tab 1: Workspace */}
        <button
          type="button"
          onClick={() => handleTabChange('workspace')}
          className={`dock-tab-btn ${activeNav === 'workspace' ? 'active' : ''}`}
          title="Workspace • QR Code Management"
        >
          <QrCode size={14} />
          <span>Workspace</span>
        </button>

        {/* Tab 2: Analytics */}
        <button
          type="button"
          onClick={() => handleTabChange('analytics')}
          className={`dock-tab-btn ${activeNav === 'analytics' ? 'active' : ''}`}
          title="Open Analytics"
        >
          <BarChart3 size={14} />
          <span>Analytics</span>
        </button>

        {/* Action: Create Dynamic QR */}
        <button
          type="button"
          onClick={() => handleOpenCreateSheet('dynamic')}
          className="dock-create-btn"
          title="Create New QR Code"
        >
          <Plus size={14} />
          <span>Create</span>
        </button>


        {/* Profile Avatar in Dock: Clicking shows email and logout option */}
        <button
          type="button"
          onClick={() => {
            setProfileMenuAnchor('dock');
            setProfileMenuOpen((prev) => (profileMenuAnchor === 'dock' ? !prev : true));
          }}
          className="dock-avatar-btn"
          title={user?.email ? `${user.email} • Click for Account & Logout` : 'Account & Logout'}
        >
          {userInitial}
          <span
            style={{
              position: 'absolute',
              bottom: '0px',
              right: '0px',
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: '#22C55E',
              border: '1.5px solid #080808',
            }}
          />
        </button>
      </nav>
    </div>
  );
}
