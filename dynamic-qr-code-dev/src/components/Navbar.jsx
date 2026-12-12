import React, { useState } from 'react';
import { LogOut, LayoutDashboard, Menu, X, Plus, Lock } from 'lucide-react';

export function QRWallaLogo({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#000000" stroke="#253900" strokeWidth="1.5" />
      <rect x="6" y="6" width="8" height="8" rx="1.5" fill="#EEEEEE" />
      <rect x="8.2" y="8.2" width="3.6" height="3.6" rx="0.6" fill="#08CB00" />
      <rect x="18" y="6" width="8" height="8" rx="1.5" fill="#EEEEEE" />
      <rect x="20.2" y="8.2" width="3.6" height="3.6" rx="0.6" fill="#000000" />
      <rect x="6" y="18" width="8" height="8" rx="1.5" fill="#EEEEEE" />
      <rect x="8.2" y="20.2" width="3.6" height="3.6" rx="0.6" fill="#000000" />
      <rect x="18" y="18" width="3.6" height="3.6" rx="0.8" fill="#08CB00" />
      <rect x="22.4" y="18" width="3.6" height="3.6" rx="0.8" fill="#EEEEEE" />
      <rect x="18" y="22.4" width="3.6" height="3.6" rx="0.8" fill="#EEEEEE" />
      <rect x="22.4" y="22.4" width="3.6" height="3.6" rx="0.8" fill="#08CB00" />
    </svg>
  );
}

export default function Navbar({
  user,
  onOpenAuth,
  onSignOut,
  onGoHome,
  onGoDashboard,
  onCreateQRClick,
  currentRoute,
  isDynamicLocked = false,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    if (currentRoute !== 'generator' && onGoHome) {
      onGoHome();
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const navItems = [
    { label: 'Generator', target: 'generator-section' },
    { label: 'Features', target: 'features-section' },
    { label: 'How it works', target: 'how-it-works-section' },
    { label: 'FAQ', target: 'faq-section' },
  ];

  return (
    <header className="top-navbar">
      <div className="top-navbar-inner">
        {/* Left: Original QRWALLA logo + wordmark */}
        <div
          role="button"
          tabIndex={0}
          onClick={onGoHome}
          onKeyDown={(e) => e.key === 'Enter' && onGoHome && onGoHome()}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            cursor: 'pointer',
            userSelect: 'none',
            transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.05)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          <QRWallaLogo size={28} />
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
            <span style={{
              fontSize: '15px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
            }}>
              QRWALLA
            </span>
            <span style={{
              fontSize: '11px',
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-muted)',
            }}>
              .in
            </span>
          </div>
        </div>

        {/* Center: Minimal Navigation Links (Desktop) */}
        <nav
          aria-label="Primary navigation"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
          className="desktop-nav-links"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => scrollToSection(item.target)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: '13px',
                fontWeight: 500,
                padding: '6px 12px',
                borderRadius: '999px',
                cursor: 'pointer',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), color 150ms ease, background-color 150ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--text-primary)';
                e.currentTarget.style.backgroundColor = 'var(--bg-subtle)';
                e.currentTarget.style.transform = 'scale(1.06)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--text-secondary)';
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right: Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {user ? (
            <>
              <button
                type="button"
                onClick={onGoDashboard}
                className="btn-secondary"
                style={{
                  minHeight: '36px',
                  padding: '6px 12px',
                  fontSize: '13px',
                  borderRadius: '999px',
                  transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background-color 150ms ease, border-color 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <LayoutDashboard size={14} />
                <span>Dashboard</span>
              </button>

              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  borderRadius: '999px',
                  width: '34px',
                  height: '34px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), all 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.08)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.color = 'var(--text-secondary)';
                }}
              >
                <LogOut size={14} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth && onOpenAuth('signin')}
                title="Sign in"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  fontSize: '12.5px',
                  fontWeight: 500,
                  padding: '6px 13px',
                  borderRadius: '999px',
                  cursor: 'pointer',
                  transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), color 150ms ease, background-color 150ms ease, border-color 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--text-primary)';
                  e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                  e.currentTarget.style.borderColor = 'var(--border-secondary)';
                  e.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--text-secondary)';
                  e.currentTarget.style.backgroundColor = 'var(--bg-subtle)';
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <span>Sign in</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onCreateQRClick) {
                    onCreateQRClick();
                  } else {
                    scrollToSection('generator-section');
                  }
                }}
                className="btn-primary nav-create-btn"
                style={{
                  minHeight: '36px',
                  padding: '7px 15px',
                  fontSize: '13px',
                  borderRadius: '999px',
                  transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background-color 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <Plus size={14} />
                <span>Create a QR</span>
              </button>
            </>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            className="mobile-nav-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              display: 'none',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              borderRadius: '6px',
              width: '36px',
              height: '36px',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {/* Responsive CSS for nav */}
      <style>{`
        @media (max-width: 768px) {
          .desktop-nav-links {
            display: none !important;
          }
          .mobile-nav-toggle {
            display: inline-flex !important;
          }
        }
        @media (max-width: 420px) {
          .nav-soon-pill {
            display: none !important;
          }
        }
      `}</style>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div style={{
          position: 'absolute',
          top: '64px',
          left: 0,
          right: 0,
          backgroundColor: 'var(--bg-card)',
          borderBottom: '1px solid var(--border-color)',
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          zIndex: 60,
          boxShadow: '0 12px 28px rgba(0, 0, 0, 0.5)',
        }}>
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => scrollToSection(item.target)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '14px',
                fontWeight: 500,
                padding: '10px 12px',
                borderRadius: '6px',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (onOpenAuth) onOpenAuth('signin');
            }}
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              fontWeight: 600,
              padding: '10px 12px',
              borderRadius: '6px',
              textAlign: 'left',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: '4px',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span>Sign in / Dynamic QR</span>
            </span>
          </button>
        </div>
      )}
    </header>
  );
}
