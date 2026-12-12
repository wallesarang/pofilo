'use client';
import { useEffect, useState } from 'react';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Subscribe to the shared Admin WSS live visitor stream (zero Vercel polling).
 */
export function useLiveVisitorStream(onVisitor) {
  const [wssStatus, setWssStatus] = useState(() =>
    typeof window !== 'undefined' && window.__adminWssStatus ? window.__adminWssStatus : 'connecting'
  );

  useEffect(() => {
    const handleVisitor = (event) => {
      if (event?.detail && typeof onVisitor === 'function') {
        onVisitor(event.detail);
      }
    };

    const handleStatus = (event) => {
      if (event?.detail) {
        setWssStatus(event.detail);
      }
    };

    window.addEventListener('admin:live-visitor', handleVisitor);
    window.addEventListener('admin:wss-status', handleStatus);
    return () => {
      window.removeEventListener('admin:live-visitor', handleVisitor);
      window.removeEventListener('admin:wss-status', handleStatus);
    };
  }, [onVisitor]);

  return { wssStatus };
}

/**
 * Merge an incoming WSS visitor event directly into `/api/analytics/stats` state
 * so dashboards update instantaneously without re-querying Vercel serverless functions.
 */
export function mergeLiveVisitIntoStats(prev, visitor, siteFilter = 'portfolio') {
  if (!prev || !visitor || visitor.isTest) return prev;

  const visitSite = visitor.site || 'portfolio';
  const isQr = visitSite === 'qrwalla';

  // Update QRWALLA cross-counter on main portfolio dashboard even if visit is for QRWALLA
  if (siteFilter === 'portfolio' && isQr) {
    return {
      ...prev,
      qrwallaTotalVisits: (prev.qrwallaTotalVisits || 0) + 1,
      qrwallaTodayVisits: (prev.qrwallaTodayVisits || 0) + 1,
      combinedTotalVisits: (prev.combinedTotalVisits || 0) + 1,
    };
  }

  // Only merge into site-specific tables when site matches
  if (siteFilter !== 'all' && visitSite !== siteFilter) {
    return prev;
  }

  const createdIso = visitor.created_at || new Date().toISOString();
  const istIso = new Date(new Date(createdIso).getTime() + IST_OFFSET_MS).toISOString();
  const hourBucket = `${istIso.slice(11, 13)}:00`;
  const dayBucket = istIso.split('T')[0];
  const monthBucket = istIso.slice(0, 7);

  const bumpSeries = (list, key) =>
    Array.isArray(list)
      ? list.map((item) => (item._id === key ? { ...item, count: (item.count || 0) + 1 } : item))
      : list;

  // Visits by page
  const pageKey = visitor.page || '/';
  const nextPages = [...(prev.visitsByPage || [])];
  const pIdx = nextPages.findIndex((p) => p._id === pageKey);
  if (pIdx >= 0) nextPages[pIdx] = { ...nextPages[pIdx], count: nextPages[pIdx].count + 1 };
  else nextPages.push({ _id: pageKey, count: 1 });
  nextPages.sort((a, b) => b.count - a.count);

  // Visits by source
  const sourceKey = visitor.source || 'Direct';
  const nextSources = [...(prev.visitsBySource || [])];
  const sIdx = nextSources.findIndex((s) => s.source === sourceKey);
  if (sIdx >= 0) nextSources[sIdx] = { ...nextSources[sIdx], count: nextSources[sIdx].count + 1 };
  else nextSources.push({ source: sourceKey, count: 1 });

  // Visits by country
  const countryKey = String(visitor.country || '').trim().toUpperCase();
  const nextCountries = [...(prev.visitsByCountry || [])];
  if (countryKey && countryKey !== 'DEV' && countryKey !== 'LOCALHOST') {
    const cIdx = nextCountries.findIndex((c) => c.country === countryKey);
    if (cIdx >= 0) nextCountries[cIdx] = { ...nextCountries[cIdx], count: nextCountries[cIdx].count + 1 };
    else nextCountries.push({ country: countryKey, count: 1 });
    nextCountries.sort((a, b) => b.count - a.count);
  }

  // Visits by continent
  const continentKey = visitor.continent || '';
  const nextContinents = [...(prev.visitsByContinent || [])];
  if (continentKey && continentKey !== 'Localhost' && continentKey !== 'Dev') {
    const ctIdx = nextContinents.findIndex((c) => c.continent === continentKey);
    if (ctIdx >= 0) nextContinents[ctIdx] = { ...nextContinents[ctIdx], count: nextContinents[ctIdx].count + 1 };
    else nextContinents.push({ continent: continentKey, count: 1 });
    nextContinents.sort((a, b) => b.count - a.count);
  }

  const visitRow = {
    id: visitor.id,
    page: pageKey,
    referrer: visitor.referrer || '',
    source: sourceKey,
    useragent: visitor.useragent || '',
    ip: visitor.ip || '',
    country: visitor.country || '',
    city: visitor.city || '',
    continent: continentKey,
    created_at: createdIso,
    createdAt: createdIso,
  };

  return {
    ...prev,
    totalVisits: (prev.totalVisits || 0) + 1,
    todayVisits: (prev.todayVisits || 0) + 1,
    totalLogs: (prev.totalLogs || 0) + 1,
    combinedTotalVisits: (prev.combinedTotalVisits || 0) + 1,
    recentVisits: [visitRow, ...(prev.recentVisits || [])].slice(0, 50),
    visitsPerHourToday: bumpSeries(prev.visitsPerHourToday, hourBucket),
    visitsPerDay: bumpSeries(prev.visitsPerDay, dayBucket),
    visitsPerDay30: bumpSeries(prev.visitsPerDay30, dayBucket),
    visitsPerMonth6: bumpSeries(prev.visitsPerMonth6, monthBucket),
    visitsPerMonth12: bumpSeries(prev.visitsPerMonth12, monthBucket),
    visitsByPage: nextPages,
    visitsBySource: nextSources,
    visitsByCountry: nextCountries.slice(0, 15),
    visitsByContinent: nextContinents,
  };
}
