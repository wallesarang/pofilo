"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  FiArrowUpRight,
  FiZap,
  FiShield,
  FiDatabase,
  FiRefreshCw,
  FiCpu,
  FiExternalLink,
  FiCheckCircle,
  FiSliders,
} from "react-icons/fi";

export default function QrRedirectView() {
  const [targetUrl, setTargetUrl] = useState("http://localhost:5174");
  const [countdown, setCountdown] = useState(4);
  const [autoRedirect, setAutoRedirect] = useState(false);

  useEffect(() => {
    // In browser, check if custom dynamic QR URL is stored or fallback to running Vite port
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("DYNAMIC_QR_URL");
      if (saved) {
        setTargetUrl(saved);
      } else {
        setTargetUrl("http://localhost:5174");
      }
    }
  }, []);

  useEffect(() => {
    if (!autoRedirect) return;
    if (countdown <= 0) {
      window.location.href = targetUrl;
      return;
    }
    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoRedirect, countdown, targetUrl]);

  return (
    <div className="relative min-h-[85vh] flex items-center justify-center pt-28 pb-20 px-4 md:px-8 text-white selection:bg-[#ff6b1a] selection:text-black">
      {/* Ambient background glows */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-[#ff6b1a]/10 blur-[180px] pointer-events-none rounded-full" />
      <div className="absolute bottom-10 right-1/4 w-[350px] h-[350px] bg-orange-600/5 blur-[160px] pointer-events-none rounded-full" />

      <div className="relative z-10 max-w-4xl w-full mx-auto">
        {/* Top Breadcrumb / Category */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <span className="text-[11px] font-mono text-[#ff6b1a] tracking-[0.3em] uppercase font-semibold">
            Services // Free Utilities
          </span>
          <span className="w-6 h-px bg-[#ff6b1a]/40" />
          <span className="text-[10px] text-white/40 font-mono uppercase tracking-widest">
            Graduated to Standalone Vite Platform
          </span>
        </div>

        {/* Main Portal Card */}
        <div className="relative p-8 md:p-12 rounded-3xl bg-white/[0.02] border border-white/10 backdrop-blur-2xl shadow-2xl overflow-hidden text-center">
          {/* Subtle Grid Accent */}
          <div
            className="absolute inset-0 opacity-[0.03] pointer-events-none"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
              backgroundSize: "24px 24px",
            }}
          />

          {/* Glowing Status Badge */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#ff6b1a]/10 border border-[#ff6b1a]/30 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#ff6b1a] animate-ping" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#ff6b1a]">
              DICODE • OPEN SOURCE QR PLATFORM
            </span>
          </div>

          <h1 className="text-3xl md:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white mb-4">
            DiCode QR Studio <span className="text-[#ff6b1a]">.</span>
          </h1>

          <p className="text-sm md:text-base text-white/60 font-light max-w-2xl mx-auto mb-8 leading-relaxed">
            The previous static generator has graduated into <strong className="text-white font-semibold">DiCode</strong>,
            an open-source platform for static and dynamic QR codes with real-time visitor traffic analytics,
            editable target destinations, and zero ads.
          </p>

          {/* Redirection Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-[#ff6b1a] hover:bg-[#ff7d3b] text-black font-extrabold text-xs uppercase tracking-widest transition-all duration-300 shadow-xl shadow-[#ff6b1a]/25 flex items-center justify-center gap-2 group hover:scale-[1.02]"
            >
              <span>Launch DiCode Platform</span>
              <FiArrowUpRight
                size={18}
                className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>

            <Link
              href="/services"
              className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs uppercase tracking-widest border border-white/10 transition-all flex items-center justify-center gap-2"
            >
              <span>Back to Services</span>
            </Link>
          </div>

          {/* Quick Config Modal Trigger / Target info */}
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5 max-w-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-left mb-10">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 flex items-center justify-center text-[#ff6b1a]">
                <FiCpu size={16} />
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                  Target Destination URL
                </p>
                <code className="text-xs font-mono text-[#ff6b1a]">{targetUrl}</code>
              </div>
            </div>

            <button
              onClick={() => {
                const url = prompt(
                  "Enter Dynamic QR App URL (e.g., http://localhost:5173 or your production domain):",
                  targetUrl
                );
                if (url) {
                  setTargetUrl(url);
                  localStorage.setItem("DYNAMIC_QR_URL", url);
                }
              }}
              className="text-[11px] font-mono text-white/50 hover:text-white px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-all"
            >
              Change URL
            </button>
          </div>

          {/* Architectural Feature Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left pt-8 border-t border-white/10">
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
              <div className="w-8 h-8 rounded-xl bg-[#ff6b1a]/10 text-[#ff6b1a] flex items-center justify-center mb-3">
                <FiZap size={16} />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-1">
                Sub-0.1ms Redirection
              </h3>
              <p className="text-[11px] text-white/50 leading-relaxed">
                Direct HTTP 302 location redirects optimized with in-memory & Redis caching layers.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
              <div className="w-8 h-8 rounded-xl bg-[#ff6b1a]/10 text-[#ff6b1a] flex items-center justify-center mb-3">
                <FiRefreshCw size={16} />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-1">
                Real-Time Editable
              </h3>
              <p className="text-[11px] text-white/50 leading-relaxed">
                Reprogram the destination URL anytime after printing without re-generating the physical QR matrix.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
              <div className="w-8 h-8 rounded-xl bg-[#ff6b1a]/10 text-[#ff6b1a] flex items-center justify-center mb-3">
                <FiShield size={16} />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-1">
                100% Free & No Ads
              </h3>
              <p className="text-[11px] text-white/50 leading-relaxed">
                Zero spam, no forced interstitial ads, completely free and open source with Supabase sync.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
