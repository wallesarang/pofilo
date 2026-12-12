import React, { useState, useEffect } from 'react';
import Navbar, { QRWallaLogo } from './components/Navbar';
import QRGenerator from './components/QRGenerator';
import QRPreview from './components/QRPreview';
import Dashboard from './components/Dashboard';
import AuthModal from './components/AuthModal';
import RedirectHandler from './components/RedirectHandler';
import HowItWorks from './components/HowItWorks';
import QRTypesShowcase from './components/QRTypesShowcase';
import FeatureShowcase from './components/FeatureShowcase';
import SeoArticleSection from './components/SeoArticleSection';
import FAQSection from './components/FAQSection';
import BlogSection from './components/BlogSection';
import LegalModal from './components/LegalModal';
import TrackVisit from './components/TrackVisit';
import LiveNotificationPill from './components/LiveNotificationPill';
import {
  Sparkles,
  Layers,
  Zap,
  ArrowDown,
  CheckCircle,
  QrCode,
  ExternalLink,
  LayoutDashboard,
  Smartphone,
  Lock,
} from 'lucide-react';
import AppOpenerScreen from './components/AppOpenerScreen';

const IS_DYNAMIC_LOCKED = false;
import {
  createQRCode,
  getQRCodes,
  updateQRCodeDestination,
  deleteQRCode,
  getUserDashboardCode,
  generateUserCode,
} from './lib/qrService';
import { supabase, isSupabaseConfigured } from './lib/supabase';

// Safely get stored session synchronously on initial page load
function getInitialStoredUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('DICODE_USER_SESSION');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.id || parsed.email)) {
        return parsed;
      }
    }
    // Check Supabase tokens in localStorage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('sb-') || key.includes('-auth-token'))) {
        const val = localStorage.getItem(key);
        if (val) {
          try {
            const parsed = JSON.parse(val);
            const sbUser = parsed?.user || parsed?.currentSession?.user;
            if (sbUser && (sbUser.id || sbUser.email)) {
              localStorage.setItem('DICODE_USER_SESSION', JSON.stringify(sbUser));
              return sbUser;
            }
          } catch (e) { }
        }
      }
    }
  } catch (e) { }
  return null;
}

