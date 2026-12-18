import React, { useState, useEffect } from 'react';
import { api } from './api';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import StatsAndQuota from './components/StatsAndQuota';
import ApiKeysManager from './components/ApiKeysManager';
import MessageLogs from './components/MessageLogs';
import PricingSection from './components/PricingSection';
import UpcomingFeaturesSection from './components/UpcomingFeaturesSection';
import ApiDocs from './components/ApiDocs';
import AuthModal from './components/AuthModal';
import GenerateKeyModal from './components/GenerateKeyModal';
import DeviceConnectSection from './components/DeviceConnectSection';
import UpgradePlanModal from './components/UpgradePlanModal';
import NpmSdkSection from './components/NpmSdkSection';
import BlogSection from './components/BlogSection';
import MessageTemplatesDemo from './components/MessageTemplatesDemo';
import AntiBanTemplates from './components/AntiBanTemplates';
import ContactPage from './components/ContactPage';
import { LoginPage } from './components/ui/sign-in-page';
import WorkspaceHome from './components/workspace/WorkspaceHome';
import AutomationsView from './components/workspace/AutomationsView';
import CrmChatsView from './components/workspace/CrmChatsView';
import BroadcastView from './components/workspace/BroadcastView';
import TeamView from './components/workspace/TeamView';
import CommunityView from './components/workspace/CommunityView';
import DeveloperHubView from './components/workspace/DeveloperHubView';
import AiSettingsView from './components/workspace/AiSettingsView';
import {
  fetchWorkspaceOverview,
  loadLocalWorkspace,
  getDefaultWorkspace
} from './lib/workspaceApi';
import {
  Key,
  Send,
  Clock,
  Activity,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
  ArrowLeft,
  LogOut,
  Lock,
  BookOpen,
  AlertTriangle,
  ArrowRight,
  Package,
  Smartphone,
  Menu,
  X,
  Search,
  ExternalLink,
  ChevronRight,
  Terminal,
  CheckCircle2,
  Home,
  Zap,
  MessageSquare,
  Radio,
  Users,
  Globe,
  Code2,
  PanelLeftClose,
  PanelLeftOpen,
  Bot
} from 'lucide-react';

