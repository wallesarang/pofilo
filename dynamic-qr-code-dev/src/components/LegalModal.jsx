import React from 'react';
import { X, ShieldCheck, FileText, CheckCircle2, ExternalLink } from 'lucide-react';

export default function LegalModal({ isOpen, mode, onClose }) {
  if (!isOpen) return null;

  const isPrivacy = mode === 'privacy';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(8px)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        className="surface-card"
        style={{
          maxWidth: '740px',
          width: '100%',
          maxHeight: '88vh',
          overflowY: 'auto',
          padding: '36px 30px',
          position: 'relative',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          backgroundColor: '#0E0E0E',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'var(--bg-subtle, #1A1A1A)',
            border: '1px solid var(--border-color, #262626)',
            color: 'var(--text-muted, #A3A3A3)',
            cursor: 'pointer',
            padding: '6px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'color 0.2s',
          }}
          aria-label="Close modal"
        >
          <X size={18} />
        </button>

        {isPrivacy ? (
          <div>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(34, 197, 94, 0.12)',
                  color: 'var(--accent-primary, #22C55E)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={20} />
              </div>
              <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#FFFFFF', margin: 0 }}>
                Privacy Policy
              </h2>
            </div>

            <p style={{ fontSize: '12px', color: 'var(--text-muted, #737373)', marginBottom: '22px' }}>
              Last Updated: November 4, 2026 • Compliant with Google AdSense Policies, GDPR, CCPA & COPPA
            </p>

            <div
              style={{
                fontSize: '13.5px',
                color: 'var(--text-secondary, #A3A3A3)',
                lineHeight: 1.7,
                display: 'flex',
                flexDirection: 'column',
                gap: '18px',
              }}
            >
              <p>
                At <strong>QRWALLA</strong> (<a href="https://www.qrwalla.in" style={{ color: 'var(--accent-primary, #22C55E)', textDecoration: 'none' }}>www.qrwalla.in</a>), accessible from <a href="https://www.qrwalla.in" style={{ color: 'var(--accent-primary, #22C55E)', textDecoration: 'none' }}>https://www.qrwalla.in</a>, the privacy of our visitors is of utmost importance to us. This Privacy Policy outlines the types of information that is collected and recorded by QRWALLA and how we use it.
              </p>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  1. Information We Collect
                </h4>
                <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <li>
                    <strong>Static QR Codes:</strong> 100% processed client-side in your web browser. The content (URL, vCard details, Wi-Fi password, plain text) is never stored on our servers or transmitted to third parties.
                  </li>
                  <li>
                    <strong>Dynamic QR Codes:</strong> When a dynamic QR code redirect link is scanned, we record anonymous analytical metadata including timestamp, HTTP referrer (e.g., Camera Scan, WhatsApp, Instagram), and generalized device classification (Mobile vs. Desktop). We do not record names, personal phone numbers, or individual tracking profiles.
                  </li>
                  <li>
                    <strong>Log Files:</strong> Like most standard website servers, QRWALLA uses log files. These include internet protocol (IP) addresses, browser types, Internet Service Providers (ISP), date/time stamps, and referring/exit pages to analyze trends, administer the site, and prevent fraudulent abuse.
                  </li>
                </ul>
              </div>

              {/* Crucial Google AdSense Disclosure */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(34, 197, 94, 0.04)',
                  border: '1px solid rgba(34, 197, 94, 0.2)',
                }}
              >
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '8px' }}>
                  2. Google AdSense & DoubleClick Cookie Policy
                </h4>
                <p style={{ marginBottom: '10px' }}>
                  Google is one of the third-party vendors on our site. Google uses cookies, known as DART cookies, to serve advertisements to our site visitors based upon their visit to <strong style={{ color: '#FFFFFF' }}>www.qrwalla.in</strong> and other sites on the internet.
                </p>
                <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <li>
                    Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to your website or other websites.
                  </li>
                  <li>
                    Google&apos;s use of advertising cookies enables it and its partners to serve ads to our users based on their visit to our sites and/or other sites on the Internet.
                  </li>
                  <li>
                    Users may opt out of personalized advertising by visiting Google Ads Settings at{' '}
                    <a
                      href="https://www.google.com/settings/ads"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--accent-primary, #22C55E)', textDecoration: 'underline' }}
                    >
                      https://www.google.com/settings/ads
                    </a>.
                  </li>
                  <li>
                    Alternatively, visitors can opt out of a third-party vendor&apos;s use of cookies for personalized advertising by visiting the Network Advertising Initiative opt-out page at{' '}
                    <a
                      href="https://www.aboutads.info/choices/"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--accent-primary, #22C55E)', textDecoration: 'underline' }}
                    >
                      www.aboutads.info/choices
                    </a>.
                  </li>
                </ul>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  3. Cookies and Web Beacons
                </h4>
                <p>
                  QRWALLA uses standard browser local storage and functional cookies to remember user preferences (such as dark mode theme selection and active generator settings). Third-party advertisers may also use cookies and web beacons on our site. You can choose to disable cookies through your individual browser options.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  4. CCPA / CPRA Privacy Rights (Do Not Sell My Personal Information)
                </h4>
                <p style={{ marginBottom: '6px' }}>
                  Under the California Consumer Privacy Act (CCPA) and CPRA, California consumers have the right to:
                </p>
                <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <li>Request disclosure of the categories and specific pieces of personal data collected.</li>
                  <li>Request the deletion of any personal data collected.</li>
                  <li>Request that a business not sell or share the consumer&apos;s personal data. <em>QRWALLA does not sell, rent, or trade personal data.</em></li>
                </ul>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  5. GDPR Data Protection Rights
                </h4>
                <p>
                  European Economic Area (EEA) and UK visitors are entitled to the full scope of GDPR rights: the right to access, rectification, erasure, restrict processing, object to processing, and data portability. To exercise any of these rights, please contact us.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  6. Children&apos;s Information (COPPA)
                </h4>
                <p>
                  Protecting children&apos;s privacy online is a priority. QRWALLA does not knowingly collect any Personal Identifiable Information from children under the age of 13. If you believe your child provided this information on our website, please contact us immediately.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  7. Contact Us
                </h4>
                <p>
                  If you have additional questions or require more information about our Privacy Policy, do not hesitate to contact us at{' '}
                  <a href="mailto:support@qrwalla.in" style={{ color: 'var(--accent-primary, #22C55E)' }}>
                    support@qrwalla.in
                  </a>{' '}
                  or visit the creator portfolio at{' '}
                  <a
                    href="https://www.5araang.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--accent-primary, #22C55E)' }}
                  >
                    https://www.5araang.in
                  </a>.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div>
            {/* Terms of Service */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(56, 189, 248, 0.12)',
                  color: '#38BDF8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FileText size={20} />
              </div>
              <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#FFFFFF', margin: 0 }}>
                Terms of Service
              </h2>
            </div>

            <p style={{ fontSize: '12px', color: 'var(--text-muted, #737373)', marginBottom: '22px' }}>
              Effective Date: November 4, 2026 • Free Open Architecture
            </p>

            <div
              style={{
                fontSize: '13.5px',
                color: 'var(--text-secondary, #A3A3A3)',
                lineHeight: 1.7,
                display: 'flex',
                flexDirection: 'column',
                gap: '18px',
              }}
            >
              <p>
                Welcome to <strong>QRWALLA</strong> (<a href="https://www.qrwalla.in" style={{ color: 'var(--accent-primary, #22C55E)', textDecoration: 'none' }}>www.qrwalla.in</a>). By accessing or using our website, QR generation services, or Smart App Opener tools, you agree to be bound by these Terms of Service.
              </p>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  1. Permitted Use & Commercial License
                </h4>
                <p>
                  QRWALLA grants you a worldwide, royalty-free, perpetual license to create, download, and distribute QR codes generated on the platform. All static QR codes and vector exports are 100% free for both personal and commercial use—including printed product packaging, books, flyers, restaurant menus, retail signage, and billboards.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  2. Acceptable Use & Prohibited Activities
                </h4>
                <p style={{ marginBottom: '6px' }}>
                  You agree to use QRWALLA only for lawful purposes. You are strictly prohibited from generating QR codes or deep links that:
                </p>
                <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <li>Direct scanners to malware, trojans, ransomware, or malicious downloads.</li>
                  <li>Facilitate phishing, identity theft, or deceptive credential harvesting.</li>
                  <li>Promote hate speech, illegal narcotics, or unlicensed financial fraud.</li>
                  <li>Violate the intellectual property or copyright of third parties.</li>
                </ul>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  3. Moderation & Dynamic Link Termination
                </h4>
                <p>
                  QRWALLA reserves the absolute right to inspect, pause, or permanently delete any dynamic short redirect link (<code>/r/:slug</code>) that is reported or detected violating our Acceptable Use policy.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  4. Third-Party Advertisements & External Links
                </h4>
                <p>
                  QRWALLA displays advertisements served through Google AdSense. We do not endorse or assume responsibility for any third-party products, services, or websites advertised on the platform or linked via user-created QR codes.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  5. Disclaimer of Warranties & Limitation of Liability
                </h4>
                <p>
                  QRWALLA is provided on an &ldquo;as-is&rdquo; and &ldquo;as-available&rdquo; basis without warranties of any kind. QRWALLA and its creators are not liable for any physical reprinting expenses, lost profits, or indirect damages arising from destination URL errors or network outages.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  6. Contact & Inquiries
                </h4>
                <p>
                  Questions regarding these Terms of Service may be sent to{' '}
                  <a href="mailto:support@qrwalla.in" style={{ color: 'var(--accent-primary, #22C55E)' }}>
                    support@qrwalla.in
                  </a>.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{
            marginTop: '28px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border-color, #262626)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '12px', color: 'var(--text-muted, #737373)' }}>
            QRWALLA.in • Created by{' '}
            <a
              href="https://www.5araang.in"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--accent-primary, #22C55E)', textDecoration: 'none' }}
            >
              5araang.in
            </a>
          </span>

          <button
            type="button"
            className="btn-primary"
            onClick={onClose}
            style={{ padding: '8px 20px', fontSize: '12px' }}
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
}
