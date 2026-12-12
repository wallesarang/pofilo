import React from 'react';
import { BookOpen, Clock, ArrowRight } from 'lucide-react';

export const BLOG_POSTS = [
  {
    id: 'create-100-free-qr-code-never-expires',
    slug: 'create-100-percent-free-qr-code-that-never-expires-no-signup',
    title: 'How to Create a 100% Free QR Code That Never Expires (No Sign-Up Required)',
    category: 'Essential Guide',
    date: 'November 12, 2026',
    readTime: '7 min read',
    excerpt:
      'Step-by-step technical guide to generating permanent, non-expiring Static QR codes online with zero account registration, custom vector SVG output, and commercial usage rights.',
  },
  {
    id: 'best-free-qr-code-generators-compared',
    slug: 'best-free-qr-code-generators-compared-qrwalla-qrcode-monkey-adobe-canva',
    title: 'Best Free QR Code Generators Compared: QRWALLA vs. QRCode Monkey, Adobe & Canva',
    category: 'Comparison',
    date: 'November 10, 2026',
    readTime: '8 min read',
    excerpt:
      'An objective technical comparison of the top free QR code generators online—evaluating vector SVG export quality, sign-up requirements, custom styling, dynamic links, and native App Opener deep links.',
  },
  {
    id: 'static-vs-dynamic',
    slug: 'static-vs-dynamic-qr-codes',
    title: 'Static vs. Dynamic QR Codes: Everything You Need to Know Before Printing',
    category: 'Technical Guide',
    date: 'November 8, 2026',
    readTime: '6 min read',
    excerpt:
      'Learn the architectural differences between Static and Dynamic QR codes, including matrix density, redirect latency, scan analytics, and when to use each for print packaging or marketing.',
  },
  {
    id: 'app-opener-deep-links',
    slug: 'how-app-opener-deep-links-boost-conversions',
    title: 'How Smart App Opener Deep Links Boost YouTube & Instagram Conversions by 10x',
    category: 'Mobile Deep Linking',
    date: 'November 6, 2026',
    readTime: '6 min read',
    excerpt:
      'Discover why standard social links fail inside in-app browsers (WebViews) and how native mobile deep links (Android Intent & iOS URL schemes) dramatically increase subscribers and engagement.',
  },
  {
    id: 'commercial-use-qr-codes-guide',
    slug: 'free-qr-code-generator-for-commercial-use-packaging-menus',
    title: 'Free QR Codes for Commercial Use: Packaging, Restaurant Menus & Business Cards',
    category: 'Commercial Print',
    date: 'November 4, 2026',
    readTime: '7 min read',
    excerpt:
      'Complete commercial licensing and production guide for printing free QR codes on retail packaging, GS1/product labels, restaurant table menus, and corporate business cards.',
  },
  {
    id: 'qr-design-best-practices',
    slug: 'best-practices-qr-code-design',
    title: '5 Golden Rules for QR Code Design: High Contrast, Vector SVG & Scannability',
    category: 'Design & Print Engineering',
    date: 'November 2, 2026',
    readTime: '7 min read',
    excerpt:
      'Master the optical engineering rules of custom QR code design: WCAG luminance contrast, inverted color pitfalls, 4-module quiet zones, distance-to-size ratios, and logo error correction.',
  },
  {
    id: 'whatsapp-qr-code-guide',
    slug: 'whatsapp-qr-code-generator-guide-customer-support-sales',
    title: 'How to Create a WhatsApp QR Code with Pre-Filled Messages for Customer Support & Sales',
    category: 'WhatsApp & Commerce',
    date: 'October 29, 2026',
    readTime: '6 min read',
    excerpt:
      'Learn how to generate free WhatsApp Click-to-Chat QR codes using the official wa.me protocol with pre-filled inquiry messages for retail stores, restaurants, and e-commerce packaging.',
  },
  {
    id: 'vcard-qr-code-guide',
    slug: 'digital-vcard-qr-code-business-cards-complete-guide',
    title: 'Digital vCard QR Codes for Business Cards: Networking & Contact Sharing Guide',
    category: 'Networking & vCard',
    date: 'October 25, 2026',
    readTime: '6 min read',
    excerpt:
      'Understand the RFC 6350 / vCard 3.0 specification and learn how to create offline-ready Digital Business Card QR codes that save straight into iOS and Android Contacts.',
  },
  {
    id: 'wifi-qr-code-guide',
    slug: 'wifi-qr-code-generator-share-network-without-passwords',
    title: 'Wi-Fi QR Code Generator Guide: Share Guest Wi-Fi Securely Without Typing Passwords',
    category: 'Wi-Fi & Hospitality',
    date: 'October 20, 2026',
    readTime: '5 min read',
    excerpt:
      'How to create a free Wi-Fi QR code using the WPA/WPA2/WPA3 URI standard so guests, café customers, and Airbnb visitors can join your Wi-Fi network with a single scan.',
  },
  {
    id: 'error-correction-levels-guide',
    slug: 'qr-code-error-correction-levels-l-m-q-h-explained',
    title: 'QR Code Error Correction Levels (L, M, Q, H) & Reed-Solomon Math Explained',
    category: 'Engineering & Specs',
    date: 'October 15, 2026',
    readTime: '6 min read',
    excerpt:
      'Deep technical guide to QR code Reed-Solomon error correction levels L (7%), M (15%), Q (25%), and H (30%)—how they work and which level to choose for logos and outdoor print.',
  },
];

