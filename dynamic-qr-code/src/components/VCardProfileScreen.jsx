import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Phone,
  Mail,
  Globe,
  Briefcase,
  Building,
  User,
  Download,
  Share2,
  Check,
  Copy,
  Sparkles,
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  QrCode as QrIcon,
  MessageCircle,
  MapPin,
  CheckCircle2
} from 'lucide-react';
import { ShinyButton } from './ui/shiny-button';
import { recordScanDetails, sanitizeUrl } from '../lib/qrService';
import '../styles/vcard-profile.css';

export default function VCardProfileScreen({ vcardData, slug, onGoHome }) {
  const [copiedKey, setCopiedKey] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [showQRModal, setShowQRModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const qrCanvasRef = useRef(null);

  const {
    fullName = '',
    first = '',
    last = '',
    jobTitle = '',
    org = '',
    phone = '',
    email = '',
    website = '',
    note = '',
    forwardTarget = '',
    title = '',
    photo = '',
    avatar = '',
    avatarUrl = '',
  } = vcardData || {};

  // Formatted display name & headline
  const displayName = fullName || [first, last].filter(Boolean).join(' ') || title || 'Contact Profile';
  const displayTitle = jobTitle || title || '';
  const photoUrl = photo || avatar || avatarUrl || '';

  // Compute initials for avatar
  const getInitials = () => {
    if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
    if (fullName) {
      const parts = fullName.trim().split(/\s+/);
      if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
      return parts[0].slice(0, 2).toUpperCase();
    }
    return 'VC';
  };

  // 1. Initial Page View Tracking (Both 'scan' and 'vcard_view')
  useEffect(() => {
    if (slug) {
      const ref = typeof document !== 'undefined' ? document.referrer : '';
      recordScanDetails(slug, ref, 'vcard_view');
    }
  }, [slug]);

  // Render QR Canvas when component loads
  useEffect(() => {
    if (qrCanvasRef.current && typeof window !== 'undefined') {
      const currentUrl = window.location.href;
      QRCode.toCanvas(
        qrCanvasRef.current,
        currentUrl,
        {
          width: 160,
          margin: 1,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        },
        (err) => {
          if (err) console.error('Error generating card QR:', err);
        }
      );
    }
  }, [showQRModal]);


  // Show Toast
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Copy to clipboard helper
  const copyText = async (text, key, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(`${label} copied to clipboard!`);
      if (slug) {
        recordScanDetails(slug, document.referrer || '', `vcard_copy_${key}`);
      }
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedKey(key);
      showToast(`${label} copied to clipboard!`);
      if (slug) {
        recordScanDetails(slug, document.referrer || '', `vcard_copy_${key}`);
      }
      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  // Build clean vCard standard RFC 6350 payload with parsed First/Last name
  const getStandardVCardPayload = () => {
    if (forwardTarget && forwardTarget.startsWith('BEGIN:VCARD')) {
      return forwardTarget;
    }

    let parsedFirst = first;
    let parsedLast = last;
    if (!parsedFirst && !parsedLast && displayName) {
      const parts = displayName.trim().split(/\s+/);
      if (parts.length > 1) {
        parsedFirst = parts.slice(0, -1).join(' ');
        parsedLast = parts[parts.length - 1];
      } else {
        parsedFirst = displayName;
        parsedLast = '';
      }
    }

    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${displayName}`,
      `N:${parsedLast || ''};${parsedFirst || ''};;;`,
    ];
    if (jobTitle) lines.push(`TITLE:${jobTitle}`);
    if (org) lines.push(`ORG:${org}`);
    if (phone) lines.push(`TEL;TYPE=CELL,VOICE:${phone}`);
    if (email) lines.push(`EMAIL;TYPE=INTERNET,HOME:${email}`);
    if (website) lines.push(`URL:${sanitizeUrl(website)}`);
    if (note) lines.push(`NOTE:${note}`);
    lines.push('END:VCARD');
    return lines.join('\r\n');
  };

  // Directly Open or Save Contact Card on Phone / Desktop
  const handleSaveContact = async () => {
    setIsSaving(true);
    try {
      const vcardContent = getStandardVCardPayload();
      const cleanFileName = `${displayName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'contact'}.vcf`;

      // Detect mobile environment
      const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      const isIOS = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);

      // On mobile: Attempt direct native contact open via Web Share or direct stream
      if (isMobile) {
        // 1. Web Share API with File (Native Contacts prompt on iOS 15+ & Android)
        if (typeof File !== 'undefined' && navigator.canShare) {
          const vcfFile = new File([vcardContent], cleanFileName, { type: 'text/vcard' });
          if (navigator.canShare({ files: [vcfFile] })) {
            try {
              await navigator.share({
                files: [vcfFile],
                title: displayName,
              });
              setIsSaving(false);
              setIsSaved(true);
              if (slug) recordScanDetails(slug, document.referrer || '', 'vcard_save');
              setTimeout(() => setIsSaved(false), 3000);
              return;
            } catch (shareErr) {
              if (shareErr.name === 'AbortError') {
                setIsSaving(false);
                return;
              }
              console.warn('Share API failed, falling back to direct stream:', shareErr);
            }
          }
        }

        // 2. Direct iOS Safari vCard stream: Safari intercepts text/vcard data URI and directly opens the native Contacts modal
        if (isIOS) {
          const encodedVCard = encodeURIComponent(vcardContent);
          window.location.href = `data:text/vcard;charset=utf-8,${encodedVCard}`;
          setIsSaving(false);
          setIsSaved(true);
          showToast('Opening contact on phone...');
          if (slug) recordScanDetails(slug, document.referrer || '', 'vcard_save');
          setTimeout(() => setIsSaved(false), 3000);
          return;
        }
      }

      // 3. Android & Desktop fallback: Direct Blob Download
      const blob = new Blob([vcardContent], { type: 'text/vcard;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = cleanFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setIsSaving(false);
      setIsSaved(true);
      showToast('Contact downloaded! Open to prefill your phone contacts.');

      // Track Contact Card Download
      if (slug) {
        recordScanDetails(slug, document.referrer || '', 'vcard_save');
      }

      setTimeout(() => {
        setIsSaved(false);
      }, 3000);
    } catch (err) {
      console.error('Failed to save contact:', err);
      setIsSaving(false);
    }
  };

  // Track & Launch Phone Call
  const handleCall = () => {
    if (!phone) return;
    if (slug) {
      recordScanDetails(slug, document.referrer || '', 'vcard_call');
    }
    const cleanTel = phone.startsWith('tel:') ? phone : `tel:${phone}`;
    window.location.href = cleanTel;
  };

  // Track & Launch WhatsApp
  const handleWhatsApp = () => {
    if (!phone) return;
    if (slug) {
      recordScanDetails(slug, document.referrer || '', 'vcard_whatsapp');
    }
    const cleanDigits = phone.replace(/[^0-9]/g, '');
    const waUrl = `https://wa.me/${cleanDigits}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  // Track & Launch Email
  const handleEmail = () => {
    if (!email) return;
    if (slug) {
      recordScanDetails(slug, document.referrer || '', 'vcard_email');
    }
    const cleanMail = email.startsWith('mailto:') ? email : `mailto:${email}`;
    window.location.href = cleanMail;
  };

  // Track & Launch Website
  const handleWebsite = () => {
    if (!website) return;
    if (slug) {
      recordScanDetails(slug, document.referrer || '', 'vcard_website_click');
    }
    const cleanUrl = sanitizeUrl(website);
    window.open(cleanUrl, '_blank', 'noopener,noreferrer');
  };

  // Track & Share Profile
  const handleShare = async () => {
    if (slug) {
      recordScanDetails(slug, document.referrer || '', 'vcard_share');
    }
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${displayName} - Digital Contact Card`,
          text: `Connect with ${displayName}${org ? ` (${org})` : ''}`,
          url: shareUrl,
        });
        showToast('Profile shared successfully!');
        return;
      } catch (e) {
        // Fallback to copy link
      }
    }
    copyText(shareUrl, 'share_url', 'Profile link');
  };

  return (
    <div className="vcard-page-wrapper">
      {/* Dynamic Background Lighting Effects */}
      <div className="vcard-ambient-glow" />
      <div className="vcard-ambient-glow-bottom" />

      <div className="vcard-container">
        {/* Real Smart Business Card Hero */}
        <section className="vcard-hero-card">
          {/* Card Top Bar: Clean right-aligned Share button */}
          <div className="vcard-card-top-bar">
            <span className="vcard-card-brand-label">Contact Card</span>
            <button
              onClick={handleShare}
              className="vcard-card-share-btn"
              title="Share Contact Profile"
            >
              <Share2 size={13} />
              <span>Share</span>
            </button>
          </div>

          {/* Card Identity: Left-Aligned Clean Typography */}
          <div className="vcard-identity-text">
            <h1 className="vcard-name">
              {displayName}
            </h1>

            {displayTitle && (
              <div className="vcard-headline">
                {displayTitle}
              </div>
            )}

            {org && (
              <div className="vcard-org-wrapper">
                <span className="vcard-org-tag">
                  <Building size={12} />
                  <span>{org}</span>
                </span>
              </div>
            )}
          </div>

          {/* Primary CTA Row: Tap to Save Contact + Show QR Button */}
          <div className="vcard-card-actions-row">
            <ShinyButton
              onClick={handleSaveContact}
              className={`vcard-shiny-save-cta ${isSaved ? 'is-saved' : ''} ${isSaving ? 'is-saving' : ''}`}
            >
              {isSaved ? (
                <>
                  <CheckCircle2 size={18} />
                  <span>Contact Saved!</span>
                </>
              ) : isSaving ? (
                <>
                  <span className="vcard-spinner" />
                  <span>Saving Contact...</span>
                </>
              ) : (
                <>
                  <Download size={18} />
                  <span>Tap to Save Contact</span>
                </>
              )}
            </ShinyButton>

            <ShinyButton
              onClick={() => setShowQRModal(!showQRModal)}
              className={`vcard-card-qr-shiny-btn ${showQRModal ? 'active' : ''}`}
              title={showQRModal ? 'Hide QR Code' : 'Show QR Code'}
              id="vcard-card-btn-show-qr"
              aria-label="Toggle QR Code"
            >
              <QrIcon size={22} />
            </ShinyButton>
          </div>

          {/* Hidden Web NFC / NDEF Data Node */}
          <div
            id="nfc-digital-card-payload"
            aria-hidden="true"
            style={{ display: 'none' }}
            data-nfc-protocol="ndef"
            data-nfc-type="text/vcard"
            data-nfc-url={typeof window !== 'undefined' ? window.location.href : ''}
            data-nfc-payload={getStandardVCardPayload()}
          />
        </section>

        {/* Quick Action Circles Grid */}
        <section className="vcard-quick-actions">
          {phone && (
            <div className="vcard-action-circle-item">
              <ShinyButton
                onClick={handleCall}
                className="vcard-action-shiny-btn action-call"
                title="Call Phone"
                id="vcard-btn-call"
                aria-label="Call Phone"
              >
                <Phone size={21} />
              </ShinyButton>
              <span className="vcard-action-circle-label">Call</span>
            </div>
          )}

          {phone && (
            <div className="vcard-action-circle-item">
              <ShinyButton
                onClick={handleWhatsApp}
                className="vcard-action-shiny-btn action-whatsapp"
                title="WhatsApp Message"
                id="vcard-btn-whatsapp"
                aria-label="WhatsApp Message"
              >
                <MessageCircle size={21} />
              </ShinyButton>
              <span className="vcard-action-circle-label">WhatsApp</span>
            </div>
          )}

          {email && (
            <div className="vcard-action-circle-item">
              <ShinyButton
                onClick={handleEmail}
                className="vcard-action-shiny-btn action-email"
                title="Send Email"
                id="vcard-btn-email"
                aria-label="Send Email"
              >
                <Mail size={21} />
              </ShinyButton>
              <span className="vcard-action-circle-label">Email</span>
            </div>
          )}

          {website && (
            <div className="vcard-action-circle-item">
              <ShinyButton
                onClick={handleWebsite}
                className="vcard-action-shiny-btn action-web"
                title="Visit Website"
                id="vcard-btn-website"
                aria-label="Visit Website"
              >
                <Globe size={21} />
              </ShinyButton>
              <span className="vcard-action-circle-label">Website</span>
            </div>
          )}
        </section>

        {/* Bento Detailed Info Card */}
        <section className="vcard-bento-section">
          {phone && (
            <div className="vcard-info-row">
              <div className="vcard-info-left">
                <div className="vcard-info-icon-box">
                  <Phone size={18} />
                </div>
                <div className="vcard-info-texts">
                  <div className="vcard-info-label">Mobile Phone</div>
                  <div className="vcard-info-val">
                    <a
                      href={`tel:${phone}`}
                      onClick={() => slug && recordScanDetails(slug, document.referrer || '', 'vcard_call')}
                      style={{ color: '#0f172a', textDecoration: 'none' }}
                    >
                      {phone}
                    </a>
                  </div>
                </div>
              </div>
              <div className="vcard-info-actions">
                <button
                  onClick={() => copyText(phone, 'phone', 'Phone number')}
                  className={`vcard-copy-btn ${copiedKey === 'phone' ? 'copied' : ''}`}
                >
                  {copiedKey === 'phone' ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedKey === 'phone' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {email && (
            <div className="vcard-info-row">
              <div className="vcard-info-left">
                <div className="vcard-info-icon-box">
                  <Mail size={18} />
                </div>
                <div className="vcard-info-texts">
                  <div className="vcard-info-label">Email Address</div>
                  <div className="vcard-info-val">
                    <a
                      href={`mailto:${email}`}
                      onClick={() => slug && recordScanDetails(slug, document.referrer || '', 'vcard_email')}
                      style={{ color: '#0f172a', textDecoration: 'none' }}
                    >
                      {email}
                    </a>
                  </div>
                </div>
              </div>
              <div className="vcard-info-actions">
                <button
                  onClick={() => copyText(email, 'email', 'Email address')}
                  className={`vcard-copy-btn ${copiedKey === 'email' ? 'copied' : ''}`}
                >
                  {copiedKey === 'email' ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedKey === 'email' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {website && (
            <div className="vcard-info-row">
              <div className="vcard-info-left">
                <div className="vcard-info-icon-box">
                  <Globe size={18} />
                </div>
                <div className="vcard-info-texts">
                  <div className="vcard-info-label">Website / Portfolio</div>
                  <div className="vcard-info-val">
                    <a
                      href={sanitizeUrl(website)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vcard-info-val-link"
                      onClick={() => slug && recordScanDetails(slug, document.referrer || '', 'vcard_website_click')}
                    >
                      <span>{website.replace(/^https?:\/\//i, '')}</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
              <div className="vcard-info-actions">
                <button
                  onClick={() => copyText(website, 'website', 'Website link')}
                  className={`vcard-copy-btn ${copiedKey === 'website' ? 'copied' : ''}`}
                >
                  {copiedKey === 'website' ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedKey === 'website' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {org && (
            <div className="vcard-info-row">
              <div className="vcard-info-left">
                <div className="vcard-info-icon-box">
                  <Briefcase size={18} />
                </div>
                <div className="vcard-info-texts">
                  <div className="vcard-info-label">Company & Role</div>
                  <div className="vcard-info-val">
                    {jobTitle ? `${jobTitle} at ` : ''}{org}
                  </div>
                </div>
              </div>
            </div>
          )}

          {note && (
            <div className="vcard-info-row">
              <div className="vcard-info-left">
                <div className="vcard-info-icon-box">
                  <User size={18} />
                </div>
                <div className="vcard-info-texts">
                  <div className="vcard-info-label">Bio / Note</div>
                  <div className="vcard-info-val" style={{ fontSize: '13px', color: '#475569', fontWeight: 400 }}>
                    {note}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* QR Code Exchange Card */}
        {showQRModal && (
          <section className="vcard-qr-box">
            <h3 className="vcard-qr-title">Share or Scan Contact</h3>
            <p className="vcard-qr-desc">
              Scan this QR code with any smartphone camera to view or save this contact.
            </p>
            <div className="vcard-qr-canvas-holder">
              <canvas ref={qrCanvasRef} />
            </div>
            <div>
              <button
                onClick={() => copyText(window.location.href, 'qr_url', 'Profile URL')}
                className={`vcard-copy-btn ${copiedKey === 'qr_url' ? 'copied' : ''}`}
                style={{ display: 'inline-flex', padding: '8px 16px', fontSize: '13px' }}
              >
                {copiedKey === 'qr_url' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'qr_url' ? 'URL Copied!' : 'Copy Contact URL'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="vcard-footer">
          <Sparkles size={12} color="var(--accent-primary, #22C55E)" />
          <span>Powered by</span>
          <a href="/">QRWALLA.in</a>
        </footer>
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="vcard-toast">
          <CheckCircle2 size={18} color="#ffffff" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
