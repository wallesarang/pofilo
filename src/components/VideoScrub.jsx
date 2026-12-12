"use client";
import { useEffect, useRef, useState } from "react";

const SECTION_IMAGES = [
  { id: null,              src: '/photo/hero.webp',    position: 'center center' }, // default / hero
  { id: 'about-section',  src: '/photo/about.webp',   position: 'center center' },
  { id: 'work-section',   src: '/photo/project.webp', position: 'center center' },
  { id: 'process-section', src: '/photo/project.webp', position: 'center center' },
  { id: 'contact-section', src: '/photo/contact.webp', position: 'center center' },
];

export default function VideoScrub() {
  const fwdRef = useRef(null);
  const revRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(true);
  const [fwdSrc, setFwdSrc] = useState(null);
  const [revSrc, setRevSrc] = useState(null);

  useEffect(() => {
    const checkMobile = () => {
      const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
      const isSmallScreen = window.innerWidth <= 1024;
      const mobileState = isTouch || isSmallScreen;
      setIsMobile(mobileState);
    };
    checkMobile();
    setMounted(true);

    window.addEventListener('resize', checkMobile, { passive: true });
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // ── CacheStorage API — Use cached blob immediately if present; otherwise stream URL & cache in background (never swap src mid-scroll) ──
  useEffect(() => {
    if (!mounted || isMobile) return;

    let cancelled = false;
    const createdBlobUrls = [];

    const resolveVideoSrc = async (url, setter) => {
      if (typeof window === "undefined" || !("caches" in window)) {
        if (!cancelled) setter(url);
        return;
      }
      try {
        const cache = await caches.open("sarang-video-cache-v2");
        const cached = await cache.match(url);
        if (cached && cached.ok) {
          const blob = await cached.blob();
          if (cancelled) return;
          const blobUrl = URL.createObjectURL(blob);
          createdBlobUrls.push(blobUrl);
          setter(blobUrl);
          return;
        }
        // Not cached yet: stream directly so playback starts immediately, then cache in background for next visit
        if (!cancelled) setter(url);
        fetch(url)
          .then((res) => {
            if (res.ok) cache.put(url, res.clone());
          })
          .catch(() => {});
      } catch (err) {
        console.warn("[VideoScrub CacheStorage]", err);
        if (!cancelled) setter(url);
      }
    };

    resolveVideoSrc("/videos/optimized.mp4", setFwdSrc);
    resolveVideoSrc("/videos/optimized-rev.mp4", setRevSrc);

    return () => {
      cancelled = true;
      createdBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [mounted, isMobile]);

  useEffect(() => {
    if (!mounted || isMobile || !fwdSrc || !revSrc) return;

    const fwd = fwdRef.current;
    const rev = revRef.current;
    if (!fwd || !rev) return;

    let duration   = 0;
    let raf        = null;
    let prevY      = window.scrollY;
    let prevT      = performance.now();
    let vel        = 0;
    let activeEl   = fwd;
    let idleSince  = 0;
    let idleSynced = false;
    let lastDir    = 0; // 1 = forward, -1 = reverse, 0 = idle

    const STOP_VEL = 3;
    const EDGE     = 0.08;

    // video completes when contact section midpoint reaches viewport centre
    let videoEndScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const calcVideoEnd = () => {
      const contact = document.getElementById("contact-section");
      if (contact) {
        videoEndScroll = Math.max(1, contact.offsetTop + contact.offsetHeight * 0.5 - window.innerHeight * 0.5);
      } else {
        videoEndScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      }
    };
    calcVideoEnd();
    window.addEventListener("load", calcVideoEnd, { once: true });

    const onResize = () => { calcVideoEnd(); };
    window.addEventListener("resize", onResize, { passive: true });

    const show = (el) => {
      if (activeEl === el) return;
      activeEl = el;
      fwd.style.opacity = el === fwd ? "1" : "0";
      rev.style.opacity = el === rev ? "1" : "0";
    };

    const safeSeek = (video, t) => {
      if (video.readyState < 1 || video.seeking) return;
      const clamped = Math.max(0, Math.min(duration, t));
      if (Math.abs(video.currentTime - clamped) < 0.03) return;
      video.currentTime = clamped;
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!duration) return;

      const dt      = Math.max((now - prevT) / 1000, 0.001);
      prevT         = now;
      const scrollY = window.scrollY;
      const instVel = (scrollY - prevY) / dt;
      vel           = vel * 0.75 + instVel * 0.25;
      prevY         = scrollY;

      const progress = Math.max(0, Math.min(1, scrollY / videoEndScroll));
      const tgt      = progress * duration;
      const revTgt   = Math.max(0, duration - tgt);
      const absVel   = Math.abs(vel);
      const atStart  = tgt <= EDGE;
      const atEnd    = progress >= 1;

      // ── PAST CONTACT: hold silently at end frame
      if (atEnd) {
        if (!fwd.paused) fwd.pause();
        if (!rev.paused) rev.pause();
        show(fwd);
        lastDir = 0;
        return;
      }

      // ── AT TOP: hold cleanly at start frame
      if (atStart && vel <= STOP_VEL) {
        if (!fwd.paused) fwd.pause();
        if (!rev.paused) rev.pause();
        show(fwd);
        safeSeek(fwd, 0);
        lastDir = 0;
        return;
      }

      // ── IDLE / STOPPED: pause active video without switching elements (no jump/stall)
      if (absVel < STOP_VEL) {
        if (!fwd.paused) fwd.pause();
        if (!rev.paused) rev.pause();
        lastDir = 0;

        if (!idleSince) idleSince = now;
        // Once settled for 150ms, silently pre-position the inactive video so reversing is instant
        if (!idleSynced && now - idleSince > 150) {
          idleSynced = true;
          if (activeEl === fwd) {
            safeSeek(rev, revTgt);
          } else {
            safeSeek(fwd, tgt);
          }
        }
        return;
      }

      idleSince  = 0;
      idleSynced = false;

      const invM = duration / videoEndScroll;

      // ── SCROLLING DOWN (FORWARD VIDEO)
      if (vel > 0) {
        if (!rev.paused) rev.pause();

        // Direction just flipped to forward: snap fwd to exact target before showing
        if (lastDir !== 1) {
          if (Math.abs(fwd.currentTime - tgt) > 0.08) safeSeek(fwd, tgt);
          lastDir = 1;
        }
        show(fwd);

        const diff = tgt - fwd.currentTime;
        if (Math.abs(diff) > 2.0) {
          safeSeek(fwd, tgt);
        } else if (diff > 0.015) {
          const baseRate = vel * invM;
          const targetRate = Math.min(8, Math.max(0.25, baseRate + diff * 2.2));
          const smoothRate = fwd.playbackRate + (targetRate - fwd.playbackRate) * 0.35;
          if (Math.abs(fwd.playbackRate - smoothRate) > 0.03) fwd.playbackRate = smoothRate;
          if (fwd.paused && !fwd.seeking) fwd.play().catch(() => {});
        } else {
          if (!fwd.paused) fwd.pause();
        }
        return;
      }

      // ── SCROLLING UP (REVERSE VIDEO)
      if (!fwd.paused) fwd.pause();

      // Use reverse video if buffered; otherwise gracefully seek forward video
      if (rev.readyState >= 2) {
        if (lastDir !== -1) {
          if (Math.abs(rev.currentTime - revTgt) > 0.08) safeSeek(rev, revTgt);
          lastDir = -1;
        }
        show(rev);

        const revDiff = revTgt - rev.currentTime;
        if (Math.abs(revDiff) > 2.0) {
          safeSeek(rev, revTgt);
        } else if (revDiff > 0.015) {
          const baseRate = absVel * invM;
          const targetRate = Math.min(8, Math.max(0.25, baseRate + revDiff * 2.2));
          const smoothRate = rev.playbackRate + (targetRate - rev.playbackRate) * 0.35;
          if (Math.abs(rev.playbackRate - smoothRate) > 0.03) rev.playbackRate = smoothRate;
          if (rev.paused && !rev.seeking) rev.play().catch(() => {});
        } else {
          if (!rev.paused) rev.pause();
        }
      } else {
        show(fwd);
        safeSeek(fwd, tgt);
      }
    };

    const onFwdEnded = () => { fwd.pause(); fwd.currentTime = duration; };
    const onRevEnded = () => { rev.pause(); rev.currentTime = duration; };
    fwd.addEventListener("ended", onFwdEnded);
    rev.addEventListener("ended", onRevEnded);

    const setup = () => {
      if (!fwd.duration || isNaN(fwd.duration)) return;
      duration = fwd.duration;
      const progress = Math.max(0, Math.min(1, window.scrollY / videoEndScroll));
      const initialTgt = progress * duration;
      fwd.currentTime = initialTgt;
      if (rev.readyState >= 1) {
        rev.currentTime = Math.max(0, duration - initialTgt);
      }
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onRevMeta = () => {
      if (!duration) return;
      const progress = Math.max(0, Math.min(1, window.scrollY / videoEndScroll));
      rev.currentTime = Math.max(0, duration - progress * duration);
    };

    if (fwd.readyState >= 1) setup();
    else fwd.addEventListener("loadedmetadata", setup, { once: true });

    if (rev.readyState >= 1) onRevMeta();
    else rev.addEventListener("loadedmetadata", onRevMeta, { once: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      fwd.removeEventListener("ended", onFwdEnded);
      rev.removeEventListener("ended", onRevEnded);
      fwd.removeEventListener("loadedmetadata", setup);
      rev.removeEventListener("loadedmetadata", onRevMeta);
    };
  }, [isMobile, mounted, fwdSrc, revSrc]);

  // Mobile scroll-driven state — updated directly via RAF, no React re-renders
  const mobileLayersRef = useRef([]); // refs to the bg divs, updated imperatively

  useEffect(() => {
    if (!isMobile) return;

    const TRANSITION_ZONE = 0.35; // fraction of section height used for transition

    const getIndex = () => {
      const scrollY = window.scrollY;
      const vh = window.innerHeight;
      for (let i = SECTION_IMAGES.length - 1; i >= 1; i--) {
        const el = document.getElementById(SECTION_IMAGES[i].id);
        if (el && scrollY + vh * 0.5 >= el.offsetTop) return i;
      }
      return 0;
    };

    const getProgress = (idx) => {
      // How far into the NEXT section's transition zone are we?
      const nextIdx = idx + 1;
      if (nextIdx >= SECTION_IMAGES.length) return 0;
      const nextEl = document.getElementById(SECTION_IMAGES[nextIdx].id);
      if (!nextEl) return 0;
      const sectionTop = nextEl.offsetTop;
      const zone = nextEl.offsetHeight * TRANSITION_ZONE;
      const scrollY = window.scrollY;
      const vh = window.innerHeight;
      const rel = (scrollY + vh * 0.5) - (sectionTop - zone);
      return Math.max(0, Math.min(1, rel / zone));
    };

    let rafId = null;
    let lastIdx = 0;
    let lastProg = 0;

    const frame = () => {
      rafId = requestAnimationFrame(frame);
      const idx  = getIndex();
      const prog = getProgress(idx); // 0→1 as next section approaches

      if (idx === lastIdx && Math.abs(prog - lastProg) < 0.001) return;
      lastIdx  = idx;
      lastProg = prog;

      const layers = mobileLayersRef.current;
      if (!layers.length) return;

      // Current section image: sits at 0, slides up as next section comes in
      const curLayer = layers[idx];
      const nxtLayer = layers[idx + 1];

      // Lazy-load bg image when layer is about to become visible
      const lazyLoad = (l) => {
        if (l && !l.style.backgroundImage && l.dataset.bg) {
          l.style.backgroundImage = `url(${l.dataset.bg})`;
        }
      };
      if (curLayer) lazyLoad(curLayer);
      if (nxtLayer) lazyLoad(nxtLayer);

      // Reset all layers
      layers.forEach((l, i) => {
        if (!l) return;
        if (i === idx) {
          l.style.transform = `translateY(${-(prog * 8)}%)`;
          l.style.opacity   = `${1 - prog * 0.6}`;
          l.style.zIndex    = '1';
        } else if (i === idx + 1 && nxtLayer) {
          l.style.transform = `translateY(${(1 - prog) * 100}%)`;
          l.style.opacity   = `${0.4 + prog * 0.6}`;
          l.style.zIndex    = '2';
        } else if (i < idx) {
          l.style.transform = 'translateY(-8%)';
          l.style.opacity   = '0';
          l.style.zIndex    = '0';
        } else {
          l.style.transform = 'translateY(100%)';
          l.style.opacity   = '0';
          l.style.zIndex    = '0';
        }
      });
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [isMobile, mounted]);

  // Never render on server — eliminates SSR/client hydration mismatch
  if (!mounted) {
    return (
      <div className="fixed inset-0 z-0 bg-[#080808]">
        {/* Ambient radial orange glow animation during initial SSR load */}
        <div 
          className="absolute inset-0 w-full h-full opacity-80 transition-opacity duration-1000"
          style={{
            background: 'radial-gradient(circle at 50% 35%, rgba(255, 107, 26, 0.22) 0%, rgba(8, 8, 8, 0.98) 75%)',
          }}
        />
        <div className="absolute inset-0 bg-black/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/15 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />
      </div>
    );
  }

  const cls = "absolute inset-0 w-full h-full object-cover";
  const sty = { willChange: "transform", transform: "translateZ(0)" };

  // Phone: scroll-driven parallax swipe — image moves WITH finger in real time
  if (isMobile) {
    return (
      <div className="fixed inset-0 z-0 overflow-hidden bg-[#080808]">
        {SECTION_IMAGES.map((sec, i) => (
          <div
            key={sec.id ?? i}
            ref={el => {
              mobileLayersRef.current[i] = el;
            }}
            className="absolute inset-0 w-full h-full"
            style={{
              backgroundImage: `url(${sec.src})`,
              backgroundSize: 'cover',
              backgroundPosition: sec.position || 'center center',
              transform: i === 0 ? 'translateY(0%)' : 'translateY(100%)',
              opacity: i === 0 ? 1 : 0,
              willChange: 'transform, opacity',
            }}
          />
        ))}
        <div className="absolute inset-0 bg-black/45 z-10" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/10 to-transparent z-10" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/25 z-10" />
      </div>
    );
  }

  // Desktop: Full scroll-scrubbing video experience with Ink Animation reveal
  return (
    <div className="fixed inset-0 z-0 bg-[#080808]">
      {/* Ambient radial orange brand glow background */}
      <div 
        className="absolute inset-0 w-full h-full opacity-70"
        style={{
          background: 'radial-gradient(circle at 50% 35%, rgba(255, 107, 26, 0.22) 0%, rgba(8, 8, 8, 0.98) 75%)',
        }}
      />
      <video ref={fwdRef} src={fwdSrc || undefined}
        className={cls} style={{ ...sty, opacity: 1 }}
        muted playsInline preload="auto"
        aria-hidden="true" tabIndex={-1} suppressHydrationWarning />
      <video ref={revRef} src={revSrc || undefined}
        className={cls} style={{ ...sty, opacity: 0 }}
        muted playsInline preload="auto"
        aria-hidden="true" tabIndex={-1} suppressHydrationWarning />
      <div className="absolute inset-0 bg-black/35" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/15 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />
    </div>
  );
}
