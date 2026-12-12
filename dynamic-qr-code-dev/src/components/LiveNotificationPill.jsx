import React, { useState, useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';

export default function LiveNotificationPill({ onOpenDynamic }) {
  const [isVisible, setIsVisible] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const autoDismissRef = useRef(null);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem('qrwalla_dismissed_dynamic_notice');
      if (dismissed) {
        // If dismissed more than 3 days ago, show it again; otherwise keep hidden
        const dismissedAt = parseInt(dismissed, 10);
        if (Date.now() - dismissedAt < 3 * 24 * 60 * 60 * 1000) {
          return;
        }
      }
    } catch {
      // Safe fallback
    }

    // Delay slightly after page mount for smooth visual entrance
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 1200);

    return () => clearTimeout(timer);
  }, []);

  // Handle auto-dismiss countdown
  useEffect(() => {
    if (!isVisible) return;

    if (isPaused) {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    } else {
      autoDismissRef.current = setTimeout(() => {
        setIsVisible(false);
      }, 9000);
    }

    return () => {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    };
  }, [isVisible, isPaused]);

  const handleDismiss = (e) => {
    if (e) e.stopPropagation();
    setIsVisible(false);
    try {
      localStorage.setItem('qrwalla_dismissed_dynamic_notice', Date.now().toString());
    } catch {
      // Safe fallback
    }
  };

  const handlePillClick = () => {
    if (onOpenDynamic) {
      onOpenDynamic();
    }
  };

  return (
    <>
      <style>{`
        @keyframes notifPingAnim {
          0% {
            transform: scale(1);
            opacity: 0.8;
          }
          70%, 100% {
            transform: scale(2.4);
            opacity: 0;
          }
        }
        .live-notif-ping {
          animation: notifPingAnim 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        .live-notif-pill-card:hover {
          border-color: rgba(34, 197, 94, 0.5) !important;
          background-color: rgba(20, 20, 25, 0.98) !important;
          transform: translateY(-1px);
        }
        @media (max-width: 640px) {
          .live-notif-pill-anchor {
            top: 72px !important;
            right: auto !important;
            left: 50% !important;
            transform: translateX(-50%) !important;
            width: max-content !important;
            max-width: calc(100vw - 24px) !important;
          }
          .live-notif-subtext {
            max-width: 140px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      `}</style>

      <aside
        aria-label="Dynamic QR Live Announcement"
        className="live-notif-pill-anchor"
        style={{
          position: 'fixed',
          top: '78px',
          right: '20px',
          zIndex: 65,
          transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
          transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(-14px) scale(0.96)',
          opacity: isVisible ? 1 : 0,
          pointerEvents: isVisible ? 'auto' : 'none',
        }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div
          className="live-notif-pill-card"
          onClick={handlePillClick}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 8px 6px 12px',
            borderRadius: '9999px',
            backgroundColor: 'rgba(14, 14, 18, 0.92)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(34, 197, 94, 0.18)',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            userSelect: 'none',
          }}
          title="Dynamic QR & Links are now free - Click to create"
        >
          {/* Pulsing indicator dot */}
          <span style={{ position: 'relative', display: 'flex', width: '8px', height: '8px', flexShrink: 0 }}>
            <span
              className="live-notif-ping"
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                backgroundColor: '#22C55E',
              }}
            />
            <span
              style={{
                position: 'relative',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: '#22C55E',
              }}
            />
          </span>

          {/* Text info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', lineHeight: 1 }}>
            <span style={{ fontWeight: 700, color: '#FAFAFA', letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>
              Dynamic QR is Open! 🎉
            </span>
            <span style={{ color: '#52525B' }}>•</span>
            <span className="live-notif-subtext" style={{ color: '#A1A1AA', whiteSpace: 'nowrap' }}>
              Dynamic link & QR are free now
            </span>
          </div>

          {/* Action arrow badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              backgroundColor: 'rgba(34, 197, 94, 0.15)',
              color: '#22C55E',
              marginLeft: '2px',
              flexShrink: 0,
            }}
          >
            <ArrowUpRight size={12} strokeWidth={2.4} />
          </div>

          {/* Dismiss button */}
          <button
            type="button"
            onClick={handleDismiss}
            title="Dismiss notification"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              backgroundColor: 'transparent',
              border: 'none',
              color: '#71717A',
              cursor: 'pointer',
              padding: 0,
              marginLeft: '2px',
              flexShrink: 0,
              transition: 'color 0.15s, background-color 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#E4E4E7';
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#71717A';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <X size={13} strokeWidth={2.2} />
          </button>
        </div>
      </aside>
    </>
  );
}

