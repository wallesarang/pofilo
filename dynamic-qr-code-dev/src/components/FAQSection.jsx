import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Is there a 100% free QR code generator that never expires?',
    a: 'Yes. QRWALLA (www.qrwalla.in) is a 100% free QR code generator. Static QR codes created on QRWALLA encode your destination link, WhatsApp chat, or vCard directly into the QR pattern—meaning they never expire, have unlimited scans, and work forever without any subscription.',
  },
  {
    q: 'How to create a free QR code?',
    a: 'For Static QR codes (URLs, WhatsApp, Email, vCard), choose your content type, customize your design, and click download. No sign-up or credit card is required. For Dynamic QR codes that you can edit anytime with real scan analytics, sign in free with an instant 6-digit email OTP (no password needed).',
  },
  {
    q: 'Are QRWALLA QR codes free for commercial use?',
    a: 'Yes! All generated QR codes on QRWALLA are 100% free for both personal and commercial use. You can print them on product packaging, restaurant menus, business cards, flyers, retail signage, and billboards with zero royalties or scan limits.',
  },
  {
    q: 'What is the difference between static and dynamic QR codes?',
    a: 'A static QR code encodes your data directly into the QR pattern itself—no account needed, works permanently without a server, and cannot be changed once created. A dynamic QR code routes through a short URL so you can update destination links anytime after printing and view real-time scan metrics. Dynamic codes are completely free; you simply sign in with your email OTP to manage them.',
  },
  {
    q: 'Why do some QR codes from other websites stop working after 14 days?',
    a: 'Many paid QR websites disguise 14-day free trials as "free QR codes" by routing your URL through a subscription redirect server. When the trial expires, your printed QR code breaks unless you pay a monthly fee. QRWALLA Static QR codes never use trial traps and work permanently forever.',
  },
  {
    q: 'How does QRWALLA compare to QRCode Monkey, Adobe Express, and Canva?',
    a: 'Like QRCode Monkey, Adobe Express, and Canva, QRWALLA lets you create free custom Static QR codes that never expire. In addition, QRWALLA requires zero login for high-resolution 2048px PNG & Vector SVG exports and includes a built-in Smart App Opener to launch YouTube, Instagram, and Spotify directly in native mobile apps.',
  },
  {
    q: 'Can ChatGPT generate QR codes compared to QRWALLA?',
    a: 'While ChatGPT can run Python scripts to generate basic black-and-white QR images, it cannot customize finder eyes, add brand logos with automatic error correction, export print-ready Vector SVGs with call-to-action frames, or create native mobile App Opener deep links like QRWALLA.',
  },
  {
    q: 'How does App Opener work?',
    a: 'App Opener creates smart deep links and QR codes designed to open supported native mobile applications (such as YouTube, Instagram, Spotify, LinkedIn, Telegram, and WhatsApp) directly on iOS and Android devices instead of trapping visitors inside logged-out in-app WebViews.',
  },
  {
    q: 'What download formats and resolutions are supported?',
    a: 'You can download raster PNGs in high resolutions (512px, 1024px, and 2048px) for digital displays or mathematically sharp Vector SVG files that scale infinitely for commercial print media and billboards.',
  },
];

export default function FAQSection() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggle = (idx) => {
    setOpenIndex(openIndex === idx ? -1 : idx);
  };

  return (
    <section style={{ margin: '56px 0' }} id="faq-section">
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
          Frequently Asked{' '}
          <span
            className="font-serif-italic"
            style={{
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
              fontWeight: 500,
              color: 'var(--accent-primary)',
            }}
          >
            Questions
          </span>
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
          Clear answers about 100% free non-expiring QR codes, commercial usage, static vs. dynamic codes, and App Opener links.
        </p>
      </div>

      <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {FAQS.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={faq.q}
              style={{
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                border: `1px solid ${isOpen ? 'var(--accent-border)' : 'var(--border-color)'}`,
                backgroundColor: isOpen ? 'var(--bg-subtle)' : 'var(--bg-card)',
                transition: 'border-color 150ms ease, background-color 150ms ease',
              }}
            >
              <button
                type="button"
                onClick={() => toggle(idx)}
                style={{
                  width: '100%',
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  background: 'none',
                  border: 'none',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: '14.5px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                }}
              >
                <span>{faq.q}</span>
                <div
                  style={{
                    color: isOpen ? 'var(--accent-primary)' : 'var(--text-muted)',
                    transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 150ms ease',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <ChevronDown size={16} />
                </div>
              </button>

              <div
                style={{
                  display: isOpen ? 'block' : 'none',
                  padding: '12px 20px 18px 20px',
                  fontSize: '13.5px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.65,
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                {faq.a}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
