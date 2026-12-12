import React from 'react';
import {
  Layers,
  Zap,
  Smartphone,
  Palette,
  BarChart2,
  FileCode,
  Contact,
  FolderKanban,
} from 'lucide-react';

const FEATURES = [
  {
    title: 'Static QR generation',
    desc: 'Instant, offline-ready QR codes stored directly in the matrix with no sign-in or redirect server required.',
    icon: Layers,
  },
  {
    title: 'Dynamic QR management',
    desc: 'Edit destination links anytime after printing. Sign in free with email OTP to manage codes and track live analytics.',
    icon: Zap,
  },
  {
    title: 'App opener & deep links',
    desc: 'Bypass restrictive in-app browsers to open supported apps (YouTube, Instagram, Spotify, LinkedIn) natively.',
    icon: Smartphone,
  },
  {
    title: 'Custom QR designs',
    desc: 'Tailor module patterns, corner eyes, high-contrast brand colors, call-to-action frames, and custom logos.',
    icon: Palette,
  },
  {
    title: 'Real scan analytics',
    desc: 'Track actual scans, daily trends, device categories, and referrers without invasive visitor profiling.',
    icon: BarChart2,
  },
  {
    title: 'High-res PNG & vector SVG',
    desc: 'Download crisp 512px, 1024px, 2048px PNG files or mathematically sharp vector SVGs for print media.',
    icon: FileCode,
  },
  {
    title: 'Social & contact cards',
    desc: 'Direct social profile links and standardized vCard address book contacts readable by any mobile camera.',
    icon: Contact,
  },
  {
    title: 'Central QR library',
    desc: 'Organize, search, filter, duplicate, pause, or download all your codes from a clean, unified workspace.',
    icon: FolderKanban,
  },
];

export default function FeatureShowcase() {
  return (
    <section style={{ margin: '56px 0' }} id="features-section">
      <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 28px auto' }}>
        <h2
          style={{
            fontSize: '26px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
            marginBottom: '8px',
            fontFamily: 'var(--font-sans)',
          }}
        >
          Platform{' '}
          <span
            className="font-serif-italic"
            style={{
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
              fontWeight: 500,
              color: 'var(--accent-primary)',
            }}
          >
            features
          </span>
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Everything you need to create, customize, and export QR codes in one fast workspace.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
          gap: '14px',
        }}
      >
        {FEATURES.map((feat) => {
          const Icon = feat.icon;
          return (
            <div
              key={feat.title}
              className="surface-card"
              style={{
                padding: '18px 20px',
                display: 'flex',
                gap: '14px',
                alignItems: 'flex-start',
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--accent-subtle)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={17} strokeWidth={2} />
              </div>

              <div>
                <h3
                  style={{
                    fontSize: '14.5px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    marginBottom: '4px',
                  }}
                >
                  {feat.title}
                </h3>
                <p
                  style={{
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.55,
                  }}
                >
                  {feat.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
