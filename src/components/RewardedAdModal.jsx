"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  FiX,
  FiCheckCircle,
  FiLock,
  FiVolume2,
  FiVolumeX,
  FiShield,
  FiZap,
  FiDownload,
  FiInfo
} from "react-icons/fi";
import { FaCrown } from "react-icons/fa6";

const GENUINE_SPONSORS = [
  {
    brand: "Claude 3.7 & Anthropic AI",
    category: "Next-Gen AI Systems",
    tagline: "Hybrid reasoning model powering automated coding & software development.",
    badge: "Featured AI Sponsor",
    themeColor: "#ff6b1a",
  },
  {
    brand: "Supabase Global Edge Postgres",
    category: "Cloud Infrastructure",
    tagline: "Build scalable full-stack apps with Auth, Storage, and Realtime Database.",
    badge: "Official Tech Partner",
    themeColor: "#34d399",
  },
  {
    brand: "Vercel Enterprise Platform",
    category: "Web Deployment & Next.js",
    tagline: "Global edge CDN delivering sub-second page loads worldwide.",
    badge: "Cloud Partner",
    themeColor: "#38bdf8",
  }
];

export default function RewardedAdModal({
  isOpen,
  onClose,
  onRewardComplete,
  serviceName = "QR Code Studio",
  formatName = "PNG"
}) {
  const [countdown, setCountdown] = useState(10);
  const [completed, setCompleted] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [sponsor, setSponsor] = useState(GENUINE_SPONSORS[0]);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setCountdown(10);
      setCompleted(false);
      setIsMuted(true);
      const randomSponsor = GENUINE_SPONSORS[Math.floor(Math.random() * GENUINE_SPONSORS.length)];
      setSponsor(randomSponsor);
    }
  }, [isOpen]);

  // 60FPS Cyber Video Stage Simulation
  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let animId;
    let t = 0;

    const particles = Array.from({ length: 45 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 2 + 1,
      vx: (Math.random() - 0.5) * 1.8,
      vy: (Math.random() - 0.5) * 1.8,
      alpha: Math.random() * 0.8 + 0.2,
    }));

    const render = () => {
      t += 0.025;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Deep dark stage gradient
      const bgGrad = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, 10,
        canvas.width / 2, canvas.height / 2, canvas.width / 1.3
      );
      bgGrad.addColorStop(0, "#1f1208");
      bgGrad.addColorStop(0.6, "#0a0a0a");
      bgGrad.addColorStop(1, "#030303");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Perspective Grid
      ctx.strokeStyle = "rgba(255, 107, 26, 0.07)";
      ctx.lineWidth = 1;
      const gridSize = 28;
      const offset = (t * 14) % gridSize;
      for (let x = offset; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = offset; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Floating Particles
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 107, 26, ${p.alpha * 0.75})`;
        ctx.fill();
      });

      // Animated Glowing Rings
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const pulse = Math.sin(t * 3.5) * 8;
      
      ctx.beginPath();
      ctx.arc(cx, cy, 48 + pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 107, 26, 0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 32 + pulse * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 107, 26, 0.12)";
      ctx.fill();

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isOpen]);

  // 10-Second Locked Countdown
  useEffect(() => {
    let timer;
    if (isOpen && countdown > 0) {
      timer = setTimeout(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (isOpen && countdown === 0 && !completed) {
      setCompleted(true);
      // Track reward completion
      fetch("/api/analytics/ad-reward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service: serviceName,
          format: formatName,
          country: "IN"
        }),
      }).catch(() => {});

      // Auto trigger download on completion
      const autoDownload = setTimeout(() => {
        if (onRewardComplete) {
          onRewardComplete();
        }
      }, 800);
      return () => clearTimeout(autoDownload);
    }
    return () => clearTimeout(timer);
  }, [isOpen, countdown, completed, onRewardComplete, serviceName, formatName]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-lg animate-fadeIn text-white select-none">
      <div className="relative w-full max-w-lg rounded-3xl bg-[#0a0a0a] border border-white/15 shadow-2xl shadow-black overflow-hidden flex flex-col">
        
        {/* Top Header with 10s Blocked Close (X) Button */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/10 bg-black/50">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#ff6b1a] animate-pulse" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-white/70">
              Rewarded Video Ad
            </span>
            <span className="text-white/30 text-xs">·</span>
            <span className="text-[10px] text-white/40 font-mono">
              {completed ? "Completed" : "Ad 1 of 1"}
            </span>
          </div>

          {/* Locked X Button for 10 Seconds */}
          {countdown > 0 ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/40 text-[11px] font-mono cursor-not-allowed">
              <FiLock size={11} className="text-[#ff6b1a]" />
              <span>Reward in {countdown}s</span>
            </div>
          ) : (
            <button
              onClick={onClose}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-mono transition-all cursor-pointer animate-fadeIn"
              title="Close Ad"
            >
              <span>Close</span>
              <FiX size={14} />
            </button>
          )}
        </div>

        {/* Video Ad Stage */}
        <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            width={520}
            height={292}
            className="w-full h-full object-cover"
          />

          {/* Central Genuine Sponsor Brand Visual */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-[#ff6b1a]/20 border border-[#ff6b1a]/50 text-[#ff6b1a] flex items-center justify-center mb-2.5 shadow-xl backdrop-blur-md">
              <FaCrown size={22} />
            </div>
            <h4 className="text-base sm:text-lg font-black text-white uppercase tracking-tight drop-shadow-md">
              {sponsor.brand}
            </h4>
            <p className="text-xs text-white/80 font-medium max-w-sm mt-0.5 line-clamp-2 drop-shadow leading-snug">
              {sponsor.tagline}
            </p>
          </div>

          {/* Top Overlay Badges */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-black/70 backdrop-blur-md text-white border border-white/20 flex items-center gap-1.5 shadow-lg">
              <FaCrown size={11} className="text-[#ff6b1a]" />
              {sponsor.badge}
            </span>

            <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold backdrop-blur-md shadow-lg transition-all ${
              completed
                ? "bg-emerald-500 text-black border border-emerald-400 font-black"
                : "bg-black/75 text-white border border-white/25"
            }`}>
              {completed ? "✓ REWARD GRANTED" : `${countdown}s remaining`}
            </span>
          </div>

          {/* Bottom Audio Toggle */}
          <div className="absolute bottom-3 left-3 z-10">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-1.5 px-2.5 rounded-xl bg-black/75 hover:bg-black/95 backdrop-blur-md text-white/80 hover:text-white border border-white/20 transition-all cursor-pointer flex items-center gap-1 text-[11px] font-mono"
            >
              {isMuted ? <FiVolumeX size={12} /> : <FiVolume2 size={12} className="text-[#ff6b1a]" />}
              <span>{isMuted ? "Sound Off" : "Sound On"}</span>
            </button>
          </div>

          {/* 10-Second Progress Bar */}
          <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#ff6b1a] via-[#ff8c42] to-emerald-400 transition-all duration-1000 ease-linear"
              style={{ width: `${((10 - countdown) / 10) * 100}%` }}
            />
          </div>
        </div>

        {/* Footer Action Area */}
        <div className="p-4 sm:p-5 flex flex-col gap-3 bg-[#0d0d0d]">
          <div className="flex items-center justify-between text-xs">
            <div>
              <p className="text-white font-bold text-xs sm:text-sm">{sponsor.brand}</p>
              <p className="text-white/40 text-[11px] font-mono">{sponsor.category}</p>
            </div>

            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/60">
              Sponsored
            </span>
          </div>

          {completed ? (
            <button
              onClick={() => {
                if (onRewardComplete) onRewardComplete();
                onClose();
              }}
              className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer animate-pulse"
            >
              <FiCheckCircle size={16} /> Download {formatName} Now
            </button>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-white/40 pt-1 font-mono">
              <span className="flex items-center gap-1.5">
                <FiShield size={12} className="text-[#ff6b1a]" /> Free export unlocks in {countdown} seconds
              </span>
              <span className="text-white/30 text-[10px]">No skipping</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
