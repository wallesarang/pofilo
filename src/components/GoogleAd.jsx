"use client";
import React, { useEffect, useRef } from "react";

export default function GoogleAd({
  adSlot,
  adFormat = "auto",
  fullWidthResponsive = true,
  className = "",
  style = { display: "block" }
}) {
  const client = process.env.NEXT_PUBLIC_GOOGLE_ADSENSE_ID;
  const adRef = useRef(null);

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.adsbygoogle && client && adSlot) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (e) {
      console.warn("AdSense push:", e.message);
    }
  }, [client, adSlot]);

  if (!client || !adSlot) {
    return null;
  }

  return (
    <div className={`google-ad-container overflow-hidden my-4 ${className}`} ref={adRef}>
      <ins
        className="adsbygoogle"
        style={style}
        data-ad-client={client}
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        data-full-width-responsive={fullWidthResponsive ? "true" : "false"}
      />
    </div>
  );
}