export default function App() {
  const [user, setUser] = useState(() => getInitialStoredUser());

  const [userCode, setUserCode] = useState(() => {
    const initialUser = getInitialStoredUser();
    if (initialUser) {
      return initialUser.userCode || initialUser.id || null;
    }
    return null;
  });

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const initialUser = getInitialStoredUser();
      // Only permit dashboard if user is authenticated and not locked in prod!
      if (!IS_DYNAMIC_LOCKED && (path.includes('/dashboard') || path.includes('/dasbord')) && initialUser) {
        return 'dashboard';
      }
    }
    return 'generator';
  });
  const [generationSuccessMsg, setGenerationSuccessMsg] = useState(null);
  const [generatorQrType, setGeneratorQrType] = useState('static'); // 'static' | 'dynamic'
  const [hasGeneratedDynamic, setHasGeneratedDynamic] = useState(false);
  const [selectedContentType, setSelectedContentType] = useState('url');
  const [qrList, setQrList] = useState([]);
  const [isLoadingQRs, setIsLoadingQRs] = useState(true);
  const [selectedQR, setSelectedQR] = useState({
    title: 'QRWALLA QR Code',
    target_url: 'https://qrwalla.in',
    slug: null,
    qr_type: 'static',
    content_type: 'url',
    fg_color: '#000000',
    bg_color: '#ffffff',
    ecc_level: 'M',
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      if (p === '/privacy' || p === '/privacy-policy') return 'privacy';
      if (p === '/terms' || p === '/terms-of-service' || p === '/tos') return 'terms';
    }
    return null;
  });
  const [redirectSlug, setRedirectSlug] = useState(() => {
    if (typeof window !== 'undefined') {
      const redirMatch = window.location.pathname.match(/^\/r\/(?:(em|email|yt|youtube|qr|url|wa|whatsapp|ph|tel|phone|wi|wifi|vc|vcard|tx|text|app)\/)?([a-zA-Z0-9-_]+)/i);
      if (redirMatch) return redirMatch[2];
    }
    return null;
  });
  const [redirectPrefixType, setRedirectPrefixType] = useState(() => {
    if (typeof window !== 'undefined') {
      const redirMatch = window.location.pathname.match(/^\/r\/(?:(em|email|yt|youtube|qr|url|wa|whatsapp|ph|tel|phone|wi|wifi|vc|vcard|tx|text|app)\/)?([a-zA-Z0-9-_]+)/i);
      if (redirMatch && redirMatch[1]) return redirMatch[1].toLowerCase();
    }
    return null;
  });
  const [appOpenerRoute, setAppOpenerRoute] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (path === '/open' || path.startsWith('/open/')) {
        const searchParams = new URLSearchParams(window.location.search);
        const queryUrl = searchParams.get('url');
        const appParam = searchParams.get('app');
        const directParam = searchParams.get('direct');
        const isDirect = directParam === '1' || directParam === 'true' || directParam === 'yes';
        const openSlug = path.replace(/^\/open\/?/i, '');
        return { queryUrl, appParam, isDirect, slug: openSlug || null };
      }
    }
    return null;
  });
  const [baseUrl, setBaseUrl] = useState('');

  // 1. URL Path & Routing Listener
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const origin =
        import.meta.env.VITE_SHORT_BASE_URL ||
        window.location.origin;
      setBaseUrl(origin);

      const path = window.location.pathname;

      // Match /open?url=... or /open/:slug
      if (path === '/open' || path.startsWith('/open/')) {
        const searchParams = new URLSearchParams(window.location.search);
        const queryUrl = searchParams.get('url');
        const appParam = searchParams.get('app');
        const directParam = searchParams.get('direct');
        const isDirect = directParam === '1' || directParam === 'true';
        const openSlug = path.replace(/^\/open\/?/i, '');
        setAppOpenerRoute({ queryUrl, appParam, isDirect, slug: openSlug || null });
        return;
      }

      // Match dedicated routes: /r/em/:slug, /r/yt/:slug, /r/qr/:slug, /r/wa/:slug, /r/ph/:slug, /r/wi/:slug, /r/vc/:slug, /r/tx/:slug, /r/soc/:slug
      // as well as backward-compatible general /r/:slug
      const redirMatch = path.match(/^\/r\/(?:(em|email|yt|youtube|qr|url|wa|whatsapp|ph|tel|phone|wi|wifi|vc|vcard|tx|text|app|soc|social)\/)?([a-zA-Z0-9-_]+)/i);
      if (redirMatch) {
        const prefix = redirMatch[1] ? redirMatch[1].toLowerCase() : null;
        const slug = redirMatch[2];
        setRedirectPrefixType(prefix);
        setRedirectSlug(slug);
        return;
      }

      // Match /:code/dashboard or /dashboard or /:code/dasbord
      const dashMatch = path.match(/^\/([a-zA-Z0-9-_]+)\/(?:dashboard|dasbord)/i);
      if (dashMatch || path === '/dashboard' || path === '/dasbord') {
        const storedUser = user || getInitialStoredUser();
        if (IS_DYNAMIC_LOCKED || !storedUser) {
          // Redirect to generator / home and open Sign In / Coming Soon modal!
          window.history.replaceState(null, '', '/');
          setActiveTab('generator');
          setUserCode(null);
          setAuthModalOpen(true);
          return;
        }
        const currentCode = storedUser.userCode || storedUser.id;
        setUserCode(currentCode);
        setActiveTab('dashboard');
        window.history.replaceState(null, '', '/dashboard');
        return;
      }

      // Match SEO landing routes (/static-qr-code-generator, /dynamic-qr-code-generator, /app-opener, /blog, etc.)
      const cleanPath = path.toLowerCase();
      if (cleanPath === '/app-opener') {
        setGeneratorQrType('appopener');
        setSelectedContentType('appopener');
      } else if (cleanPath === '/dynamic-qr-code-generator') {
        if (!IS_DYNAMIC_LOCKED) setGeneratorQrType('dynamic');
      } else if (cleanPath === '/static-qr-code-generator') {
        setGeneratorQrType('static');
      } else if (cleanPath === '/whatsapp-qr-code-generator') {
        setGeneratorQrType('static');
        setSelectedContentType('whatsapp');
      } else if (cleanPath === '/vcard-qr-code-generator') {
        setGeneratorQrType('static');
        setSelectedContentType('vcard');
      } else if (cleanPath === '/wifi-qr-code-generator') {
        setGeneratorQrType('static');
        setSelectedContentType('wifi');
      } else if (cleanPath === '/email-qr-code-generator') {
        setGeneratorQrType('static');
        setSelectedContentType('email');
      } else if (cleanPath === '/social-qr-code-generator') {
        setGeneratorQrType('static');
        setSelectedContentType('social');
      } else if (cleanPath === '/privacy' || cleanPath === '/privacy-policy') {
        setLegalModalOpen('privacy');
      } else if (cleanPath === '/terms' || cleanPath === '/terms-of-service' || cleanPath === '/tos') {
        setLegalModalOpen('terms');
      } else if (cleanPath === '/blog' || cleanPath.startsWith('/blog/')) {
        setTimeout(() => {
          document.getElementById('blog-section')?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    }
  }, []);

  // Sync userCode when user state changes
  useEffect(() => {
    if (user) {
      const code = user.userCode || user.id || getUserDashboardCode(user);
      setUserCode(code);
    }
  }, [user]);

  // Sync page theme based on activeTab (Dark-First Monochrome Workspace)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeTab === 'dashboard') {
      document.documentElement.style.backgroundColor = '#080808';
      document.documentElement.style.colorScheme = 'dark';
      document.body.style.backgroundColor = '#080808';
      document.body.classList.add('dark-mode');
    } else {
      document.documentElement.style.backgroundColor = '#0A0A0A';
      document.documentElement.style.colorScheme = 'dark';
      document.body.style.backgroundColor = '#0A0A0A';
      document.body.classList.add('dark-mode');
    }
  }, [activeTab]);

  // Update browser URL on tab / route change
  const handleTabChange = (newTab) => {
    if (newTab === 'dashboard') {
      if (IS_DYNAMIC_LOCKED) {
        setAuthModalOpen(true);
        return;
      }
      const activeUser = user || getInitialStoredUser();
      if (!activeUser) {
        // Guest user cannot access dashboard without signing in
        setAuthModalOpen(true);
        return;
      }
      setActiveTab('dashboard');
      if (typeof window !== 'undefined') {
        window.history.pushState(null, '', '/dashboard');
      }
      return;
    }

    setActiveTab('generator');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
  };

  // 2. Auth initialization: check local storage first, then Supabase safely
  useEffect(() => {
    if (IS_DYNAMIC_LOCKED) return;
    try {
      const savedUser = localStorage.getItem('DICODE_USER_SESSION');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        setUserCode(parsed.userCode || parsed.id);
        // Only if currently on a dashboard URL, keep in dashboard
        if (typeof window !== 'undefined' && (window.location.pathname.includes('/dashboard') || window.location.pathname.includes('/dasbord'))) {
          setActiveTab('dashboard');
          window.history.replaceState(null, '', '/dashboard');
        }
      }
    } catch (e) {
      console.warn('Could not read local session:', e);
    }

    if (isSupabaseConfigured() && supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          setUser(session.user);
          localStorage.setItem('DICODE_USER_SESSION', JSON.stringify(session.user));
          setUserCode(session.user.userCode || session.user.id);
          if (typeof window !== 'undefined' && (window.location.pathname.includes('/dashboard') || window.location.pathname.includes('/dasbord'))) {
            setActiveTab('dashboard');
            window.history.replaceState(null, '', '/dashboard');
          }
        }
      }).catch((err) => {
        console.warn('Supabase session lookup skipped:', err?.message || err);
      });

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          setUser(session.user);
          localStorage.setItem('DICODE_USER_SESSION', JSON.stringify(session.user));
          setUserCode(session.user.userCode || session.user.id);
          if (typeof window !== 'undefined' && (window.location.pathname.includes('/dashboard') || window.location.pathname.includes('/dasbord'))) {
            setActiveTab('dashboard');
            window.history.replaceState(null, '', '/dashboard');
          }
        }
      });

      return () => data?.subscription?.unsubscribe();
    }
  }, []);

  // 3. Load QR codes for current user or specific dashboard user ID
  useEffect(() => {
    async function loadData() {
      setIsLoadingQRs(true);
      try {
        const targetId = activeTab === 'dashboard' ? userCode : (user?.userCode || user?.id || userCode);
        const items = await getQRCodes(user, targetId);
        setQrList(items);

        // Only pre-select a stored QR item when inside the Dashboard, never overwrite the live Static Generator preview!
        if (activeTab === 'dashboard' && items.length > 0) {
          if (!selectedQR || !items.some((i) => i.slug === selectedQR.slug)) {
            setSelectedQR(items[0]);
          }
        }
      } finally {
        setIsLoadingQRs(false);
      }
    }
    loadData();
  }, [user, userCode, activeTab]);

  // Handle generation of new QR
  const handleGenerate = async (params) => {
    setIsGenerating(true);
    setGenerationSuccessMsg(null);
    try {
      const newQR = await createQRCode({
        ...params,
        user,
      });
      setQrList((prev) => [newQR, ...prev.filter((item) => item.slug !== newQR.slug)]);
      setSelectedQR(newQR);
      if (params.qrType === 'dynamic' || generatorQrType === 'dynamic') {
        setHasGeneratedDynamic(true);
      }

      // CRITICAL FIX: DO NOT redirect fresh/guest users to dashboard!
      if (!user) {
        // Guest user stays on generator, ready to preview & download their QR!
        setActiveTab('generator');
        setGenerationSuccessMsg('QR code generated successfully! Preview and download your QR code on the right.');
        return;
      }

      // If user IS signed in, they also stay on generator with their preview ready
      setGenerationSuccessMsg('QR code generated and saved to your dashboard account!');
    } catch (err) {
      console.error('Failed to generate QR:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Handle destination update
  const handleUpdateDestination = async (id, slug, newTargetUrl) => {
    await updateQRCodeDestination(id, slug, newTargetUrl);
    setQrList((prev) =>
      prev.map((item) => (item.slug === slug ? { ...item, target_url: newTargetUrl } : item))
    );
    if (selectedQR && selectedQR.slug === slug) {
      setSelectedQR((prev) => ({ ...prev, target_url: newTargetUrl }));
    }
  };

  // Handle active / pause toggle
  const handleToggleActive = async (id, slug, newActive) => {
    setQrList((prev) =>
      prev.map((item) => (item.slug === slug || (id && item.id === id) ? { ...item, is_active: newActive } : item))
    );
    if (selectedQR && (selectedQR.slug === slug || (id && selectedQR.id === id))) {
      setSelectedQR((prev) => ({ ...prev, is_active: newActive }));
    }
  };

  // Handle deletion (static or dynamic)
  const handleDelete = async (id, slug) => {
    const cleanSlug = slug ? slug.toLowerCase().trim() : null;
    const cleanId = id ? String(id) : null;
    await deleteQRCode(id, slug);

    setQrList((prev) => {
      const remaining = prev.filter((item) => {
        if (cleanSlug && item.slug && item.slug.toLowerCase().trim() === cleanSlug) return false;
        if (cleanId && item.id && String(item.id) === cleanId) return false;
        return true;
      });
      return remaining;
    });

    setSelectedQR((prev) => {
      if (
        prev &&
        ((cleanSlug && prev.slug && prev.slug.toLowerCase().trim() === cleanSlug) ||
          (cleanId && prev.id && String(prev.id) === cleanId))
      ) {
        const remaining = qrList.filter((item) => {
          if (cleanSlug && item.slug && item.slug.toLowerCase().trim() === cleanSlug) return false;
          if (cleanId && item.id && String(item.id) === cleanId) return false;
          return true;
        });
        return remaining.length > 0 ? remaining[0] : null;
      }
      return prev;
    });
  };

  // Sign out handler
  const handleSignOut = async () => {
    if (isSupabaseConfigured() && supabase) {
      try {
        await supabase.auth.signOut();
      } catch { }
    }
    localStorage.removeItem('DICODE_USER_SESSION');
    localStorage.removeItem('DICODE_USER_CODE');
    setUser(null);
    setUserCode(null);
    setQrList([]);
    setSelectedQR(null);
    setActiveTab('generator');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
  };

  const handleLivePreviewUpdate = React.useCallback((liveStyles) => {
    setSelectedQR((prev) => {
      const cleanLive =
        liveStyles.qr_type === 'static'
          ? { ...liveStyles, id: null, slug: null, qr_type: 'static' }
          : liveStyles;
      if (!prev) return cleanLive;
      const keys = Object.keys(cleanLive);
      const hasChanged = keys.some((k) => prev[k] !== cleanLive[k]);
      return hasChanged ? { ...prev, ...cleanLive } : prev;
    });
  }, []);

  const handleSelectQrType = React.useCallback((t) => {
    setGeneratorQrType(t);
    if (t === 'dynamic') {
      setHasGeneratedDynamic(false);
    }
  }, []);
  const handleSelectContentType = React.useCallback((t) => setSelectedContentType(t), []);

  // Hero section action: Create Static QR (smooth scroll to studio)
  const handleHeroStaticClick = () => {
    setActiveTab('generator');
    setGeneratorQrType('static');
    if (selectedContentType === 'appopener') {
      setSelectedContentType('url');
    }
    setTimeout(() => {
      document.getElementById('generator-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  // Hero section action: Create Dynamic QR (prompt sign in or scroll to studio)
  const handleHeroDynamicClick = () => {
    if (IS_DYNAMIC_LOCKED || !user) {
      setAuthModalOpen(true);
    } else {
      setActiveTab('generator');
      setGeneratorQrType('dynamic');
      if (selectedContentType === 'appopener') {
        setSelectedContentType('url');
      }
      setTimeout(() => {
        document.getElementById('generator-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  // Hero section action: App Opener (smooth scroll to studio in App Opener mode)
  const handleHeroAppOpenerClick = () => {
    setActiveTab('generator');
    setGeneratorQrType('appopener');
    setSelectedContentType('appopener');
    setTimeout(() => {
      document.getElementById('generator-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleSelectType = (typeId) => {
    setActiveTab('generator');
    if (typeId === 'appopener') {
      setGeneratorQrType('appopener');
      setSelectedContentType('appopener');
    } else {
      const staticAllowed = ['url', 'whatsapp', 'email', 'social'];
      if (!staticAllowed.includes(typeId) && generatorQrType === 'static') {
        setGeneratorQrType('dynamic');
      } else if (generatorQrType === 'appopener') {
        setGeneratorQrType('static');
      }
      setSelectedContentType(typeId);
    }
    setTimeout(() => {
      document.getElementById('generator-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  // If visitor hits /open direct link or QR, render App Opener bridge
  if (appOpenerRoute) {
    return (
      <AppOpenerScreen
        slug={appOpenerRoute.slug}
        queryUrl={appOpenerRoute.queryUrl}
        appParam={appOpenerRoute.appParam}
        isDirect={appOpenerRoute.isDirect}
        onGoHome={() => {
          setAppOpenerRoute(null);
          window.history.pushState({}, '', '/');
        }}
      />
    );
  }

  // If visitor hits /r/... render redirect handler immediately
  if (redirectSlug) {
    return (
      <RedirectHandler
        slug={redirectSlug}
        prefixType={redirectPrefixType}
        onGoHome={() => {
          setRedirectSlug(null);
          setRedirectPrefixType(null);
          window.history.pushState({}, '', '/');
        }}
      />
    );
  }

  // If activeTab is dashboard, render the dedicated full-screen sidebar Control Room (no marketing navbar or footer)
  if (activeTab === 'dashboard') {
    return (
      <>
        <TrackVisit activeTab={activeTab} />
        <Dashboard
          qrList={qrList}
          isLoading={isLoadingQRs}
          onRefresh={async () => {
            const targetId = activeTab === 'dashboard' ? userCode : (user?.userCode || user?.id || userCode);
            const items = await getQRCodes(user, targetId);
            setQrList(items);
          }}
          onUpdateDestination={handleUpdateDestination}
          onToggleActive={handleToggleActive}
          onDelete={handleDelete}
          onCreateQR={async (params) => {
            const newQR = await createQRCode({
              ...params,
              user,
            });
            setQrList((prev) => [newQR, ...prev.filter((item) => item.slug !== newQR.slug)]);
            setSelectedQR(newQR);
            if (params.qrType === 'dynamic' || generatorQrType === 'dynamic') {
              setHasGeneratedDynamic(true);
            }
            return newQR;
          }}
          onSelectPreview={(item) => {
            setSelectedQR(item);
          }}
          onBackToGenerator={() => handleTabChange('generator')}
          onSignOut={handleSignOut}
          baseUrl={baseUrl}
          userCode={userCode}
          user={user}
        />
      </>
    );
  }

  return (
    <div style={{ minHeight: '100vh', width: '100%', backgroundColor: 'var(--bg-main)', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column' }}>
      <TrackVisit activeTab={activeTab} />
      {/* Floating Pill Navbar */}
      <Navbar
        user={user}
        userCode={userCode}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        onGoHome={() => handleTabChange('generator')}
        onGoDashboard={() => handleTabChange('dashboard')}
        currentRoute={activeTab}
        isDynamicLocked={IS_DYNAMIC_LOCKED}
      />

      {/* Live Announcement Notification Pill (Dynamic QR is Open / Free) */}
      {activeTab !== 'dashboard' && (
        <LiveNotificationPill
          onOpenDynamic={() => {
            setActiveTab('generator');
            setGeneratorQrType('dynamic');
            if (selectedContentType === 'appopener') {
              setSelectedContentType('url');
            }
            setTimeout(() => {
              document.getElementById('generator-section')?.scrollIntoView({ behavior: 'smooth' });
            }, 60);
          }}
        />
      )}

      {/* Main Workspace */}
      <main className="app-container" style={{ flex: 1 }}>
        {/* Generator View */}
        {activeTab === 'generator' && (
          <div style={{ width: '100%' }}>
            {/* Centered container for Studio workspace and below sections */}
            <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
              {/* 1st Section: Studio Workspace Section (QR Creation First!) */}
              <div id="generator-section" style={{ paddingTop: '8px', scrollMarginTop: '88px', marginBottom: '28px' }}>
                <div
                  className={generatorQrType === 'appopener' ? undefined : 'studio-workspace-grid'}
                  style={{
                    maxWidth: generatorQrType === 'appopener' ? '720px' : undefined,
                    margin: generatorQrType === 'appopener' ? '0 auto' : undefined,
                  }}
                >
                  <QRGenerator
                    onGenerate={handleGenerate}
                    onLivePreviewUpdate={handleLivePreviewUpdate}
                    user={user}
                    onRequireAuth={() => setAuthModalOpen(true)}
                    baseUrl={baseUrl}
                    isGenerating={isGenerating}
                    activeQrType={generatorQrType}
                    onSelectQrType={handleSelectQrType}
                    selectedContentType={selectedContentType}
                    onSelectContentType={handleSelectContentType}
                    isDynamicLocked={IS_DYNAMIC_LOCKED}
                  />

                  {generatorQrType !== 'appopener' && selectedQR && (
                    <div className="desktop-only-preview">
                      {generatorQrType === 'dynamic' && !hasGeneratedDynamic ? (
                        <div className="surface-card" style={{
                          textAlign: 'center',
                          padding: '40px 24px',
                          borderRadius: '12px',
                          border: '1px dashed var(--border-color)',
                        }}>
                          <div style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '12px',
                            backgroundColor: 'rgba(34, 197, 94, 0.12)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0 auto 14px auto',
                          }}>
                            <Zap size={22} color="var(--accent-primary)" />
                          </div>
                          <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>
                            Dynamic QR Preview
                          </h4>
                          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', maxWidth: '300px', margin: '0 auto', lineHeight: 1.55 }}>
                            Click <strong>Create Dynamic QR Code</strong> below to generate your live short link, preview canvas, and download options.
                          </p>
                        </div>
                      ) : (
                        <QRPreview
                          qrData={{
                            ...selectedQR,
                            qr_type: generatorQrType === 'dynamic' ? 'dynamic' : 'static',
                            slug: generatorQrType === 'dynamic' ? selectedQR.slug : null,
                            id: generatorQrType === 'dynamic' ? selectedQR.id : null,
                          }}
                          baseUrl={baseUrl}
                          onDelete={
                            generatorQrType === 'dynamic' && hasGeneratedDynamic && user && selectedQR?.id
                              ? handleDelete
                              : undefined
                          }
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 2nd Section: Hero Section (Desktop only - hidden on mobile phone) */}
              <div className="hero-desktop-section">
                <section className="hero-container" style={{ position: 'relative', zIndex: 1, maxWidth: '820px', margin: '0 auto' }}>
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '3px 10px',
                    borderRadius: '9999px',
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                    fontSize: '11px',
                    fontWeight: 500,
                    marginBottom: '16px',
                  }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent-primary)', display: 'inline-block' }} />
                    <span>Free Forever</span>
                    <span style={{ opacity: 0.35 }}>•</span>
                    <span>No Ads</span>
                    <span style={{ opacity: 0.35 }}>•</span>
                    <span>No Expiration</span>
                  </div>

                  <h1 style={{
                    fontSize: 'clamp(28px, 4vw, 44px)',
                    fontWeight: 600,
                    letterSpacing: '-0.03em',
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-sans)',
                    marginBottom: '14px',
                    lineHeight: 1.15,
                  }}>
                    QR codes.{' '}
                    <span
                      className="font-serif-italic"
                      style={{
                        fontFamily: "'Playfair Display', Georgia, serif",
                        fontStyle: 'italic',
                        fontWeight: 500,
                        color: 'var(--accent-primary)',
                      }}
                    >
                      Made simple.
                    </span>
                  </h1>

                  <p style={{
                    fontSize: '14px',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                    maxWidth: '640px',
                    margin: '0 auto 24px auto',
                  }}>
                    Create free, customizable static and dynamic QR codes. Edit destinations, customize designs, and understand your scan traffic—all in one simple workspace.
                  </p>

                  {/* Direct Action Buttons: Static & Dynamic */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginBottom: '24px',
                  }}>
                    <button
                      type="button"
                      onClick={handleHeroStaticClick}
                      className="btn-primary"
                      id="hero-create-static-btn"
                      style={{ padding: '10px 22px', fontSize: '13px' }}
                    >
                      <Layers size={14} />
                      <span>Create a free QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleHeroDynamicClick}
                      className="btn-secondary"
                      id="hero-create-dynamic-btn"
                      style={{ padding: '10px 20px', fontSize: '13px' }}
                    >
                      <Zap size={14} color="var(--accent-primary)" />
                      <span>Explore dynamic QR codes</span>
                    </button>
                  </div>

                  {/* Small supporting labels (Section 6) */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '16px 24px',
                    flexWrap: 'wrap',
                    paddingTop: '16px',
                    borderTop: '1px solid var(--border-color)',
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                  }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle size={13} color="var(--accent-primary)" />
                      <span>Free forever</span>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle size={13} color="var(--accent-primary)" />
                      <span>Zero scan watermarks</span>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle size={13} color="var(--accent-primary)" />
                      <span>No forced subscriptions</span>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle size={13} color="var(--accent-primary)" />
                      <span>No expiration imposed by QRWALLA</span>
                    </div>
                  </div>
                </section>
              </div>

              {/* 1. How It Works - 3 Step Guide */}
              <div id="how-it-works-section" style={{ scrollMarginTop: '88px' }}>
                <HowItWorks
                  onScrollToStudio={() => {
                    document.getElementById('generator-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                />
              </div>

              {/* 2. Supported QR Types Showcase (Desktop only) */}
              <div id="qr-types-section" className="desktop-only-section" style={{ scrollMarginTop: '88px' }}>
                <QRTypesShowcase onSelectType={handleSelectType} />
              </div>

              {/* 3. Platform Advantages & Features */}
              <div id="features-section" style={{ scrollMarginTop: '88px' }}>
                <FeatureShowcase />
              </div>

              {/* 4. Complete SEO Guide & Overview (Desktop only) */}
              <div className="desktop-only-section">
                <SeoArticleSection
                  onScrollToStudio={() => {
                    document.getElementById('generator-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                />
              </div>

              {/* 5. Frequently Asked Questions */}
              <div id="faq-section" style={{ scrollMarginTop: '88px' }}>
                <FAQSection />
              </div>

              {/* 6. Guides & Blog for SEO Indexing (Desktop only) */}
              <div id="blog-section" className="desktop-only-section" style={{ scrollMarginTop: '88px' }}>
                <BlogSection />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Clean Minimal Footer (Section 6) */}
      <footer style={{
        marginTop: '60px',
        backgroundColor: 'var(--bg-sidebar)',
        borderTop: '1px solid var(--border-color)',
        padding: '40px 24px 28px 24px',
      }}>
        <div style={{
          maxWidth: '1120px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '36px',
          paddingBottom: '32px',
          borderBottom: '1px solid var(--border-color)',
        }}>
          {/* Brand Info */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '12px' }}>
              <QRWallaLogo size={26} />
              <span style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                QRWALLA<span style={{ color: 'var(--accent-primary)' }}>.in</span>
              </span>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: '280px' }}>
              Free, modern, and highly customizable static and dynamic QR code generation platform. No watermarks, no expiration.
            </p>
          </div>

          {/* Product & Navigation */}
          <div>
            <h4 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '14px', fontFamily: 'var(--font-sans)' }}>
              QR Generators
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <a href="/static-qr-code-generator" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}>
                Static QR Generator
              </a>
              <a href="/dynamic-qr-code-generator" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}>
                Dynamic QR Generator
              </a>
              <a href="/app-opener" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}>
                Smart App Opener
              </a>
              <a href="/whatsapp-qr-code-generator" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}>
                WhatsApp QR Code
              </a>
              <a href="/vcard-qr-code-generator" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}>
                vCard Contact QR
              </a>
              <a href="/wifi-qr-code-generator" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}>
                Wi-Fi QR Generator
              </a>
              <a href="/blog" style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontSize: '13px', fontWeight: 500 }}>
                Documentation &amp; Guides
              </a>
            </div>
          </div>

          {/* Legal & Privacy */}
          <div>
            <h4 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '14px', fontFamily: 'var(--font-sans)' }}>
              Company &amp; Legal
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <a
                href="/about"
                style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}
              >
                About QRWALLA
              </a>
              <a
                href="/contact"
                style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}
              >
                Contact &amp; Support
              </a>
              <a
                href="/privacy"
                style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}
              >
                Terms of Service
              </a>
              <a
                href="mailto:support@qrwalla.in"
                style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '13px' }}
              >
                support@qrwalla.in
              </a>
              <a
                href="https://www.5araang.in"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontSize: '13px', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <span>Creator Portfolio — 5araang.in</span>
                <ExternalLink size={12} />
              </a>
              <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '6px' }}>
                100% Free Forever • Unlimited Scans • Commercial License
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Credits */}
        <div style={{
          maxWidth: '1120px',
          margin: '20px auto 0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          fontSize: '12px',
          color: 'var(--text-muted)',
        }}>
          <div>
            © {new Date().getFullYear()} QRWALLA.in. All rights reserved.
          </div>
          <div>
            Created by{' '}
            <a
              href="https://www.5araang.in"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 600 }}
            >
              5araang.in
            </a>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        isLocked={IS_DYNAMIC_LOCKED}
        onAuthSuccess={(u) => {
          setUser(u);
          localStorage.setItem('DICODE_USER_SESSION', JSON.stringify(u));
          const code = u?.userCode || u?.id || getUserDashboardCode(u);
          setUserCode(code);
          handleTabChange('dashboard');
        }}
      />

      {/* Legal Privacy Policy & Terms Modal */}
      <LegalModal
        isOpen={Boolean(legalModalOpen)}
        mode={legalModalOpen}
        onClose={() => {
          setLegalModalOpen(null);
          if (typeof window !== 'undefined' && (window.location.pathname === '/privacy' || window.location.pathname === '/terms')) {
            window.history.pushState({}, '', '/');
          }
        }}
      />
    </div>
  );
}
