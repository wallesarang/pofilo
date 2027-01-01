// URL suffix routing & persistent localStorage draft helpers for Whape Workspace
// Ensures refreshing never loses the active section, open workflow, canvas positions, or typed text.

export const ALLOWED_WS_TABS = [
  'home',
  'automations',
  'ai',
  'store',
  'setup',
  'connectors',
  'crm',
  'broadcast',
  'team',
  'community',
  'device',
  'telegram',
  'calling',
  'api',
  'account',
  'upcoming'
];

export const REVIEW_WS_TABS = ['telegram'];

function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function getStoredUserId() {
  try {
    const cached = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
    if (cached) {
      const u = JSON.parse(cached);
      return u?.id || u?.email || '';
    }
  } catch { }
  return '';
}

export function lastTabStorageKey(userId) {
  const safe = String(userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `wh_ws_last_route_v2_${safe}`;
}

export function parseWorkspaceLocation(pathname = '', search = '', isReviewMode = false) {
  const allowed = isReviewMode ? REVIEW_WS_TABS : ALLOWED_WS_TABS;
  const fallbackTab = isReviewMode ? 'telegram' : 'home';

  const parts = String(pathname || '')
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);

  // Format: /workspace/:userId/:tab/:subId?
  // Or:     /workspace/:tab/:subId? (when :tab is a known tab name)
  if (parts[0]?.toLowerCase() === 'workspace') {
    if (parts.length >= 3) {
      const candidateTab = safeDecode(parts[2]).toLowerCase();
      if (allowed.includes(candidateTab)) {
        const subId = parts[3] ? safeDecode(parts[3]) : '';
        return { tab: candidateTab, subId, fromUrl: true };
      }
    }
    if (parts.length >= 2) {
      const candidateTab = safeDecode(parts[1]).toLowerCase();
      if (allowed.includes(candidateTab)) {
        const subId = parts[2] ? safeDecode(parts[2]) : '';
        return { tab: candidateTab, subId, fromUrl: true };
      }
    }
  }

  // Legacy query string support: ?tab=automations&flow=auto_123
  try {
    const qs = new URLSearchParams(search || '');
    const qTab = (qs.get('tab') || '').toLowerCase();
    const qFlow = qs.get('flow') || '';
    if (qTab && allowed.includes(qTab)) {
      return { tab: qTab, subId: qFlow, fromUrl: true };
    }
  } catch { }

  // Restore last route from localStorage if user landed on bare /workspace/:userId
  try {
    const uid = getStoredUserId();
    if (uid) {
      const raw = localStorage.getItem(lastTabStorageKey(uid));
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.tab && allowed.includes(saved.tab)) {
          return { tab: saved.tab, subId: saved.subId || '', fromUrl: false };
        }
      }
    }
  } catch { }

  return { tab: fallbackTab, subId: '', fromUrl: false };
}

export function buildWorkspacePath(userId, tab = 'home', subId = '') {
  const safeTab = ALLOWED_WS_TABS.includes(tab) ? tab : 'home';
  const uid = String(userId || '').trim();
  const base = uid ? `/workspace/${encodeURIComponent(uid)}` : '/workspace';
  const withTab = `${base}/${encodeURIComponent(safeTab)}`;
  if (subId) {
    return `${withTab}/${encodeURIComponent(subId)}`;
  }
  return withTab;
}

export function syncWorkspaceUrl(userId, tab, subId = '', { replace = false } = {}) {
  if (typeof window === 'undefined') return;
  const uid = userId || getStoredUserId();
  try {
    if (uid) {
      localStorage.setItem(lastTabStorageKey(uid), JSON.stringify({ tab, subId: subId || '' }));
    }
  } catch { }

  const targetPath = buildWorkspacePath(uid, tab, subId);
  const currentFull = window.location.pathname + window.location.search;
  if (currentFull !== targetPath) {
    const fn = replace ? window.history.replaceState : window.history.pushState;
    fn.call(window.history, { tab: 'workspace', wsSubTab: tab, wsSubId: subId || '' }, '', targetPath);
  }
}

export function loadDraftStorage(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveDraftStorage(key, value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch { }
}

export function clearDraftStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch { }
}
