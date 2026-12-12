"use client";
import React, { useEffect, useState } from "react";

const FALLBACK_BRANDS = [
  "DANLIYA",
  "COCOTHAI",
  "HOUSE OF DRAPES",
  "KALMEYI",
  "PRAKRUTHI",
  "IXORAONE",
  "LASHADESIGNZ",
];

const renderParsedText = (text) => {
  if (!text) return "";
  const parts = text.split(/\*([^*]+)\*/g);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return (
        <span key={index} className="font-serif italic text-white/90">
          {part}
        </span>
      );
    }
    return part;
  });
};

export default function TrustedBy() {
  const [brands, setBrands] = useState(FALLBACK_BRANDS);

  useEffect(() => {
    fetch("/api/settings?key=trusted_brands")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.value && Array.isArray(data.value) && data.value.length > 0) {
          setBrands(data.value);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section
      id="brands-section"
      className="relative w-full py-16 md:py-24 border-y border-white/5 bg-black/20 overflow-hidden z-20"
    >
      <div className="w-full px-6 md:px-20 mb-8 md:mb-10 text-left flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-sans text-[10px] text-[#ff6b1a] tracking-[0.5em] uppercase font-bold mb-2">
            Trusted By
          </p>
          <h2 className="text-white/40 text-xs md:text-sm font-light max-w-xl leading-relaxed">
            {renderParsedText("Partnering with *e-commerce startups*, *design studios*, and *fashion brands* globally, including *Danliya*, *Cocothai*, *House of Drapes*, and more.")}
          </h2>
        </div>
      </div>

      {/* Infinite Marquee Container */}
      <div
        className="relative w-full flex items-center overflow-hidden"
        style={{
          maskImage: "linear-gradient(to right, transparent, rgba(0, 0, 0, 1) 15%, rgba(0, 0, 0, 1) 85%, transparent)",
          WebkitMaskImage: "linear-gradient(to right, transparent, rgba(0, 0, 0, 1) 15%, rgba(0, 0, 0, 1) 85%, transparent)"
        }}
      >
        <div className="flex whitespace-nowrap gap-16 md:gap-24 animate-marquee hover:[animation-play-state:paused] py-2">
          {/* Double list for seamless looping */}
          {[...brands, ...brands].map((brand, i) => (
            <span
              key={i}
              className={
                i % 2 === 0
                  ? "marquee-sans text-2xl md:text-4xl tracking-widest select-none cursor-default uppercase"
                  : "marquee-ghost text-2xl md:text-4xl tracking-widest select-none cursor-default uppercase"
              }
            >
              {brand}
            </span>
          ))}
        </div>
      </div>

      <style jsx global>{`
        @keyframes marquee {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-marquee {
          display: flex;
          animation: marquee 25s linear infinite;
          width: max-content;
        }
        .marquee-sans {
          font-family: var(--font-inter), sans-serif;
          font-weight: 900;
          color: rgba(255, 255, 255, 0.2);
          transition: color 0.3s ease;
        }
        .marquee-sans:hover {
          color: rgba(255, 255, 255, 0.6);
        }
        .marquee-ghost {
          font-family: var(--font-playfair), serif;
          font-style: italic;
          font-weight: 400;
          color: transparent;
          -webkit-text-stroke: 1.2px rgba(255, 255, 255, 0.25);
          transition: -webkit-text-stroke 0.3s ease;
        }
        .marquee-ghost:hover {
          -webkit-text-stroke: 1.2px rgba(255, 255, 255, 0.65);
        }
      `}</style>
    </section>
  );
}
