import React from 'react';
import { MousePointerClick, Sliders, Download } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Select format.',
    desc: 'Choose Static QR (instant download, no sign-up) or Dynamic QR (free email OTP to edit anytime). Enter your link or details.',
    icon: MousePointerClick,
  },
  {
    step: '02',
    title: 'Design your code.',
    desc: 'Customize module patterns, corner eyes, colors, frames, and upload an optional brand logo.',
    icon: Sliders,
  },
  {
    step: '03',
    title: 'Export for print or web.',
    desc: 'Download high-resolution PNG or vector SVG files ready for packaging, signage, print, or digital sharing.',
    icon: Download,
  },
];

export default function HowItWorks({ onScrollToStudio }) {
  return (
    <section style={{ margin: '56px 0' }} id="how-it-works-section">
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
          How it{' '}
          <span
            className="font-serif-italic"
            style={{
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
              fontWeight: 500,
              color: 'var(--accent-primary)',
            }}
          >
            works
          </span>
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
          Create production-ready QR codes in three steps.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '16px',
        }}
      >
        {STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className="surface-card"
              style={{
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '14px',
                  }}
                >
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--accent-subtle)',
                      border: '1px solid var(--accent-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Icon size={18} strokeWidth={2} />
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--accent-primary)',
                      backgroundColor: 'var(--accent-subtle)',
                      padding: '2px 8px',
                      borderRadius: '6px',
                    }}
                  >
                    {item.step}
                  </span>
                </div>

                <h3
                  style={{
                    fontSize: '15.5px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-sans)',
                    marginBottom: '6px',
                  }}
                >
                  {item.title}
                </h3>

                <p
                  style={{
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                  }}
                >
                  {item.desc}
                </p>
              </div>

              <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
                <button
                  type="button"
                  onClick={onScrollToStudio}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--accent-primary)',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <span>Open studio</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
