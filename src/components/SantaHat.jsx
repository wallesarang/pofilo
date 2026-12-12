import React from "react";

export default function SantaHat({ size = 32, className = "", style = {} }) {
  return (
    <span
      className={`inline-block select-none pointer-events-none santa-hat-container ${className}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="10 10 100 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          overflow: "visible",
          filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.4))",
        }}
        aria-hidden="true"
      >
        <defs>
          {/* Rich Velvet Red Gradient */}
          <linearGradient id="hatRed" x1="20%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="#FF3838" />
            <stop offset="45%" stopColor="#D91616" />
            <stop offset="85%" stopColor="#9E0A0A" />
            <stop offset="100%" stopColor="#6E0000" />
          </linearGradient>

          {/* Velvet Shadow Fold Gradient */}
          <linearGradient id="hatFold" x1="40%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#B30F0F" />
            <stop offset="70%" stopColor="#7A0000" />
            <stop offset="100%" stopColor="#4A0000" />
          </linearGradient>

          {/* Fluffy White Trim Gradient */}
          <linearGradient id="fluffWhite" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#DDE3EA" />
          </linearGradient>

          {/* Pom-pom Gradient */}
          <radialGradient id="pompomGrad" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </radialGradient>

          {/* Soft Shadow Filter */}
          <filter id="fluffShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000000" floodOpacity="0.25" />
          </filter>
        </defs>

        {/* --- Drooping Tail --- */}
        <path
          d="M86 28 C 96 32, 106 44, 102 58 C 98 68, 88 72, 85 70"
          stroke="url(#hatRed)"
          strokeWidth="15"
          strokeLinecap="round"
        />

        {/* --- Main Red Cap Cone --- */}
        <path
          d="M24 78 C 26 44, 48 16, 88 15 C 96 26, 98 42, 92 56 C 84 66, 75 74, 72 78 Z"
          fill="url(#hatRed)"
        />

        {/* --- Inner Fold Crease Shadow --- */}
        <path
          d="M60 21 C 74 17, 88 15, 90 22 C 96 33, 96 48, 90 60 C 81 70, 75 78, 72 78 C 72 78, 80 59, 78 44 C 76 32, 68 25, 60 21 Z"
          fill="url(#hatFold)"
          opacity="0.85"
        />

        {/* --- Highlights along top curve --- */}
        <path
          d="M32 68 C 36 44, 52 26, 78 20"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* --- White Fluffy Brim (Plush Pill Cloud) --- */}
        <g filter="url(#fluffShadow)">
          {/* Base rounded pill */}
          <rect
            x="14"
            y="72"
            width="70"
            height="24"
            rx="12"
            fill="url(#fluffWhite)"
          />
          {/* Fluffy scalloped puffs */}
          <circle cx="24" cy="84" r="11" fill="url(#fluffWhite)" />
          <circle cx="38" cy="83" r="12" fill="url(#fluffWhite)" />
          <circle cx="53" cy="83" r="12" fill="url(#fluffWhite)" />
          <circle cx="68" cy="84" r="11" fill="url(#fluffWhite)" />
          <circle cx="78" cy="84" r="9" fill="url(#fluffWhite)" />
          {/* Highlight dots on puffs */}
          <circle cx="22" cy="80" r="3" fill="#FFFFFF" opacity="0.8" />
          <circle cx="36" cy="79" r="3.5" fill="#FFFFFF" opacity="0.8" />
          <circle cx="51" cy="79" r="3.5" fill="#FFFFFF" opacity="0.8" />
          <circle cx="66" cy="80" r="3" fill="#FFFFFF" opacity="0.8" />
        </g>

        {/* --- Fluffy Pom-Pom at tip --- */}
        <g filter="url(#fluffShadow)">
          <circle cx="94" cy="68" r="13" fill="url(#pompomGrad)" />
          {/* Puffy edges on pompom */}
          <circle cx="89" cy="63" r="6" fill="#FFFFFF" opacity="0.9" />
          <circle cx="98" cy="64" r="6" fill="#FFFFFF" opacity="0.9" />
          <circle cx="98" cy="72" r="5.5" fill="#F1F5F9" />
          <circle cx="90" cy="73" r="5.5" fill="#E2E8F0" />
          {/* Inner sparkle */}
          <circle cx="92" cy="65" r="3" fill="#FFFFFF" />
        </g>
      </svg>
    </span>
  );
}
