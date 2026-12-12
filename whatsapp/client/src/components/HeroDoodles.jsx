import React from 'react';

export default function HeroDoodles() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      style={{
        maskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.65) 55%, rgba(0,0,0,0) 95%)',
        WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.65) 55%, rgba(0,0,0,0) 95%)'
      }}
    >
      {/* Top-right hand-drawn paper plane + dashed flight trail */}
      <svg
        className="absolute top-16 right-8 sm:right-20 w-44 h-44 text-[#25D366] opacity-[0.22]"
        viewBox="0 0 180 180"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M145 28L96 54l18 10 31-36z" />
        <path d="M145 28l-15 48-16-12" />
        <path d="M114 64v15l9-9" />
        <path d="M90 68c-22 14-48 10-58 34-8 19 14 34 32 24" strokeDasharray="5 7" />
      </svg>

      {/* Top-left hand-drawn chat bubble + sparkles */}
      <svg
        className="absolute top-20 left-6 sm:left-14 w-32 h-32 text-[#00A884] opacity-[0.20]"
        viewBox="0 0 140 140"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M26 52c0-17 16-30 36-30s36 13 36 30-16 30-36 30c-5 0-10-1-15-3l-15 6 4-14c-6-5-10-12-10-19z" />
        <path d="M46 48h32M46 58h20" />
        <path d="M112 22v10M107 27h10" stroke="#25D366" strokeWidth="2.5" />
      </svg>

      {/* Center-top subtle hand-drawn squiggle wave */}
      <svg
        className="hidden md:block absolute top-14 left-[44%] w-40 h-16 text-[#25D366] opacity-[0.25]"
        viewBox="0 0 160 50"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <path d="M8 28c14-16 26 16 40 0s26 16 40 0 26 16 40 0" />
      </svg>

      {/* Mid-left curved loop doodle */}
      <svg
        className="hidden lg:block absolute top-64 left-4 w-28 h-28 text-[#00A884] opacity-[0.18]"
        viewBox="0 0 120 120"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M18 92c12-34 46-46 56-22 8 19-16 26-22 10-8-22 18-52 50-56" />
      </svg>

      {/* Mid-right hand-drawn double-check + star */}
      <svg
        className="hidden lg:block absolute top-60 right-6 w-28 h-28 text-[#25D366] opacity-[0.22]"
        viewBox="0 0 120 120"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 66l14 14 28-32" />
        <path d="M40 66l14 14 28-32" stroke="#00A884" />
        <path d="M92 28l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
      </svg>
    </div>
  );
}