export default function App() {
  // Sync initial tab with window.location.pathname
  const getInitialTab = () => {
    // 1. Purge legacy dummy emails if any
    try {
      const cached = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
      if (cached) {
        const u = JSON.parse(cached);
        if (!u.email || u.email.includes('@dev.whape') || !u.email.includes('@')) {
          localStorage.removeItem('wh_user');
          sessionStorage.removeItem('wh_user');
          localStorage.removeItem('wh_token');
          sessionStorage.removeItem('wh_token');
        }
      }
    } catch { }

    const path = window.location.pathname.toLowerCase();
    if (path === '/workspace' || path.startsWith('/workspace')) {
      try {
        const cached = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
        if (!cached) {
          if (typeof window !== 'undefined' && window.history?.replaceState) {
            window.history.replaceState({ tab: 'login' }, '', '/login');
          }
          return 'login';
        }
      } catch {
        return 'login';
      }
      return 'workspace';
    }
    if (path === '/docs' || path.startsWith('/docs')) return 'docs';
    if (path === '/templates' || path.startsWith('/templates')) return 'templates';
    if (path === '/contact' || path.startsWith('/contact')) return 'contact';
    if (path === '/blog' || path.startsWith('/blog')) return 'blog';
    if (path === '/login' || path.startsWith('/login')) return 'login';
    if (path === '/signup' || path.startsWith('/signup')) return 'signup';
    return 'home';
  };

  const [activeTab, setActiveTabState] = useState(getInitialTab);
  const [wsSubTab, setWsSubTab] = useState('home'); // 'home', 'automations', 'crm', 'broadcast', 'team', 'community', 'device', 'api', 'upcoming'
  const [apiConvertDraft, setApiConvertDraft] = useState(null);
  const [workspaceData, setWorkspaceData] = useState(() => {
    try {
      const cached = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
      const u = cached ? JSON.parse(cached) : null;
      return u ? loadLocalWorkspace(u.id || u.email) : getDefaultWorkspace('guest');
    } catch {
      return getDefaultWorkspace('guest');
    }
  });
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isGenKeyOpen, setIsGenKeyOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [selectedUpgradePlan, setSelectedUpgradePlan] = useState('basic');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('wh_sidebar_collapsed') === '1'; } catch { return false; }
  });
  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('wh_sidebar_collapsed', next ? '1' : '0'); } catch { }
      return next;
    });
  };
  const [authInitialTab, setAuthInitialTab] = useState('login');

  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
      if (cached) {
        const u = JSON.parse(cached);
        if (u && u.email && !u.email.includes('@dev.whape') && (u.id || u.email)) {
          return u;
        }
      }
    } catch { }
    return null;
  });

  // Navigate tab and sync URL with /workspace/:userId
  const navigateTab = (tab, explicitUser) => {
    let currentUser = explicitUser !== undefined ? explicitUser : user;
    if (!currentUser) {
      try {
        const cached = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
        if (cached) currentUser = JSON.parse(cached);
      } catch { }
    }
    let nextTab = tab;
    if (nextTab === 'workspace' && !currentUser) {
      nextTab = 'login';
    }
    setActiveTabState(nextTab);
    let targetPath = nextTab === 'home' ? '/' : `/${nextTab}`;
    if (nextTab === 'workspace') {
      const uId = currentUser?.id || currentUser?.email;
      if (uId) {
        targetPath = `/workspace/${encodeURIComponent(uId)}`;
      }
    }
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ tab: nextTab }, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Browser back/forward navigation support
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      if (path === '/workspace' || path.startsWith('/workspace')) {
        let hasAuth = false;
        try {
          const token = localStorage.getItem('wh_token') || sessionStorage.getItem('wh_token');
          const uStr = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
          hasAuth = Boolean(token && uStr);
        } catch { }
        if (!hasAuth) {
          setActiveTabState('login');
          window.history.replaceState({ tab: 'login' }, '', '/login');
        } else {
          setActiveTabState('workspace');
        }
      } else if (path === '/docs' || path.startsWith('/docs')) {
        setActiveTabState('docs');
      } else if (path === '/templates' || path.startsWith('/templates')) {
        setActiveTabState('templates');
      } else if (path === '/contact' || path.startsWith('/contact')) {
        setActiveTabState('contact');
      } else if (path === '/blog' || path.startsWith('/blog')) {
        setActiveTabState('blog');
      } else if (path === '/login' || path.startsWith('/login')) {
        setActiveTabState('login');
      } else if (path === '/signup' || path.startsWith('/signup')) {
        setActiveTabState('signup');
      } else {
        setActiveTabState('home');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Route guard: keep authenticated user in workspace & redirect unauthenticated away
  useEffect(() => {
    const path = window.location.pathname.toLowerCase();
    let cachedUser = null;
    try {
      const c = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
      if (c) cachedUser = JSON.parse(c);
    } catch { }
    const effectiveUser = user || cachedUser;

    if (!effectiveUser) {
      if (path.startsWith('/workspace') || activeTab === 'workspace') {
        setActiveTabState('login');
        if (window.location.pathname !== '/login') {
          window.history.replaceState({ tab: 'login' }, '', '/login');
        }
      }
    } else {
      if (!user && cachedUser) {
        setUser(cachedUser);
      }
      if (path === '/login' || path === '/signup' || activeTab === 'login' || activeTab === 'signup') {
        setActiveTabState('workspace');
        const myId = effectiveUser.id || effectiveUser.email;
        const targetPath = myId ? `/workspace/${encodeURIComponent(myId)}` : '/workspace';
        if (window.location.pathname !== targetPath) {
          window.history.replaceState({ tab: 'workspace' }, '', targetPath);
        }
      }
    }
  }, [user, activeTab]);

  // Live Visitor Telemetry (records directly to 5araang.in Analytics + WSS, with VPS fallback)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hostname = (window.location.hostname || '').toLowerCase();
    const isLocalHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '0.0.0.0' ||
      hostname.endsWith('.local') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);

    if (isLocalHost) return;

    let sid = sessionStorage.getItem('wh_v_sid');
    if (!sid) {
      sid = 'vis_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
      sessionStorage.setItem('wh_v_sid', sid);
    }

    const rawPath = window.location.pathname || `/${activeTab}`;
    const cleanPath = rawPath.startsWith('/') ? rawPath : '/' + rawPath;
    const pageTag = `whape.5araang.in${cleanPath}`;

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

    let recordedViaPortfolio = false;

    const recordPortfolioVisit = async () => {
      // Deduplicate identical page hits within 4s (prevents React StrictMode double-fire)
      try {
        const lastKey = sessionStorage.getItem('wh_last_visit_key');
        const lastTs = Number(sessionStorage.getItem('wh_last_visit_ts') || '0');
        if (lastKey === pageTag && Date.now() - lastTs < 4000) {
          recordedViaPortfolio = true;
          return;
        }
        sessionStorage.setItem('wh_last_visit_key', pageTag);
        sessionStorage.setItem('wh_last_visit_ts', String(Date.now()));
      } catch {}

      const params = new URLSearchParams(window.location.search);
      const sourceParam = params.get('utm_source') || params.get('source') || '';
      const gpu = getGPU();
      let deviceModel = '';
      try {
        if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
          const uaData = await navigator.userAgentData.getHighEntropyValues(['model']);
          deviceModel = uaData?.model || '';
        }
      } catch {}

      const portfolioApiUrl =
        import.meta.env.VITE_PORTFOLIO_API_URL || 'https://www.5araang.in/api/analytics/visit';

      try {
        const res = await fetch(portfolioApiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            site: 'whape',
            page: pageTag,
            referrer: document.referrer || '',
            source: sourceParam,
            deviceModel,
            gpu,
            search: window.location.search || '',
          }),
          signal: AbortSignal.timeout(3500),
        });
        if (res.ok) {
          recordedViaPortfolio = true;
        }
      } catch {
        recordedViaPortfolio = false;
      }
    };

    const sendVpsPing = async (skipDbInsert = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await api('/api/admin/whape/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: sid,
            page: pageTag,
            referrer: document.referrer || 'Direct',
            userAgent: navigator.userAgent,
            skipDbInsert,
          }),
        });
      } catch { /* silent */ }
    };

    let cancelled = false;
    recordPortfolioVisit().finally(() => {
      if (!cancelled) {
        // If 5araang.in recorded it, skip duplicate DB insert on VPS; otherwise VPS inserts directly into Supabase
        sendVpsPing(recordedViaPortfolio);
      }
    });

    const interval = setInterval(() => sendVpsPing(true), 60000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeTab]);

  // SessionStorage cached stats, keys, and logs for instant refresh loading
  const [stats, setStats] = useState(() => {
    try {
      const cached = sessionStorage.getItem('wh_stats');
      if (!cached) return null;
      const parsed = JSON.parse(cached);
      const uStr = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
      const u = uStr ? JSON.parse(uStr) : null;
      if (u?.email && parsed?.profile?.email && parsed.profile.email.toLowerCase() !== u.email.toLowerCase()) {
        sessionStorage.removeItem('wh_stats');
        return null;
      }
      return parsed;
    } catch { return null; }
  });
  const [keys, setKeys] = useState(() => {
    try {
      const cached = sessionStorage.getItem('wh_keys');
      return cached ? JSON.parse(cached) : [];
    } catch { return []; }
  });
  const [logs, setLogs] = useState(() => {
    try {
      const cached = sessionStorage.getItem('wh_logs');
      return cached ? JSON.parse(cached) : [];
    } catch { return []; }
  });
  const [loadingStats, setLoadingStats] = useState(() => {
    try { return !sessionStorage.getItem('wh_stats'); } catch { return true; }
  });
  const [loadingKeys, setLoadingKeys] = useState(() => {
    try { return !sessionStorage.getItem('wh_keys'); } catch { return true; }
  });
  const [loadingLogs, setLoadingLogs] = useState(() => {
    try { return !sessionStorage.getItem('wh_logs'); } catch { return true; }
  });

  const fetchData = async () => {
    if (!user?.id && !user?.email) {
      setStats(null);
      setKeys([]);
      setLogs([]);
      setLoadingStats(false);
      setLoadingKeys(false);
      setLoadingLogs(false);
      return;
    }

    if (!stats) setLoadingStats(true);
    if (!keys || keys.length === 0) setLoadingKeys(true);
    if (!logs || logs.length === 0) setLoadingLogs(true);

    const headers = {
      ...(user?.id ? { 'x-user-id': user.id } : {}),
      ...(user?.email ? { 'x-user-email': user.email } : {})
    };

    // Ensure profile is synced into Supabase SQL and local_db.json
    try {
      api('/api/user/profile', { headers }).catch(() => { });
    } catch { }

    try {
      const r = await api('/api/user/stats', { headers });
      if (r.status === 401) {
        try {
          localStorage.removeItem('wh_token');
          sessionStorage.removeItem('wh_token');
          localStorage.removeItem('wh_user');
          sessionStorage.removeItem('wh_user');
          sessionStorage.removeItem('wh_stats');
        } catch { }
        setUser(null);
        setActiveTabState('login');
        showToast('Session updated. Please sign in again.');
        return;
      }
      const d = await r.json();
      if (d.success) {
        setStats(d);
        try {
          sessionStorage.setItem('wh_stats', JSON.stringify(d));
        } catch { }
        if (d.profile?.plan && user && user.plan !== d.profile.plan) {
          const updatedUser = { ...user, plan: d.profile.plan };
          setUser(updatedUser);
          localStorage.setItem('wh_user', JSON.stringify(updatedUser));
          sessionStorage.setItem('wh_user', JSON.stringify(updatedUser));
        }
      }
    } catch (e) { /* silent */ } finally { setLoadingStats(false); }

    try {
      const r = await api('/api/user/keys', { headers });
      const d = await r.json();
      if (d.success) {
        setKeys(d.keys || []);
        try {
          sessionStorage.setItem('wh_keys', JSON.stringify(d.keys || []));
        } catch { }
      }
    } catch (e) { /* silent */ } finally { setLoadingKeys(false); }

    try {
      const r = await api('/api/user/logs', { headers });
      const d = await r.json();
      if (d.success) {
        setLogs(d.logs || []);
        try {
          sessionStorage.setItem('wh_logs', JSON.stringify(d.logs || []));
        } catch { }
      }
    } catch (e) { /* silent */ } finally { setLoadingLogs(false); }
  };

  useEffect(() => {
    fetchData();
    if (!user?.id && !user?.email) return;
    const uid = user.id || user.email;
    setWorkspaceData(loadLocalWorkspace(uid));
    fetchWorkspaceOverview(uid).then((ov) => {
      if (ov) setWorkspaceData(ov);
    });
    const onFocus = () => {
      fetchData();
      fetchWorkspaceOverview(uid).then((ov) => {
        if (ov) setWorkspaceData(ov);
      });
    };
    window.addEventListener('focus', onFocus);
    const timer = setInterval(() => {
      fetchData();
      fetchWorkspaceOverview(uid).then((ov) => {
        if (ov) setWorkspaceData(ov);
      });
    }, 8000);
    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(timer);
    };
  }, [user]);

  const handleOpenConvertToApi = (draft) => {
    setApiConvertDraft(draft || null);
    setWsSubTab('api');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateKey = async (name, allowed_domains = '*') => {
    try {
      const res = await api('/api/user/keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({ name: name?.trim() || 'Production Key', allowed_domains })
      });
      const data = await res.json();
      if (data.success) {
        if (data.apiKey && data.keyRecord?.id) {
          try {
            const cache = JSON.parse(localStorage.getItem('wh_key_cache') || '{}');
            cache[data.keyRecord.id] = data.apiKey;
            localStorage.setItem('wh_key_cache', JSON.stringify(cache));
          } catch { }
        }
        fetchData();
        showToast('API key generated successfully.');
        return data;
      }
    } catch (e) {
      showToast('Error creating key.');
    }
  };

  const handleUpdateKey = async (id, updates) => {
    try {
      const res = await api(`/api/user/keys/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (data.success) {
        fetchData();
        showToast('API key origin updated.');
        return true;
      }
    } catch {
      showToast('Error updating API key.');
    }
    return false;
  };

  const handleRevokeKey = async (id) => {
    if (!confirm('Revoke this key? All requests using it will stop working immediately.')) return;
    setKeys(prev => prev.filter(k => k.id !== id));
    try {
      await api(`/api/user/keys/${id}`, {
        method: 'DELETE',
        headers: user?.id ? { 'x-user-id': user.id } : {}
      });
      fetchData();
      showToast('Key revoked.');
    } catch (e) { showToast('Error revoking key.'); }
  };

  const handleAuthSuccess = (u, token) => {
    setStats(null);
    setKeys([]);
    setLogs([]);
    setUser(u);
    try {
      sessionStorage.removeItem('wh_stats');
      sessionStorage.removeItem('wh_keys');
      sessionStorage.removeItem('wh_logs');
      localStorage.setItem('wh_user', JSON.stringify(u));
      sessionStorage.setItem('wh_user', JSON.stringify(u));
      if (token) {
        localStorage.setItem('wh_token', token);
        sessionStorage.setItem('wh_token', token);
      }
    } catch { }
    showToast(`Welcome back, ${u.email || 'developer'}!`);
    navigateTab('workspace', u);
  };

  const handleSignOut = () => {
    try {
      localStorage.removeItem('wh_token');
      sessionStorage.removeItem('wh_token');
      localStorage.removeItem('wh_user');
      sessionStorage.removeItem('wh_user');
      sessionStorage.removeItem('wh_stats');
      sessionStorage.removeItem('wh_keys');
      sessionStorage.removeItem('wh_logs');
      if (user?.id) sessionStorage.removeItem(`wh_device_status_${user.id}`);
      if (user?.email) sessionStorage.removeItem(`wh_device_status_${user.email}`);
      sessionStorage.removeItem('wh_device_status');
    } catch { }
    setUser(null);
    setStats(null);
    setKeys([]);
    setLogs([]);
    showToast('Signed out.');
    navigateTab('home');
  };

  // Listen for unauthorized 401 events dispatched from api.js
  useEffect(() => {
    const handleUnauthorized = () => {
      try {
        const cached = localStorage.getItem('wh_user');
        if (cached) return; // preserve session if user record exists
      } catch { }
      setUser(null);
      setStats(null);
      setKeys([]);
      setLogs([]);
      setActiveTabState('login');
      if (window.location.pathname !== '/login') {
        window.history.replaceState({ tab: 'login' }, '', '/login');
      }
      showToast('Session expired. Please sign in.');
    };
    window.addEventListener('wh_unauthorized', handleUnauthorized);
    return () => window.removeEventListener('wh_unauthorized', handleUnauthorized);
  }, []);

  // Quota & Tier calculation
  const currentPlan = (stats?.profile?.plan || user?.plan || 'free').toLowerCase();
  const hasOwnDevice = Boolean(stats?.profile?.has_own_device);
  const isPro = currentPlan === 'pro';
  const isBasic = currentPlan === 'basic' || currentPlan === 'starter_pro';
  const isStarter = isPro || isBasic;
  const isUnlimited = Boolean(stats?.isUnlimited || (isPro && hasOwnDevice));
  const expectedTierLimit = isPro
    ? (hasOwnDevice ? 999999999 : 5000)
    : isBasic
      ? (hasOwnDevice ? 5000 : 1000)
      : (hasOwnDevice ? 1000 : 300);
  const dailyLimit = isUnlimited ? 999999999 : Math.max(stats?.limit || 0, expectedTierLimit);
  const planLabel = isPro
    ? (hasOwnDevice ? 'Pro (Unlimited · Own WA)' : 'Pro (5,000/day)')
    : isBasic
      ? (hasOwnDevice ? 'Basic (5,000/day · Own WA)' : 'Basic (1,000/day)')
      : (hasOwnDevice ? 'Free + Own WhatsApp (1,000/day)' : 'Free (300/day)');
  const msgsToday = stats?.usedToday ?? (stats?.today?.sent ?? 0);
  const remaining = isUnlimited ? 999999999 : Math.max(0, dailyLimit - msgsToday);
  const usagePct = isUnlimited ? 5 : (dailyLimit > 0 ? Math.min(100, Math.round((msgsToday / dailyLimit) * 100)) : 0);
  const activeTestKey = keys.length > 0 ? (keys[0].rawKey || keys[0].key_prefix) : '';

  const isExhausted = !isUnlimited && remaining === 0;
  const showUpgradeBanner = (!isPro) && (isExhausted || (!isStarter && usagePct >= 80));

  const handleUpgradeToPro = async (plan = 'basic') => {
    const targetPlan = plan === 'pro' ? 'pro' : 'basic';
    try {
      const res = await api('/api/user/upgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {})
        },
        body: JSON.stringify({ plan: targetPlan })
      });
      const data = await res.json();
      if (data.success) {
        const updatedUser = { ...(user || {}), plan: targetPlan };
        setUser(updatedUser);
        localStorage.setItem('wh_user', JSON.stringify(updatedUser));
        showToast(`${targetPlan === 'pro' ? 'Pro' : 'Basic'} Plan activated!`);
        await fetchData();
        return true;
      } else {
        showToast(data.error || 'Upgrade failed.');
      }
    } catch {
      showToast('Error upgrading plan.');
    }
    return false;
  };

  const handleCancelPlan = async () => {
    try {
      const res = await api('/api/user/cancel-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {}),
          ...(user?.email ? { 'x-user-email': user.email } : {})
        }
      });
      const data = await res.json();
      if (data.success) {
        const updatedUser = { ...(user || {}), plan: data.profile?.plan || 'free' };
        setUser(updatedUser);
        localStorage.setItem('wh_user', JSON.stringify(updatedUser));
        showToast('Pro plan cancelled. Reverted to Free tier.');
        await fetchData();
        return true;
      } else {
        showToast(data.error || 'Failed to cancel plan.');
      }
    } catch {
      showToast('Error cancelling plan.');
    }
    return false;
  };

  return (
    <div className="min-h-screen bg-white text-[#1A1916] flex flex-col font-sans">
      {/* 1. MARKETING NAVBAR - Completely removed on Workspace and Auth views */}
      {activeTab !== 'workspace' && activeTab !== 'login' && activeTab !== 'signup' && (
        <Navbar
          activeTab={activeTab}
          setActiveTab={navigateTab}
          onOpenAuth={(tab) => {
            navigateTab(tab);
          }}
          user={user}
          onSignOut={handleSignOut}
        />
      )}

      <main className={`flex-1 ${activeTab !== 'workspace' && activeTab !== 'login' && activeTab !== 'signup' ? 'pt-14' : ''}`}>
        {/* TAB 0: FULL-SCREEN SPLIT AUTH (LOGIN & SIGNUP) */}
        {(activeTab === 'login' || activeTab === 'signup') && (
          <LoginPage
            mode={activeTab}
            onAuthSuccess={handleAuthSuccess}
            onBack={() => navigateTab('home')}
          />
        )}
        {/* TAB 1: HOME LANDING */}
        {activeTab === 'home' && (
          <>
            <HeroSection
              onGetStarted={() => navigateTab('signup')}
              onOpenDocs={() => navigateTab('docs')}
            />
            <MessageTemplatesDemo
              onGetStarted={() => navigateTab(user ? 'workspace' : 'signup')}
              onBrowseTemplates={() => navigateTab('templates')}
            />
            <div id="pricing">
              <PricingSection
                currentPlan={currentPlan}
                onUpgrade={(planTier = 'basic') => {
                  setSelectedUpgradePlan(planTier);
                  if (!user) {
                    navigateTab('signup');
                  } else {
                    setIsUpgradeModalOpen(true);
                  }
                }}
                onSelectFree={() => {
                  if (!user) {
                    navigateTab('signup');
                  } else {
                    navigateTab('workspace');
                  }
                }}
              />
            </div>

            <UpcomingFeaturesSection />

            {/* HOW IT WORKS & CTA SECTION (After Pricing) */}
            <section className="py-20 px-4 sm:px-6 bg-[#FAFAFA] border-b border-[#E5E5E5]">
              <div className="max-w-[1400px] mx-auto space-y-14">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82] mb-2">How it works</p>
                  <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916]">
                    Live in under 2 minutes.
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="p-7 rounded-2xl bg-white border border-[#E5E5E5] space-y-3">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#1A1916] text-white text-xs font-semibold">1</span>
                    <h3 className="text-base font-semibold text-[#1A1916]">Create your API key</h3>
                    <p className="text-sm text-[#6B6860] leading-relaxed">
                      Sign in with your email and generate a dedicated API key from your workspace.
                    </p>
                  </div>

                  <div className="p-7 rounded-2xl bg-white border border-[#E5E5E5] space-y-3">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#1A1916] text-white text-xs font-semibold">2</span>
                    <h3 className="text-base font-semibold text-[#1A1916]">Choose your WhatsApp</h3>
                    <p className="text-sm text-[#6B6860] leading-relaxed">
                      Start instantly on our Shared Pool or link your own WhatsApp via QR for higher limits.
                    </p>
                  </div>

                  <div className="p-7 rounded-2xl bg-white border border-[#E5E5E5] space-y-3">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#1A1916] text-white text-xs font-semibold">3</span>
                    <h3 className="text-base font-semibold text-[#1A1916]">Send with one request</h3>
                    <p className="text-sm text-[#6B6860] leading-relaxed">
                      Call <code className="text-xs bg-[#F5F5F5] px-1.5 py-0.5 rounded border border-[#E5E5E5]">POST /api/v1/send</code> from Node.js, Python, PHP, Go, or cURL.
                    </p>
                  </div>
                </div>

                {/* Final Simple CTA Banner */}
                <div className="rounded-2xl bg-[#1A1916] text-white p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                  <div className="space-y-1.5">
                    <h3 className="text-2xl font-semibold tracking-tight">Ready to send your first message?</h3>
                    <p className="text-sm text-white/65">Start free with 300 msgs/day on Shared or 1,000 msgs/day on your own WhatsApp.</p>
                  </div>
                  <button
                    onClick={() => navigateTab(user ? 'workspace' : 'signup')}
                    className="px-6 py-3 rounded-xl bg-white hover:bg-[#F2F2F2] text-[#1A1916] text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
                  >
                    {user ? 'Open Workspace' : 'Start Free Now'}
                  </button>
                </div>
              </div>
            </section>

            {/* SDKS & FAQ SECTION (SEO + Developer Clarity) */}
            <section className="py-20 px-4 sm:px-6 bg-white border-b border-[#E5E5E5] overflow-x-hidden">
              <div className="max-w-[1400px] mx-auto space-y-16">
                {/* SDK Strip */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-12 border-b border-[#E5E5E5]">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82] mb-1.5">Works everywhere</p>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#1A1916]">Official SDKs &amp; REST API</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {['Node.js', 'Python', 'PHP', 'Go', 'Rust', 'Flutter', 'cURL'].map((lang) => (
                      <span
                        key={lang}
                        className="px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs font-medium text-[#1A1916]"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Platforms Powered by Whape */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-12 border-b border-[#E5E5E5]">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82] mb-1.5">Used in production</p>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#1A1916]">Platforms powered by Whape</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {[
                      { name: 'ThePOS', tag: 'POS Billing' },
                      { name: 'POSWalla', tag: 'Retail POS' },
                      { name: 'Tharoo', tag: 'Marketplace' },
                      { name: 'QRWalla', tag: 'Dynamic QR' },
                      { name: '5araang.in', tag: 'Developer Suite' }
                    ].map((p) => (
                      <div
                        key={p.name}
                        className="px-4 py-2 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] flex items-center gap-2"
                      >
                        <span className="w-2 h-2 rounded-full bg-[#25D366]" />
                        <span className="text-sm font-semibold text-[#1A1916]">{p.name}</span>
                        <span className="text-[11px] text-[#8E8B82]">· {p.tag}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Testimonials (Continuous Moving Marquee, pauses on hover) */}
                <div className="space-y-8 pb-12 border-b border-[#E5E5E5]">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82] mb-1.5">Testimonials</p>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A1916]">Trusted by developers worldwide</h2>
                  </div>

                  <div className="w-screen relative left-1/2 -translate-x-1/2 overflow-hidden py-1">
                    <div className="animate-reviews-marquee gap-5">
                      {[
                        {
                          initials: 'DM',
                          name: 'Daniel Miller',
                          role: 'Founder, Dispatchly · Austin, USA',
                          quote: '"We replaced a painful Meta Business setup with Whape in 10 minutes. Our access codes and booking alerts now go out cleanly from our own WhatsApp."'
                        },
                        {
                          initials: 'SL',
                          name: 'Sophie Laurent',
                          role: 'Lead Engineer, NorthStack · Toronto, Canada',
                          quote: '"Super straightforward REST API. Having isolated per-user sessions and zero template approval delays saved our engineering team weeks."'
                        },
                        {
                          initials: 'RK',
                          name: 'Rohan Kulkarni',
                          role: 'Co-founder, CartPulse SaaS · Bengaluru, India',
                          quote: '"Best pricing for Indian SaaS teams. We started on Free, upgraded to Pro at ₹299/mo, and run unlimited order alerts on our own WhatsApp."'
                        },
                        {
                          initials: 'DM',
                          name: 'Daniel Miller',
                          role: 'Founder, Dispatchly · Austin, USA',
                          quote: '"We replaced a painful Meta Business setup with Whape in 10 minutes. Our access codes and booking alerts now go out cleanly from our own WhatsApp."'
                        },
                        {
                          initials: 'SL',
                          name: 'Sophie Laurent',
                          role: 'Lead Engineer, NorthStack · Toronto, Canada',
                          quote: '"Super straightforward REST API. Having isolated per-user sessions and zero template approval delays saved our engineering team weeks."'
                        },
                        {
                          initials: 'RK',
                          name: 'Rohan Kulkarni',
                          role: 'Co-founder, CartPulse SaaS · Bengaluru, India',
                          quote: '"Best pricing for Indian SaaS teams. We started on Free, upgraded to Pro at ₹299/mo, and run unlimited order alerts on our own WhatsApp."'
                        }
                      ].map((rev, idx) => (
                        <div
                          key={idx}
                          className="w-[340px] sm:w-[380px] shrink-0 p-6 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] flex flex-col justify-between space-y-5"
                        >
                          <p className="text-sm text-[#1A1916] leading-relaxed">{rev.quote}</p>
                          <div className="flex items-center gap-3 pt-2 border-t border-[#EAEAEA]">
                            <div className="w-9 h-9 rounded-full bg-[#1A1916] text-white text-xs font-semibold flex items-center justify-center">
                              {rev.initials}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-[#1A1916]">{rev.name}</div>
                              <div className="text-xs text-[#8E8B82]">{rev.role}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* FAQ Grid */}
                <div className="space-y-8">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#8E8B82] mb-1.5">FAQ</p>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A1916]">Common questions</h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-6 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                      <h3 className="text-sm font-semibold text-[#1A1916]">Is there a free WhatsApp API plan?</h3>
                      <p className="text-sm text-[#6B6860] leading-relaxed">
                        Yes. You get 300 messages/day on our Shared Pool or 1,000 messages/day when you link your own WhatsApp — free with no credit card required.
                      </p>
                    </div>
                    <div className="p-6 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                      <h3 className="text-sm font-semibold text-[#1A1916]">Is my WhatsApp session isolated from other users?</h3>
                      <p className="text-sm text-[#6B6860] leading-relaxed">
                        Yes. Every user's linked WhatsApp is stored in its own isolated session directory, and your API keys send exclusively through your own connection.
                      </p>
                    </div>
                    <div className="p-6 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                      <h3 className="text-sm font-semibold text-[#1A1916]">Do I need Meta Business Verification?</h3>
                      <p className="text-sm text-[#6B6860] leading-relaxed">
                        No. Connect via QR code or pairing code in seconds without Meta template approvals or 24-hour window restrictions.
                      </p>
                    </div>
                    <div className="p-6 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                      <h3 className="text-sm font-semibold text-[#1A1916]">What payment methods are supported?</h3>
                      <p className="text-sm text-[#6B6860] leading-relaxed">
                        Basic (₹100/mo) and Pro (₹299/mo) support UPI AutoPay (GPay, PhonePe, Paytm) and Cards via Razorpay, with 1-click cancellation anytime.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* TAB 2: WORKSPACE / DASHBOARD (No marketing navbar) */}
        {activeTab === 'workspace' && (
          !user ? (
            <div className="max-w-md mx-auto px-6 py-28 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center mx-auto text-[#1A1916]">
                <Key className="w-5 h-5 text-[#8E8B82]" />
              </div>
              <h2 className="text-xl font-bold text-[#1A1916]">Sign in to your Workspace</h2>
              <p className="text-[13px] text-[#6B6860] leading-relaxed">
                Enter your work email to receive a 6-digit verification code.
              </p>
              <div className="pt-2 flex flex-col gap-2.5">
                <button
                  onClick={() => { setAuthInitialTab('login'); setIsAuthOpen(true); }}
                  className="w-full bg-[#1A1916] hover:bg-[#2C2B27] text-white text-[13.5px] font-medium py-2.5 rounded-lg transition-all shadow-sm"
                >
                  Sign in with Email OTP
                </button>
                <button
                  onClick={() => navigateTab('home')}
                  className="text-[12.5px] text-[#8E8B82] hover:text-[#1A1916] transition-colors"
                >
                  ← Back to homepage
                </button>
              </div>
            </div>
          ) : (
            <div className="flex min-h-screen bg-[#FAF9F6] text-[#171614]">
              {/* MOBILE SIDEBAR BACKDROP */}
              {mobileSidebarOpen && (
                <div
                  onClick={() => setMobileSidebarOpen(false)}
                  className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 lg:hidden"
                />
              )}

              {/* COLLAPSIBLE LEFT SIDEBAR NAVBAR */}
              <aside className={`fixed lg:sticky top-0 h-screen z-50 bg-white border-r border-[#EAE8E1] flex flex-col justify-between transition-all duration-200 ease-in-out shrink-0 ${sidebarCollapsed ? 'lg:w-[68px] w-60' : 'w-60'} ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                }`}>
                {/* Top Brand + Collapse Toggle */}
                <div className="overflow-y-auto overflow-x-hidden">
                  <div className={`h-14 border-b border-[#EAE8E1] flex items-center ${sidebarCollapsed ? 'lg:justify-center px-3 justify-between' : 'justify-between px-4'}`}>
                    {!sidebarCollapsed && (
                      <button
                        onClick={() => navigateTab('home')}
                        className="text-[16px] font-semibold text-[#171614] tracking-tight hover:opacity-80 transition-opacity flex items-center gap-2 cursor-pointer"
                      >
                        <span>Whape</span>
                        <span className="w-2 h-2 rounded-full bg-[#25D366]" title="Gateway Online" />
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        onClick={toggleSidebarCollapsed}
                        className="hidden lg:flex p-1.5 text-[#7D7A72] hover:text-[#171614] hover:bg-[#FAF9F6] rounded-lg transition-colors cursor-pointer"
                        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                      >
                        {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => setMobileSidebarOpen(false)}
                        className="lg:hidden p-1.5 text-[#7D7A72] hover:text-[#171614] rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Workspace Navigation */}
                  <div className="p-2.5 space-y-1">
                    {!sidebarCollapsed && (
                      <div className="px-2.5 pt-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-[#A8A59C]">
                        Workspace
                      </div>
                    )}

                    {[
                      { id: 'home', label: 'Home', icon: Home, badge: null },
                      {
                        id: 'automations',
                        label: 'Automations',
                        icon: Zap,
                        badge: `${(workspaceData?.automations || []).filter((a) => a.enabled).length}`,
                        badgeGreen: true
                      },
                      {
                        id: 'ai',
                        label: 'AI Replies',
                        icon: Bot,
                        badge: 'Low-cost',
                        badgeGreen: true
                      },
                      {
                        id: 'crm',
                        label: 'CRM Chats',
                        icon: MessageSquare,
                        badge: `${(workspaceData?.crm?.contacts || []).length}`
                      },
                      { id: 'broadcast', label: 'Broadcast', icon: Radio, badge: null },
                      { id: 'team', label: 'Team', icon: Users, badge: `${(workspaceData?.team || []).length}` },
                      { id: 'community', label: 'Community', icon: Globe, badge: `${(workspaceData?.communities || []).length}` },
                      {
                        id: 'device',
                        label: 'WhatsApp',
                        icon: Smartphone,
                        badge: hasOwnDevice ? 'Live' : 'Link',
                        badgeGreen: hasOwnDevice
                      }
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = wsSubTab === item.id;
                      return (
                        <button
                          key={item.id}
                          title={item.label}
                          onClick={() => { setWsSubTab(item.id); setMobileSidebarOpen(false); }}
                          className={`w-full flex items-center ${sidebarCollapsed ? 'lg:justify-center lg:px-0 px-3 justify-between' : 'justify-between px-3'} py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${active
                            ? 'bg-[#171614] text-white font-semibold'
                            : 'text-[#66635B] hover:text-[#171614] hover:bg-[#FAF9F6]'
                            }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>{item.label}</span>
                          </div>
                          {item.badge && (
                            <span className={`${sidebarCollapsed ? 'lg:hidden' : ''} text-[10px] font-mono px-1.5 py-0.5 rounded-md ${active
                              ? 'bg-white/15 text-white'
                              : item.badgeGreen
                                ? 'bg-[#EDF9F2] text-[#128C4A]'
                                : 'bg-[#F3F2EE] text-[#7D7A72]'
                              }`}>
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <div className={`pt-3 ${sidebarCollapsed ? 'lg:border-t lg:border-[#F0EFEA] lg:mt-2' : 'px-2.5 pb-1'}`}>
                      {!sidebarCollapsed && (
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#A8A59C]">
                          API &amp; Roadmap
                        </span>
                      )}
                    </div>

                    <button
                      title="API Key & Convert API"
                      onClick={() => { setWsSubTab('api'); setMobileSidebarOpen(false); }}
                      className={`w-full flex items-center ${sidebarCollapsed ? 'lg:justify-center lg:px-0 px-3 justify-between' : 'justify-between px-3'} py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${wsSubTab === 'api'
                        ? 'bg-[#171614] text-white font-semibold'
                        : 'text-[#66635B] hover:text-[#171614] hover:bg-[#FAF9F6]'
                        }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Key className="w-4 h-4 shrink-0" />
                        <span className={sidebarCollapsed ? 'lg:hidden' : ''}>API Key</span>
                      </div>
                      <span className={`${sidebarCollapsed ? 'lg:hidden' : ''} text-[10px] font-mono px-1.5 py-0.5 rounded-md ${wsSubTab === 'api' ? 'bg-white/15 text-white' : 'bg-[#F3F2EE] text-[#7D7A72]'}`}>
                        {keys.length}
                      </span>
                    </button>

                    <button
                      title="Upcoming Features"
                      onClick={() => { setWsSubTab('upcoming'); setMobileSidebarOpen(false); }}
                      className={`w-full flex items-center ${sidebarCollapsed ? 'lg:justify-center lg:px-0 px-3 justify-between' : 'justify-between px-3'} py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${wsSubTab === 'upcoming'
                        ? 'bg-[#171614] text-white font-semibold'
                        : 'text-[#66635B] hover:text-[#171614] hover:bg-[#FAF9F6]'
                        }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Upcoming</span>
                      </div>
                      <span className={`${sidebarCollapsed ? 'lg:hidden' : ''} text-[10px] font-mono px-1.5 py-0.5 rounded-md ${wsSubTab === 'upcoming' ? 'bg-white/15 text-white' : 'bg-[#EDF9F2] text-[#128C4A]'}`}>
                        12
                      </span>
                    </button>
                  </div>
                </div>

                {/* Bottom Section: Compact Quota + Account */}
                <div className="p-2.5 border-t border-[#EAE8E1] space-y-2.5 bg-[#FCFBF9]">
                  {!sidebarCollapsed && (
                    <div className="p-2.5 rounded-xl bg-white border border-[#EAE8E1] space-y-1.5">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-mono text-[#7D7A72] uppercase">Quota</span>
                        <span className="font-semibold text-[#171614] font-mono">{msgsToday} / {isUnlimited ? '∞' : dailyLimit.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 w-full bg-[#F0EFEA] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${isUnlimited ? 'bg-[#128C4A]' : usagePct >= 90 ? 'bg-red-500' : usagePct >= 70 ? 'bg-amber-500' : 'bg-[#171614]'
                            }`}
                          style={{ width: `${isUnlimited ? 100 : Math.max(4, usagePct)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-[#7D7A72]">{isUnlimited ? 'Unlimited' : `${remaining.toLocaleString()} left`}</span>
                        <button
                          onClick={() => setIsUpgradeModalOpen(true)}
                          className="text-[10px] font-semibold text-[#128C4A] hover:underline cursor-pointer"
                        >
                          {isStarter ? planLabel : 'Upgrade'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* User Account Strip */}
                  <div className={`flex items-center ${sidebarCollapsed ? 'lg:flex-col lg:gap-2 justify-between' : 'justify-between px-1'}`}>
                    <div className="flex items-center gap-2 overflow-hidden">
                      <div
                        title={user?.email || 'Account'}
                        className="w-7 h-7 rounded-full bg-[#171614] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 uppercase"
                      >
                        {(user?.email || 'W')[0]}
                      </div>
                      <div className={`overflow-hidden ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                        <p className="text-[11.5px] font-semibold text-[#171614] truncate leading-tight">
                          {user?.email || 'owner'}
                        </p>
                        <p className="text-[10px] text-[#7D7A72] truncate">
                          {planLabel}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={handleSignOut}
                      title="Sign out"
                      className="text-[#7D7A72] hover:text-red-600 p-1.5 rounded-lg hover:bg-white transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {!sidebarCollapsed && (
                    <button
                      onClick={() => navigateTab('home')}
                      className="w-full text-center text-[11px] text-[#7D7A72] hover:text-[#171614] transition-colors py-0.5 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Homepage</span>
                    </button>
                  )}
                </div>
              </aside>

              {/* MAIN WORKSPACE CONTENT — Full-height, Header-Free */}
              <div className="flex-1 flex flex-col min-w-0 min-h-screen">
                {/* Mobile-only compact drawer button (no desktop header bar) */}
                <div className="lg:hidden px-4 pt-3 flex items-center justify-between">
                  <button
                    onClick={() => setMobileSidebarOpen(true)}
                    className="p-2 rounded-xl bg-white border border-[#EAE8E1] text-[#171614] inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
                    title="Open navigation"
                  >
                    <Menu className="w-4 h-4" />
                    <span>Menu</span>
                  </button>
                </div>

                {/* WORKSPACE CONTENT BODY */}
                <div className={`p-4 sm:p-6 ${wsSubTab === 'automations' ? 'max-w-[1440px]' : 'max-w-6xl'} mx-auto w-full flex-1`}>
                  {wsSubTab === 'home' && (
                    <WorkspaceHome
                      user={user}
                      workspace={workspaceData}
                      setWorkspace={setWorkspaceData}
                      stats={stats}
                      hasOwnDevice={hasOwnDevice}
                      connectedPhone={stats?.profile?.connected_phone}
                      msgsToday={msgsToday}
                      dailyLimit={dailyLimit}
                      isUnlimited={isUnlimited}
                      activeApiKey={activeTestKey}
                      onNavigate={(tab) => { setWsSubTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      onConvertToApi={handleOpenConvertToApi}
                      onRefreshStats={fetchData}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'automations' && (
                    <AutomationsView
                      user={user}
                      workspace={workspaceData}
                      setWorkspace={setWorkspaceData}
                      onConvertToApi={handleOpenConvertToApi}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'ai' && (
                    <AiSettingsView
                      onNavigate={(tab) => setWsSubTab(tab)}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'crm' && (
                    <CrmChatsView
                      user={user}
                      workspace={workspaceData}
                      setWorkspace={setWorkspaceData}
                      activeApiKey={activeTestKey}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'broadcast' && (
                    <BroadcastView
                      user={user}
                      workspace={workspaceData}
                      setWorkspace={setWorkspaceData}
                      onNavigate={(tab) => setWsSubTab(tab)}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'team' && (
                    <TeamView
                      user={user}
                      workspace={workspaceData}
                      setWorkspace={setWorkspaceData}
                      activeApiKey={activeTestKey}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'community' && (
                    <CommunityView
                      user={user}
                      workspace={workspaceData}
                      setWorkspace={setWorkspaceData}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'device' && (
                    <DeviceConnectSection
                      user={user}
                      stats={stats}
                      onStatusChange={fetchData}
                    />
                  )}

                  {wsSubTab === 'api' && (
                    <DeveloperHubView
                      keys={keys}
                      loadingKeys={loadingKeys}
                      logs={logs}
                      loadingLogs={loadingLogs}
                      hasOwnDevice={hasOwnDevice}
                      activeKey={activeTestKey}
                      initialConvertDraft={apiConvertDraft}
                      onCreateKey={handleCreateKey}
                      onRevokeKey={handleRevokeKey}
                      onUpdateKey={handleUpdateKey}
                      onOpenGenerateKey={() => setIsGenKeyOpen(true)}
                      onRefreshLogs={fetchData}
                      showToast={showToast}
                    />
                  )}

                  {wsSubTab === 'upcoming' && (
                    <div className="-mx-4 sm:-mx-6">
                      <UpcomingFeaturesSection />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        )}

        {/* TAB 3: API DOCS */}
        {activeTab === 'docs' && (
          <div className="max-w-6xl mx-auto px-6 sm:px-12 py-10">
            <ApiDocs />
          </div>
        )}

        {/* TAB 3B: ANTI-BAN TEMPLATES */}
        {activeTab === 'templates' && (
          <AntiBanTemplates />
        )}

        {/* TAB 3C: CONTACT & SUPPORT */}
        {activeTab === 'contact' && (
          <ContactPage />
        )}

        {/* TAB 4: DEVELOPER BLOG */}
        {activeTab === 'blog' && (
          <BlogSection
            onNavigateTab={navigateTab}
          />
        )}
      </main>

      {/* Generate API Key Modal */}
      <GenerateKeyModal
        isOpen={isGenKeyOpen}
        onClose={() => setIsGenKeyOpen(false)}
        onCreateKey={handleCreateKey}
      />

      {/* Upgrade Plan Modal */}
      <UpgradePlanModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        currentPlan={currentPlan}
        initialPlan={selectedUpgradePlan}
        dailyLimit={dailyLimit}
        remaining={remaining}
        onUpgradeToPro={handleUpgradeToPro}
        onCancelPlan={handleCancelPlan}
        onOpenDeviceConnect={() => {
          setIsUpgradeModalOpen(false);
          window.scrollTo({ top: 120, behavior: 'smooth' });
        }}
        user={user}
      />

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        initialTab={authInitialTab}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1A1916] text-white font-mono text-xs px-5 py-2.5 rounded-full shadow-2xl flex items-center space-x-2 animate-toast whitespace-nowrap">
          <span className="text-[#25D366]">✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Clean Footer - Only on non-workspace & non-auth tabs */}
      {activeTab !== 'workspace' && activeTab !== 'login' && activeTab !== 'signup' && (
        <footer className="bg-white py-12 px-4 sm:px-6 font-sans">
          <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2.5">
              <span className="text-lg font-bold tracking-tight text-[#1A1916]">Whape</span>
              <span className="text-xs text-[#8E8B82]">· WhatsApp API Gateway</span>
            </div>

            <div className="flex items-center gap-6 text-sm font-medium text-[#6B6860]">
              <button
                onClick={() => navigateTab('home')}
                className="hover:text-[#1A1916] transition-colors cursor-pointer"
              >
                Home
              </button>
              <button
                onClick={() => {
                  navigateTab('home');
                  setTimeout(() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' }), 50);
                }}
                className="hover:text-[#1A1916] transition-colors cursor-pointer"
              >
                Pricing
              </button>
              <button
                onClick={() => navigateTab('docs')}
                className="hover:text-[#1A1916] transition-colors cursor-pointer"
              >
                Docs
              </button>
              <button
                onClick={() => navigateTab('contact')}
                className="hover:text-[#1A1916] transition-colors cursor-pointer"
              >
                Contact
              </button>
              <button
                onClick={() => navigateTab(user ? 'workspace' : 'login')}
                className="hover:text-[#1A1916] transition-colors cursor-pointer"
              >
                Workspace
              </button>
            </div>

            <div className="text-xs text-[#8E8B82] sm:text-right">
              Developed by{' '}
              <a
                href="https://5araang.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1A1916] font-medium hover:underline underline-offset-4"
              >
                5araang.in
              </a>{' '}
              · © 2026 Whape
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
