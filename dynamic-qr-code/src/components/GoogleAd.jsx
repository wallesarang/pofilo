import React, { useEffect, useRef } from 'react';

const ADSENSE_CLIENT_ID = 'ca-pub-8105209068746935';

export default function GoogleAd({
  adSlot,
  adFormat = 'auto',
  fullWidthResponsive = true,
  className = '',
  style = { display: 'block' },
  label = 'Advertisement',
}) {
  const adRef = useRef(null);
  const pushedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Push once per mounted ad container
    if (!pushedRef.current) {
      try {
        if (window.adsbygoogle) {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          pushedRef.current = true;
        }
      } catch (err) {
        // Silently catch ad-blocker or duplicate push errors
        console.debug('AdSense notice:', err?.message || err);
      }
    }
  }, [adSlot]);

  return (
    <div
      ref={adRef}
      className={`google-ad-wrapper ${className}`}
      style={{
        maxWidth: '100%',
        margin: '28px auto',
        padding: '12px 14px',
        borderRadius: '12px',
        backgroundColor: 'rgba(255, 255, 255, 0.015)',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        textAlign: 'center',
        overflow: 'hidden',
        minHeight: '90px',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {label && (
        <span
          style={{
            fontSize: '9.5px',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: 'var(--text-muted, #737373)',
            marginBottom: '8px',
            display: 'inline-block',
            fontWeight: 600,
          }}
        >
          {label}
        </span>
      )}

      <ins
        className="adsbygoogle"
        style={style}
        data-ad-client={ADSENSE_CLIENT_ID}
        {...(adSlot ? { 'data-ad-slot': adSlot } : {})}
        data-ad-format={adFormat}
        data-full-width-responsive={fullWidthResponsive ? 'true' : 'false'}
      />
    </div>
  );
}

