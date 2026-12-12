import React, { useEffect, useState, useMemo } from 'react';
import {
  ExternalLink,
  Smartphone,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Share2,
  Globe,
  CheckCircle,
} from 'lucide-react';
import {
  buildAppOpenerDetails,
  getClientEnvironment,
  executeAppOpen,
  SUPPORTED_APP_PLATFORMS,
} from '../lib/appOpenerService';
import { resolveDestination, recordScanDetails } from '../lib/qrService';

export default function AppOpenerScreen({ slug, initialData, queryUrl, appParam = null, isDirect = false, onGoHome }) {
  const isDirectMode = Boolean(
    isDirect ||
    initialData?.metaData?.directMode ||
    initialData?.metaData?.isDirect ||
    (typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('direct') === '1' ||
       new URLSearchParams(window.location.search).get('direct') === 'true' ||
       new URLSearchParams(window.location.search).get('direct') === 'yes'))
  );

  const [data, setData] = useState(() => {
    if (initialData) return initialData;
    if (queryUrl) {
      const decodedUrl = decodeURIComponent(queryUrl);
      return {
        targetUrl: decodedUrl,
        contentType: 'appopener',
        title: 'Direct App Opener',
        metaData: {
          appPlatform: appParam,
          directMode: isDirectMode,
        },
      };
    }
    return null;
  });
  const [loading, setLoading] = useState(!initialData && !queryUrl && !!slug);
  const [countdown, setCountdown] = useState(2.0);
  const [hasAttemptedOpen, setHasAttemptedOpen] = useState(false);
  const [envInfo, setEnvInfo] = useState({
    isMobile: false,
    isAndroid: false,
    isIOS: false,
    isInAppBrowser: false,
    inAppName: '',
  });

  // Guarantee ZERO ads on App Opener screens
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).pauseAdRequests = 1;
      } catch (e) {}
    }
  }, []);

  // 1. Resolve slug or query url
  useEffect(() => {
    setEnvInfo(getClientEnvironment());

    async function loadDestination() {
      if (initialData) {
        setData(initialData);
        if (slug) {
          recordScanDetails(slug, document.referrer || '', 'app_open_view');
        }
        return;
      }

      if (queryUrl) {
        // Direct /open?url=...
        const decodedUrl = decodeURIComponent(queryUrl);
        setData({
          targetUrl: decodedUrl,
          contentType: 'appopener',
          title: 'Direct App Opener',
          metaData: {
            appPlatform: appParam,
            directMode: isDirectMode,
          },
        });
        setLoading(false);
        return;
      }

      if (slug) {
        try {
          const referrer = typeof document !== 'undefined' ? document.referrer : '';
          const resolved = await resolveDestination(slug, referrer);
          if (resolved) {
            setData(resolved);
            // Record scan click in Supabase in background
            recordScanDetails(slug, referrer, 'app_open_view');
          } else {
            // Not found
            if (onGoHome) onGoHome();
          }
        } catch (e) {
          if (onGoHome) onGoHome();
        } finally {
          setLoading(false);
        }
      }
    }

    loadDestination();
  }, [slug, initialData, queryUrl, appParam, isDirectMode]);

  // Compute App Details
  const openerDetails = useMemo(() => {
    if (!data || !data.targetUrl || data.targetUrl.startsWith('BEGIN:VCARD') || data.contentType === 'vcard') return null;
    const explicitPlat = appParam || data.metaData?.appPlatform || null;
    return buildAppOpenerDetails(data.targetUrl, explicitPlat);
  }, [data, appParam]);

  // Instant direct launch with ZERO UI when directMode is active
  useEffect(() => {
    if (!openerDetails) return;

    if (isDirectMode) {
      if (!hasAttemptedOpen) {
        setHasAttemptedOpen(true);
        if (slug) {
          recordScanDetails(slug, document.referrer || '', 'direct_app_open');
        }
        executeAppOpen(openerDetails);
      }
      return;
    }

    // Auto-attempt launch once details are ready
    if (!hasAttemptedOpen) {
      setHasAttemptedOpen(true);
      if (slug) {
        recordScanDetails(slug, document.referrer || '', 'auto_launch_app');
      }
      executeAppOpen(openerDetails);
    }

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 0.1) {
          clearInterval(interval);
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);

    return () => clearInterval(interval);
  }, [openerDetails, hasAttemptedOpen, isDirectMode, slug]);

  const handleManualOpenApp = () => {
    if (!openerDetails) return;
    if (slug) {
      recordScanDetails(slug, document.referrer || '', 'click_open_app');
    }
    executeAppOpen(openerDetails);
  };

  const handleContinueBrowser = () => {
    if (!openerDetails) return;
    if (slug) {
      recordScanDetails(slug, document.referrer || '', 'click_browser_fallback');
    }
    window.location.href = openerDetails.webFallback;
  };

  // ZERO UI & ZERO CSS:
  // When in direct mode OR while resolving/loading, do NOT render any UI or CSS at all!
  if (isDirectMode || loading) {
    return null;
  }

  if (!openerDetails) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0b0f19',
        color: '#ffffff',
        padding: '24px',
        textAlign: 'center',
      }}>
        <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>Link Not Found</h2>
        <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '20px' }}>
          This QR or App Opener link is invalid or has expired.
        </p>
        <button
          onClick={onGoHome}
          style={{
            padding: '10px 20px',
            borderRadius: '9999px',
            backgroundColor: '#2563eb',
            color: '#fff',
            fontWeight: 600,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Return Home
        </button>
      </div>
    );
  }

  const { platform, displayTitle, webFallback } = openerDetails;

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#090d16',
      backgroundImage: `radial-gradient(circle at 50% 30%, ${platform.color}22 0%, rgba(9, 13, 22, 0.95) 75%)`,
      padding: '20px',
      position: 'relative',
      overflow: 'hidden',
      color: '#f8fafc',
      fontFamily: 'var(--font-sans, sans-serif)',
    }}>
      {/* Main Minimalist Interstitial Card */}
      <div style={{
        width: '100%',
        maxWidth: '430px',
        backgroundColor: 'var(--bg-card, #111111)',
        border: `1px solid var(--border-color, #292929)`,
        borderRadius: '16px',
        padding: '32px 24px 28px 24px',
        textAlign: 'center',
        position: 'relative',
        zIndex: 2,
      }}>
        {/* Floating App Badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 12px',
          borderRadius: '9999px',
          backgroundColor: `${platform.color}22`,
          border: `1px solid ${platform.color}44`,
          color: platform.color,
          fontSize: '11px',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          marginBottom: '20px',
        }}>
          <Sparkles size={12} />
          <span>App Opener</span>
        </div>

        {/* Pulsing App Icon Container */}
        <div style={{
          position: 'relative',
          width: '76px',
          height: '76px',
          margin: '0 auto 18px auto',
        }}>
          {/* Animated pulse ring */}
          <div style={{
            position: 'absolute',
            inset: '-6px',
            borderRadius: '24px',
            border: `2px solid ${platform.color}`,
            opacity: 0.6,
            animation: 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite',
          }} />

          <div style={{
            width: '76px',
            height: '76px',
            borderRadius: '20px',
            backgroundColor: platform.color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            fontSize: '32px',
            fontWeight: 800,
          }}>
            {platform.id === 'youtube' ? (
              <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
            ) : platform.id === 'instagram' ? (
              <svg width="38" height="38" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
              </svg>
            ) : platform.id === 'spotify' ? (
              <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.495 17.311c-.216.353-.675.466-1.028.25-2.819-1.723-6.368-2.112-10.548-1.159-.404.092-.806-.164-.898-.568-.093-.404.164-.806.568-.898 4.577-1.045 8.514-.604 11.656 1.347.353.216.466.675.25 1.028zm1.467-3.26c-.272.443-.853.585-1.296.313-3.227-1.983-8.146-2.557-11.963-1.398-.499.152-1.027-.134-1.179-.633-.151-.499.134-1.028.633-1.179 4.364-1.325 9.789-.691 13.492 1.589.443.272.585.853.313 1.296zm.126-3.41c-3.869-2.298-10.25-2.51-13.93-1.393-.593.18-1.222-.164-1.402-.757-.18-.593.164-1.222.757-1.402 4.237-1.286 11.285-1.042 15.748 1.608.533.316.708 1.006.392 1.539-.316.533-1.006.708-1.539.392z"/>
              </svg>
            ) : (
              <Smartphone size={36} />
            )}
          </div>
        </div>

        {/* Title & Status */}
        <h1 style={{
          fontSize: '22px',
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: '#ffffff',
          marginBottom: '6px',
        }}>
          Opening {platform.name}...
        </h1>

        <p style={{
          fontSize: '13px',
          color: '#94a3b8',
          lineHeight: '1.5',
          maxWidth: '320px',
          margin: '0 auto 16px auto',
        }}>
          Directly launching the official {platform.name} app so you can subscribe, like, and comment with 1 tap.
        </p>

        {/* In-app browser bypass hint */}
        {envInfo.isInAppBrowser && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'rgba(234, 179, 8, 0.12)',
            border: '1px solid rgba(234, 179, 8, 0.3)',
            borderRadius: '12px',
            padding: '8px 12px',
            fontSize: '11px',
            color: '#fef08a',
            textAlign: 'left',
            marginBottom: '16px',
          }}>
            <ShieldCheck size={16} style={{ flexShrink: 0, color: '#facc15' }} />
            <span>
              Detected in-app browser ({envInfo.inAppName}). Tapping the button below breaks free to the native app!
            </span>
          </div>
        )}

        {/* Progress Bar / Countdown */}
        <div style={{
          height: '4px',
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          borderRadius: '9999px',
          overflow: 'hidden',
          marginBottom: '20px',
        }}>
          <div style={{
            height: '100%',
            backgroundColor: platform.color,
            width: `${Math.min(100, Math.max(5, (1 - countdown / 2.0) * 100))}%`,
            transition: 'width 0.1s linear',
          }} />
        </div>

        {/* Main Action: Forcibly Open App */}
        <button
          type="button"
          onClick={handleManualOpenApp}
          style={{
            width: '100%',
            padding: '14px 20px',
            borderRadius: '14px',
            backgroundColor: platform.color,
            color: '#ffffff',
            fontSize: '15px',
            fontWeight: 700,
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition: 'transform 0.15s ease, filter 0.15s ease',
            marginBottom: '12px',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.filter = 'brightness(1.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.filter = 'none')}
        >
          <ExternalLink size={18} />
          <span>Open in {platform.name} App</span>
        </button>

        {/* Secondary Action: Fallback in Web Browser */}
        <button
          type="button"
          onClick={handleContinueBrowser}
          style={{
            width: '100%',
            padding: '10px 16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(255, 255, 255, 0.06)',
            color: '#cbd5e1',
            fontSize: '13px',
            fontWeight: 500,
            border: '1px solid rgba(255, 255, 255, 0.1)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.12)';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)';
            e.currentTarget.style.color = '#cbd5e1';
          }}
        >
          <Globe size={14} />
          <span>Continue in Web Browser</span>
        </button>

        {/* Small Destination URL preview */}
        <div style={{
          marginTop: '16px',
          paddingTop: '14px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          fontSize: '11px',
          color: '#64748b',
        }}>
          <CheckCircle size={12} color="#10b981" />
          <span style={{
            maxWidth: '280px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {webFallback}
          </span>
        </div>
      </div>

      {/* Powered by QRWALLA footer badge */}
      <div style={{
        marginTop: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: '12px',
        color: '#64748b',
        zIndex: 2,
      }}>
        <span>Powered by</span>
        <span style={{ fontWeight: 700, color: '#94a3b8' }}>QRWALLA.in Smart Opener</span>
        <span>•</span>
        <button
          onClick={onGoHome}
          style={{
            background: 'none',
            border: 'none',
            color: '#3b82f6',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
            padding: 0,
            textDecoration: 'underline',
          }}
        >
          Create your own
        </button>
      </div>
    </div>
  );
}
