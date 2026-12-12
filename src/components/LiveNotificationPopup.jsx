"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { FiArrowUpRight, FiX } from "react-icons/fi";

// Domain migration active window: 30 days starting Oct 29, 2026
const MIGRATION_START_DATE = new Date("2026-10-29T00:00:00Z").getTime();
const MIGRATION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export default function LiveNotificationPopup() {
  const [currentNotif, setCurrentNotif] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const timerRef = useRef(null);
  const autoDismissRef = useRef(null);

  const showNotification = (notif) => {
    if (!notif || !notif.title) return;
    setCurrentNotif(notif);
    setIsVisible(true);

    if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    autoDismissRef.current = setTimeout(() => {
      setIsVisible(false);
    }, 10000);
  };

  const dismissNotification = (e) => {
    if (e) e.stopPropagation();
    setIsVisible(false);
    if (currentNotif?.id) {
      try {
        const dismissed = JSON.parse(localStorage.getItem("sarang_dismissed_notifs") || "[]");
        if (!dismissed.includes(currentNotif.id)) {
          dismissed.push(currentNotif.id);
          localStorage.setItem("sarang_dismissed_notifs", JSON.stringify(dismissed.slice(-50)));
        }
      } catch {
        // Safe localStorage fallback
      }
    }
  };

  // Pause dismiss timer on hover
  useEffect(() => {
    if (isPaused) {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    } else if (isVisible) {
      autoDismissRef.current = setTimeout(() => {
        setIsVisible(false);
      }, 7000);
    }
    return () => {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    };
  }, [isPaused, isVisible]);

  // Fetch or generate domain-aware notification
  const checkLatestNotification = async (isInitial = false) => {
    try {
      const isWithin30Days = Date.now() - MIGRATION_START_DATE < MIGRATION_WINDOW_MS;
      const host = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
      const isLegacyHost = host.includes("sarang-space") || host.includes("sarangspace");
      const isNewHost = host.includes("5araang") || host.includes("5arang") || host.includes("localhost") || host.includes("127.0.0.1");

      const dismissed = JSON.parse(localStorage.getItem("sarang_dismissed_notifs") || "[]");
      let latest = null;

      // 1. Legacy domain redirect takes top priority for visitors still on sarang-space.site
      if (isWithin30Days && isLegacyHost) {
        const redirectNotice = {
          id: "domain-migration-redirect-30d",
          title: "We moved to www.5araang.in",
          message: "sarang-space.site has moved! Click here to visit our new official domain.",
          type: "domain_update",
          link: "https://www.5araang.in",
        };
        if (!dismissed.includes(redirectNotice.id)) {
          latest = redirectNotice;
        }
      }

      // 2. Fetch latest active broadcast from database (e.g. QRWALLA new free service, new projects, etc.)
      if (!latest) {
        const res = await fetch("/api/notifications?limit=5");
        const data = res.ok ? await res.json() : [];
        if (Array.isArray(data) && data.length > 0) {
          const dbCandidate = data.find((n) => n && !dismissed.includes(n.id));
          if (dbCandidate) {
            latest = dbCandidate;
          }
        }
      }

      // 3. Fallback: Show Free WhatsApp API announcement
      if (!latest && !dismissed.includes("whape-free-api-notice")) {
        latest = {
          id: "whape-free-api-notice",
          title: "Free WhatsApp API Available! ⚡",
          message: "Send alerts & OTPs with official Node, Python & Go SDKs. Get free API keys at whape.5araang.in",
          type: "service_update",
          link: "https://whape.5araang.in",
        };
      }

      // 4. Fallback: Show Dynamic QR open announcement for QRWALLA
      if (!latest && !dismissed.includes("qrwalla-dynamic-free-notice")) {
        latest = {
          id: "qrwalla-dynamic-free-notice",
          title: "Dynamic QR is Now Free! ⚡",
          message: "Free dynamic links & QR codes with live analytics at qrwalla.in",
          type: "service_update",
          link: "https://qrwalla.in",
        };
      }

      // 5. Fallback: Show 30-day new domain welcome if no active DB broadcast
      if (!latest && isWithin30Days && isNewHost) {
        const welcomeNotice = {
          id: "domain-migration-welcome-30d",
          title: "Welcome to 5araang.in! 🎉",
          message: "Thank you for visiting! Congratulations on finding our new official home.",
          type: "domain_welcome",
          link: "/",
        };
        if (!dismissed.includes(welcomeNotice.id)) {
          latest = welcomeNotice;
        }
      }

      if (latest && !dismissed.includes(latest.id)) {
        if (isInitial) {
          timerRef.current = setTimeout(() => {
            showNotification(latest);
          }, 1200);
        } else {
          showNotification(latest);
        }
      }
    } catch {
      // Quiet fail if network/api is offline
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    checkLatestNotification(true);

    const handleCustomBroadcast = (event) => {
      if (event.detail) {
        showNotification(event.detail);
      }
    };
    window.addEventListener("sarang:new-notification", handleCustomBroadcast);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
      window.removeEventListener("sarang:new-notification", handleCustomBroadcast);
    };
  }, []);

  if (!currentNotif) return null;

  const isExternal = currentNotif.link?.startsWith("http");
  const LinkComponent = isExternal ? "a" : Link;
  const linkProps = isExternal
    ? { href: currentNotif.link, target: currentNotif.type === "domain_update" ? "_self" : "_blank", rel: "noopener noreferrer" }
    : { href: currentNotif.link || "/" };

  const isDomainUpdate = currentNotif.type === "domain_update";
  const isDomainWelcome = currentNotif.type === "domain_welcome";

  return (
    <aside
      aria-label="Notification Pill"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`fixed top-20 right-4 sm:top-24 sm:right-8 z-50 transition-all duration-500 ease-out transform pointer-events-auto ${
        isVisible
          ? "translate-y-0 opacity-100 scale-100"
          : "-translate-y-3 opacity-0 scale-95 pointer-events-none"
      }`}
    >
      <div className="group flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-full bg-[#0d0d0d]/90 hover:bg-[#151515]/95 backdrop-blur-xl border border-white/10 hover:border-[#ff6b1a]/50 shadow-[0_10px_25px_rgba(0,0,0,0.7)] text-xs transition-all duration-300">
        
        {/* Pulsing indicator dot */}
        <span className="relative flex h-2 w-2 shrink-0">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
            isDomainWelcome ? "bg-amber-400" : isDomainUpdate ? "bg-emerald-400" : "bg-[#ff6b1a]"
          }`} />
          <span className={`relative inline-flex rounded-full h-2 w-2 ${
            isDomainWelcome ? "bg-amber-400" : isDomainUpdate ? "bg-emerald-400" : "bg-[#ff6b1a]"
          }`} />
        </span>

        {/* Clickable link */}
        <LinkComponent
          {...linkProps}
          onClick={dismissNotification}
          className="flex items-center gap-1.5 text-white/85 hover:text-white transition-colors"
        >
          {isDomainUpdate && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-mono uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
              New Domain
            </span>
          )}

          <span className="truncate max-w-[240px] sm:max-w-[420px] font-medium flex items-center gap-1.5">
            <strong className="text-white font-semibold truncate">{currentNotif.title}</strong>
            {currentNotif.message && (
              <span className="text-white/50 truncate text-[11px]">
                {currentNotif.message}
              </span>
            )}
          </span>

          <FiArrowUpRight
            size={13}
            className={`shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
              isDomainWelcome ? "text-amber-400" : isDomainUpdate ? "text-emerald-400" : "text-[#ff6b1a]"
            }`}
          />
        </LinkComponent>

        {/* Small close button */}
        <button
          onClick={dismissNotification}
          aria-label="Dismiss notification"
          className="p-1 rounded-full text-white/30 hover:text-white hover:bg-white/10 transition-colors ml-1"
        >
          <FiX size={12} />
        </button>

      </div>
    </aside>
  );
}
