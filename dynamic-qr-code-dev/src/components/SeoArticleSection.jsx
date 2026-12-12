import React from 'react';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export default function SeoArticleSection({ onScrollToStudio }) {
  return (
    <section
      id="seo-content-section"
      style={{
        margin: '56px 0',
        padding: '40px 28px',
        backgroundColor: 'var(--bg-card)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border-color)',
      }}
    >
      <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
        {/* Header Badge & Title */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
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
            <span>Platform Guide & Overview</span>
          </div>

          <h2
            style={{
              fontSize: '28px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              letterSpacing: '-0.02em',
              lineHeight: 1.25,
              marginBottom: '12px',
              fontFamily: 'var(--font-sans)',
            }}
          >
            Create Free QR Codes That{' '}
            <span
              className="font-serif-italic"
              style={{
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                fontWeight: 500,
                color: 'var(--accent-primary)',
              }}
            >
              Never Expire
            </span>
          </h2>

          <p
            style={{
              fontSize: '14.5px',
              color: 'var(--text-secondary)',
              lineHeight: 1.65,
              maxWidth: '780px',
              margin: '0 auto',
            }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>QRWALLA (www.qrwalla.in)</strong> is a 100% free online QR code generator. Create instant Static QR codes with zero sign-up, or use free email OTP sign-in for Dynamic QR codes with editable destinations and real-time scan analytics.
          </p>
        </div>

        {/* 1. Two-Column Overview Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '18px',
            marginBottom: '36px',
          }}
        >
          <div
            style={{
              padding: '24px',
              borderRadius: '12px',
              backgroundColor: 'rgba(8, 203, 0, 0.06)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <h3
              style={{
                fontSize: '17px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-sans)',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <ShieldCheck size={18} color="var(--accent-primary)" />
              Static QR Codes (100% Free Forever, No Sign-Up)
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              The destination URL, WhatsApp chat, email, or vCard contact data is permanently encoded directly into the QR pattern. Static QR codes never expire, require zero account sign-up, have unlimited scans, and are 100% free for commercial print and packaging.
            </p>
          </div>

          <div
            style={{
              padding: '24px',
              borderRadius: '12px',
              backgroundColor: 'var(--bg-subtle)',
              border: '1px solid var(--border-color)',
            }}
          >
            <h3
              style={{
                fontSize: '17px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-sans)',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Zap size={18} color="var(--accent-primary)" />
              Dynamic QR Codes & Smart App Opener (Free OTP Sign-In)
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              Dynamic QR codes route through a clean short URL so you can update destination links anytime after printing and track real-time scans. Simply sign in free with email OTP (no password required) to manage all your active links.
            </p>
          </div>
        </div>

        {/* 2. Why QRWALLA Stands Out vs Traditional Generators (Clarity Table) */}
        <div
          style={{
            padding: '24px',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            marginBottom: '36px',
            overflowX: 'auto',
          }}
        >
          <h3
            style={{
              fontSize: '19px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
              marginBottom: '6px',
              textAlign: 'center',
            }}
          >
            How QRWALLA Compares to Other Free QR Code Generators
          </h3>
          <p
            style={{
              fontSize: '13px',
              color: 'var(--text-secondary)',
              textAlign: 'center',
              maxWidth: '680px',
              margin: '0 auto 20px auto',
              lineHeight: 1.55,
            }}
          >
            Many online QR generators advertise as &ldquo;free&rdquo; but deactivate your QR codes after a 14-day trial or lock vector SVG downloads behind a paywall. Here is how QRWALLA keeps everything transparent:
          </p>

          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '13px',
              textAlign: 'left',
              minWidth: '580px',
            }}
          >
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <th style={{ padding: '12px 14px' }}>Feature</th>
                <th style={{ padding: '12px 14px', color: 'var(--accent-primary)', fontWeight: 600 }}>QRWALLA.in</th>
                <th style={{ padding: '12px 14px' }}>QRCode Monkey</th>
                <th style={{ padding: '12px 14px' }}>Adobe / Canva</th>
                <th style={{ padding: '12px 14px' }}>&ldquo;Free Trial&rdquo; QR Sites</th>
              </tr>
            </thead>
            <tbody style={{ color: 'var(--text-secondary)' }}>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>100% Free Non-Expiring Static QR</td>
                <td style={{ padding: '12px 14px', color: 'var(--accent-primary)', fontWeight: 600 }}>Yes (Forever)</td>
                <td style={{ padding: '12px 14px' }}>Yes</td>
                <td style={{ padding: '12px 14px' }}>Yes</td>
                <td style={{ padding: '12px 14px', color: '#F87171' }}>Often expires in 14 days</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>Account Requirements</td>
                <td style={{ padding: '12px 14px', color: 'var(--accent-primary)', fontWeight: 600 }}>Zero for Static / Free OTP for Dynamic</td>
                <td style={{ padding: '12px 14px' }}>No sign-up</td>
                <td style={{ padding: '12px 14px' }}>Login required</td>
                <td style={{ padding: '12px 14px', color: '#F87171' }}>Forced email signup</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>Free Print-Ready Vector SVG + 2048px PNG</td>
                <td style={{ padding: '12px 14px', color: 'var(--accent-primary)', fontWeight: 600 }}>Included Free</td>
                <td style={{ padding: '12px 14px' }}>Included</td>
                <td style={{ padding: '12px 14px' }}>PNG / PDF</td>
                <td style={{ padding: '12px 14px', color: '#F87171' }}>Paid upgrade only</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>Custom Logo, Colors, Eyes & Frames</td>
                <td style={{ padding: '12px 14px', color: 'var(--accent-primary)', fontWeight: 600 }}>Full Studio Free</td>
                <td style={{ padding: '12px 14px' }}>Yes</td>
                <td style={{ padding: '12px 14px' }}>Basic styles</td>
                <td style={{ padding: '12px 14px' }}>Paid plan required</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>Smart App Opener (YouTube / IG / Spotify)</td>
                <td style={{ padding: '12px 14px', color: 'var(--accent-primary)', fontWeight: 600 }}>Built-in Native Deep Links</td>
                <td style={{ padding: '12px 14px' }}>No</td>
                <td style={{ padding: '12px 14px' }}>No</td>
                <td style={{ padding: '12px 14px' }}>No</td>
              </tr>
              <tr>
                <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>100% Free for Commercial Usage</td>
                <td style={{ padding: '12px 14px', color: 'var(--accent-primary)', fontWeight: 600 }}>Yes (Unlimited Scans)</td>
                <td style={{ padding: '12px 14px' }}>Yes</td>
                <td style={{ padding: '12px 14px' }}>Yes</td>
                <td style={{ padding: '12px 14px', color: '#F87171' }}>Scan limits apply</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 3. Comparison: Static vs Dynamic QR Codes */}
        <div
          style={{
            padding: '24px',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            marginBottom: '28px',
          }}
        >
          <h3
            style={{
              fontSize: '19px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: '8px',
              textAlign: 'center',
              fontFamily: 'var(--font-sans)',
            }}
          >
            Static QR Codes vs. Dynamic QR Codes:{' '}
            <span
              className="font-serif-italic"
              style={{
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                fontWeight: 500,
                color: 'var(--accent-primary)',
              }}
            >
              Which Should You Choose?
            </span>
          </h3>
          <p
            style={{
              fontSize: '13.5px',
              color: 'var(--text-secondary)',
              lineHeight: 1.6,
              textAlign: 'center',
              maxWidth: '700px',
              margin: '0 auto 20px auto',
            }}
          >
            A static QR code stores its information directly in the pattern and works permanently without any server or account.
            A dynamic QR code uses a short redirect link so the destination can be updated anytime after printing, requiring a free OTP sign-in.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                padding: '18px 20px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
              }}
            >
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: 'var(--accent-primary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Choose Static QR Codes (Zero Sign-Up) When:
              </span>
              <ul
                style={{
                  paddingLeft: '18px',
                  marginTop: '10px',
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.7,
                }}
              >
                <li>Your website link, WhatsApp number, or vCard contact will never change.</li>
                <li>You want zero server dependency and permanent offline scanning forever.</li>
                <li>You want instant generation and download with zero login or sign-up required.</li>
              </ul>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                padding: '18px 20px',
                borderRadius: '10px',
                border: '1px solid var(--accent-border)',
              }}
            >
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: 'var(--accent-primary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Choose Dynamic QR Codes (Free OTP Sign-In) When:
              </span>
              <ul
                style={{
                  paddingLeft: '18px',
                  marginTop: '10px',
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.7,
                }}
              >
                <li>You need to edit the destination link anytime without reprinting posters or packaging.</li>
                <li>You want to track actual scans, device breakdowns, and referrers in real time.</li>
                <li>You want 100% free management with instant email OTP login (no password).</li>
              </ul>
            </div>
          </div>
        </div>

        {/* CTA Bar */}
        <div
          style={{
            textAlign: 'center',
            padding: '26px 20px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, rgba(8, 203, 0, 0.12) 0%, rgba(37, 57, 0, 0.4) 100%)',
            border: '1px solid var(--accent-border)',
          }}
        >
          <h4
            style={{
              fontSize: '18px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: '6px',
              fontFamily: 'var(--font-sans)',
            }}
          >
            Start Creating Your Free QR Code{' '}
            <span
              className="font-serif-italic"
              style={{
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                fontWeight: 500,
                color: 'var(--accent-primary)',
              }}
            >
              Today
            </span>
          </h4>
          <p
            style={{
              fontSize: '13.5px',
              color: 'var(--text-secondary)',
              maxWidth: '580px',
              margin: '0 auto 16px auto',
              lineHeight: 1.55,
            }}
          >
            Design and download high-resolution 2048px PNG or Vector SVG QR codes in seconds—100% free for commercial use.
          </p>
          <button
            type="button"
            onClick={onScrollToStudio}
            className="btn-primary"
            style={{ padding: '10px 24px', fontSize: '13px' }}
          >
            <span>Create Free QR Code Now</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );
}