export default function BlogSection() {
  return (
    <section style={{ margin: '56px 0 40px 0' }} id="blog-section">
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
          <BookOpen size={12} />
          <span>Knowledge, Comparisons &amp; Guides</span>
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
          QR Code Guides, Comparisons &amp;{' '}
          <span
            className="font-serif-italic"
            style={{
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
              fontWeight: 500,
              color: 'var(--accent-primary)',
            }}
          >
            Best Practices
          </span>
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          In-depth technical tutorials on creating 100% free non-expiring QR codes, ISO/IEC 18004 error correction, commercial packaging standards, and native mobile deep linking.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '18px',
        }}
      >
        {BLOG_POSTS.map((post) => (
          <article
            key={post.id}
            className="surface-card"
            style={{
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'transform 0.15s ease, border-color 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = 'var(--accent-border)';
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
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                }}
              >
                <span
                  style={{
                    padding: '3px 9px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--accent-subtle)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent-primary)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  {post.category}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={12} />
                  <span>{post.readTime}</span>
                </div>
              </div>

              <h3
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)',
                  lineHeight: 1.4,
                  marginBottom: '10px',
                }}
              >
                <a
                  href={`/blog/${post.slug}`}
                  style={{ color: 'inherit', textDecoration: 'none' }}
                >
                  {post.title}
                </a>
              </h3>

              <p
                style={{
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.6,
                  marginBottom: '18px',
                }}
              >
                {post.excerpt}
              </p>
            </div>

            <a
              href={`/blog/${post.slug}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '14px',
                borderTop: '1px solid var(--border-color)',
                fontSize: '12.5px',
                fontWeight: 600,
                color: 'var(--accent-primary)',
                textDecoration: 'none',
              }}
            >
              <span>Read Full Guide</span>
              <ArrowRight size={14} />
            </a>
          </article>
        ))}
      </div>

      <div style={{ textAlign: 'center', marginTop: '28px' }}>
        <a
          href="/blog"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 20px',
            borderRadius: '999px',
            backgroundColor: 'var(--bg-subtle, #141414)',
            border: '1px solid var(--border-color, #262626)',
            color: 'var(--text-primary, #EEEEEE)',
            fontSize: '13px',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          <span>Explore Full Knowledge Hub &amp; Documentation</span>
          <ArrowRight size={14} />
        </a>
      </div>
    </section>
  );
}
