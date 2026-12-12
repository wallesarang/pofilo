import React from 'react';
import {
  Globe,
  Contact,
  MessageCircle,
  Mail,
  Share2,
  ArrowRight,
  Sparkles,
  Smartphone,
} from 'lucide-react';

const QR_TYPES = [
  {
    id: 'appopener',
    title: 'App Opener',
    desc: 'Open links directly in native mobile apps (YouTube, Instagram, Spotify, LinkedIn), bypassing in-app webviews.',
    icon: Smartphone,
    color: '#08CB00',
    bgColor: 'rgba(8, 203, 0, 0.12)',
    borderColor: '#253900',
    badge: 'Deep Link',
  },
  {
    id: 'url',
    title: 'Website & URL',
    desc: 'Route visitors straight to your website, store, portfolio, or landing page in a single scan.',
    icon: Globe,
    color: '#08CB00',
    bgColor: 'rgba(8, 203, 0, 0.12)',
    borderColor: '#253900',
    badge: 'Standard Link',
  },
  {
    id: 'whatsapp',
    title: 'WhatsApp Chat',
    desc: 'Start direct 1-on-1 customer support or sales conversations on WhatsApp with an optional pre-filled message.',
    icon: MessageCircle,
    color: '#08CB00',
    bgColor: 'rgba(8, 203, 0, 0.12)',
    borderColor: '#253900',
    badge: 'Direct Chat',
  },
  {
    id: 'email',
    title: 'Email & Inquiry',
    desc: 'Launch email apps automatically with pre-filled recipient address, subject header, and message template.',
    icon: Mail,
    color: '#08CB00',
    bgColor: 'rgba(8, 203, 0, 0.12)',
    borderColor: '#253900',
    badge: 'Direct Message',
  },
  {
    id: 'social',
    title: 'Social Profile',
    desc: 'Link directly to your Instagram profile, YouTube channel, X (Twitter), TikTok, or LinkedIn page.',
    icon: Share2,
    color: '#08CB00',
    bgColor: 'rgba(8, 203, 0, 0.12)',
    borderColor: '#253900',
    badge: 'Social Link',
  },
  {
    id: 'vcard',
    title: 'Digital vCard',
    desc: 'Share contact information, phone numbers, organization details, and job titles that save straight to address books.',
    icon: Contact,
    color: '#08CB00',
    bgColor: 'rgba(8, 203, 0, 0.12)',
    borderColor: '#253900',
    badge: 'Contact Card',
  },
];

export default function QRTypesShowcase({ onSelectType }) {
  return (
    <section style={{ margin: '56px 0' }}>
      <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 32px auto' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 12px',
            borderRadius: '999px',
            backgroundColor: 'var(--accent-subtle)',
            border: '1px solid var(--accent-border)',
            color: 'var(--accent-primary)',
            fontSize: '11px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            marginBottom: '12px',
          }}
        >
          <Sparkles size={12} />
          <span>Supported Formats</span>
        </div>
        <h2
          style={{
            fontSize: '26px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
            lineHeight: 1.25,
            marginBottom: '8px',
            fontFamily: 'var(--font-sans)',
          }}
        >
          QR formats for{' '}
          <span
            className="font-serif-italic"
            style={{
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
              fontWeight: 500,
              color: 'var(--accent-primary)',
            }}
          >
            every use case
          </span>
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Encode website links, native mobile deep links, WhatsApp chats, email inquiries, social profiles, and vCard contacts.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '16px',
        }}
      >
        {QR_TYPES.map((type) => {
          const Icon = type.icon;
          return (
            <div
              key={type.id}
              className="surface-card"
              onClick={() => onSelectType && onSelectType(type.id)}
              style={{
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                cursor: 'pointer',
                position: 'relative',
                transition: 'transform 0.18s ease, border-color 0.18s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = type.borderColor;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = 'var(--border-color)';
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
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      backgroundColor: type.bgColor,
                      border: `1px solid ${type.borderColor}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: type.color,
                    }}
                  >
                    <Icon size={19} strokeWidth={2} />
                  </div>

                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      padding: '3px 9px',
                      borderRadius: '999px',
                      backgroundColor: type.bgColor,
                      border: `1px solid ${type.borderColor}`,
                      color: type.color,
                    }}
                  >
                    {type.badge}
                  </span>
                </div>

                <h3
                  style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-sans)',
                    marginBottom: '6px',
                  }}
                >
                  {type.title}
                </h3>

                <p
                  style={{
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.55,
                  }}
                >
                  {type.desc}
                </p>
              </div>

              <div
                style={{
                  marginTop: '18px',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: type.color,
                }}
              >
                <span>Generate {type.title.split(' ')[0]} QR</span>
                <ArrowRight size={14} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
