import React, { useEffect, useState } from 'react';
import { resolveDestination, recordScanDetails, parseVCardString } from '../lib/qrService';
import AppOpenerScreen from './AppOpenerScreen';
import ActionCardScreen from './ActionCardScreen';
import VCardProfileScreen from './VCardProfileScreen';

/**
 * Ultra-Fast Direct Zero-Delay Redirect Handler
 * - Directly forwards visitor to target website with ZERO delay for regular web URLs.
 * - For Smart App Opener links, loads the native deep-link launcher bridge.
 * - For vCards, renders ultra-modern responsive Digital Profile Website on the site domain with full tracking.
 * - For Email, Phone, SMS, and Wi-Fi links, renders high-conversion Action Screen.
 */
export default function RedirectHandler({ slug, prefixType = null, onGoHome }) {
  const [appOpenerData, setAppOpenerData] = useState(null);
  const [actionData, setActionData] = useState(null);
  const [vcardData, setVcardData] = useState(null);
  const [isPausedQR, setIsPausedQR] = useState(null);

  // Guarantee ZERO ads on direct redirect routes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).pauseAdRequests = 1;
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function executeFastRedirect() {
      try {
        const referrer = typeof document !== 'undefined' ? document.referrer : '';
        const resolved = await resolveDestination(slug, referrer);

        if (!active) return;

        if (resolved && resolved.isPaused) {
          setIsPausedQR(resolved);
          return;
        }

        if (resolved && resolved.targetUrl) {
          let cType = resolved.contentType || 'url';
          if (prefixType === 'em' || prefixType === 'email') cType = 'email';
          if (prefixType === 'yt' || prefixType === 'youtube' || prefixType === 'app') cType = 'appopener';
          if (prefixType === 'wa' || prefixType === 'whatsapp') cType = 'whatsapp';
          if (prefixType === 'ph' || prefixType === 'tel' || prefixType === 'phone') cType = 'phone';
          if (prefixType === 'wi' || prefixType === 'wifi') cType = 'wifi';
          if (prefixType === 'vc' || prefixType === 'vcard') cType = 'vcard';
          if (prefixType === 'tx' || prefixType === 'text') cType = 'text';

          let forwardTarget = (resolved.targetUrl || '').trim();

          // Force vCard content type if payload is a vCard or routed through /r/vc/
          if (forwardTarget.startsWith('BEGIN:VCARD') || prefixType === 'vc' || prefixType === 'vcard') {
            cType = 'vcard';
          }

          const isAppOpener =
            cType !== 'vcard' &&
            !forwardTarget.startsWith('BEGIN:VCARD') &&
            (cType === 'appopener' || Boolean(resolved.metaData?.isAppOpener));

          // 1. Smart App Opener
          if (isAppOpener) {
            recordScanDetails(slug, referrer, 'app_open_page', resolved.recordId);
            setAppOpenerData(resolved);
            return;
          }

          // 2. Email Links (mailto:)
          if (cType === 'email' || forwardTarget.startsWith('mailto:')) {
            recordScanDetails(slug, referrer, 'scan', resolved.recordId);
            const cleanMailto = forwardTarget.startsWith('mailto:') ? forwardTarget : `mailto:${forwardTarget}`;
            const withoutPrefix = cleanMailto.replace(/^mailto:/i, '');
            const parts = withoutPrefix.split('?');
            const toEmail = decodeURIComponent(parts[0] || resolved.metaData?.email?.to || '');
            const params = new URLSearchParams(parts[1] || '');
            const subject = decodeURIComponent(params.get('subject') || resolved.metaData?.email?.subject || '');
            const body = decodeURIComponent(params.get('body') || resolved.metaData?.email?.body || '');

            setActionData({
              type: 'email',
              forwardTarget: cleanMailto,
              to: toEmail,
              subject,
              body,
              title: resolved.title || `Email: ${toEmail}`,
            });
            return;
          }

          // 3. Phone Call Links (tel:)
          if (cType === 'phone' || forwardTarget.startsWith('tel:')) {
            recordScanDetails(slug, referrer, 'scan', resolved.recordId);
            const cleanTel = forwardTarget.startsWith('tel:') ? forwardTarget : `tel:${forwardTarget}`;
            const phone = cleanTel.replace(/^tel:/i, '');
            setActionData({
              type: 'phone',
              forwardTarget: cleanTel,
              phone: resolved.metaData?.phone?.phone || phone,
              title: resolved.title || `Call: ${phone}`,
            });
            return;
          }

          // 4. SMS Links (sms:)
          if (cType === 'sms' || forwardTarget.startsWith('sms:')) {
            recordScanDetails(slug, referrer, 'scan', resolved.recordId);
            const withoutPrefix = forwardTarget.replace(/^sms:/i, '');
            const parts = withoutPrefix.split('?');
            const phone = decodeURIComponent(parts[0] || '');
            const params = new URLSearchParams(parts[1] || '');
            const message = decodeURIComponent(params.get('body') || '');
            setActionData({
              type: 'sms',
              forwardTarget,
              phone,
              message,
              title: resolved.title || `SMS: ${phone}`,
            });
            return;
          }

          // 5. Wi-Fi Links
          if (cType === 'wifi' || forwardTarget.startsWith('WIFI:')) {
            recordScanDetails(slug, referrer, 'scan', resolved.recordId);
            const ssid = resolved.metaData?.wifi?.ssid || forwardTarget.match(/S:([^;]*)/)?.[1] || '';
            const password = resolved.metaData?.wifi?.password || forwardTarget.match(/P:([^;]*)/)?.[1] || '';
            setActionData({
              type: 'wifi',
              forwardTarget,
              ssid,
              password,
              title: resolved.title || `Wi-Fi: ${ssid}`,
            });
            return;
          }

          // 6. Contact / vCard Links - Render rich digital profile website (NO external redirect!)
          if (cType === 'vcard' || forwardTarget.startsWith('BEGIN:VCARD')) {
            recordScanDetails(slug, referrer, 'scan', resolved.recordId);
            recordScanDetails(slug, referrer, 'vcard_view', resolved.recordId);
            const metaVc = resolved.metaData?.vcard || {};
            const parsedTarget = parseVCardString(forwardTarget);
            const fullName = metaVc.fullName || (metaVc.first ? `${metaVc.first} ${metaVc.last || ''}`.trim() : '') || parsedTarget.fullName || '';
            const phone = metaVc.phone || parsedTarget.phone || '';
            const email = metaVc.email || parsedTarget.email || '';
            const org = metaVc.org || parsedTarget.org || '';
            const jobTitle = metaVc.title || metaVc.jobTitle || parsedTarget.title || '';
            const website = metaVc.url || parsedTarget.url || '';
            const note = metaVc.note || parsedTarget.note || '';

            setVcardData({
              slug,
              forwardTarget,
              fullName,
              first: metaVc.first || parsedTarget.first || '',
              last: metaVc.last || parsedTarget.last || '',
              jobTitle,
              org,
              phone,
              email,
              website,
              note,
              title: resolved.title || fullName || 'Digital Business Card',
            });
            return;
          }

          // 7. Plain Text Note
          if (cType === 'text' || forwardTarget.startsWith('dicode:text:')) {
            recordScanDetails(slug, referrer, 'scan', resolved.recordId);
            const textContent = forwardTarget.replace(/^dicode:text:/, '');
            setActionData({
              type: 'text',
              forwardTarget,
              text: textContent,
              title: resolved.title || 'Text Note',
            });
            return;
          }

          // 8. WhatsApp Web Link
          if (cType === 'whatsapp' && !forwardTarget.startsWith('http')) {
            const cleanDigits = forwardTarget.replace(/[^0-9]/g, '');
            forwardTarget = `https://wa.me/${cleanDigits}`;
          }

          // 9. Standard Web HTTP/HTTPS Links
          if (!/^https?:\/\//i.test(forwardTarget)) {
            forwardTarget = `https://${forwardTarget.replace(/^[a-zA-Z0-9+.-]+:\/*/g, '')}`;
          }

          // Await scan recording into local store and Supabase database with keepalive
          try {
            await recordScanDetails(slug, referrer, 'scan', resolved.recordId);
          } catch {}

          // Flush network frame before navigating
          await new Promise((r) => setTimeout(r, 60));

          // Direct instant hop for standard web URLs
          window.location.replace(forwardTarget);
        } else {
          // If code not found, return to home after a brief moment
          setTimeout(() => {
            if (active && onGoHome) onGoHome();
          }, 800);
        }
      } catch (err) {
        if (active && onGoHome) onGoHome();
      }
    }

    if (slug) {
      executeFastRedirect();
    }
    return () => {
      active = false;
    };
  }, [slug, onGoHome]);

  // If QR code is paused by its owner: show clean 404 / paused screen
  if (isPausedQR) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#09090B',
          color: '#FAFAFA',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          textAlign: 'center',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            fontSize: '76px',
            fontWeight: 900,
            letterSpacing: '-0.04em',
            color: '#27272A',
            lineHeight: 1,
            marginBottom: '16px',
            fontFamily: 'monospace',
          }}
        >
          404
        </div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '11px',
            fontWeight: 800,
            color: '#EAB308',
            background: 'rgba(234, 179, 8, 0.1)',
            border: '1px solid rgba(234, 179, 8, 0.28)',
            borderRadius: '999px',
            padding: '3px 12px',
            marginBottom: '12px',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          ● QR Code Paused
        </div>
        <h1 style={{ fontSize: '18px', fontWeight: 700, color: '#FAFAFA', margin: '0 0 8px 0' }}>
          This QR code is currently paused
        </h1>
        <p style={{ fontSize: '13px', color: '#71717A', margin: 0, maxWidth: '340px', lineHeight: 1.5 }}>
          The owner has paused this dynamic QR code.
        </p>
      </div>
    );
  }

  // If Smart App Opener is detected, display the high-conversion launch bridge
  if (appOpenerData) {
    return (
      <AppOpenerScreen
        slug={slug}
        initialData={appOpenerData}
        isDirect={Boolean(appOpenerData.metaData?.directMode ?? true)}
        onGoHome={onGoHome}
      />
    );
  }

  // If vCard is detected, display full digital business card personal website (NO external redirect!)
  if (vcardData) {
    return (
      <VCardProfileScreen
        vcardData={vcardData}
        slug={slug}
        onGoHome={onGoHome}
      />
    );
  }

  // If non-HTTP action (Email, Phone, SMS, Wi-Fi, Text) is detected, display interactive Action Card
  if (actionData) {
    return (
      <ActionCardScreen
        actionData={actionData}
        onGoHome={onGoHome}
      />
    );
  }

  // Completely blank for regular links - ZERO delay!
  return null;
}
