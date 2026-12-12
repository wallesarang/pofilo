"use client";
import React, { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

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

const SERVICES = [
  {
    num: "01",
    title: "Shopify & Ecommerce",
    desc: "I build *fast* Shopify stores and ecommerce websites that are simple to use and ready to grow.",
    tags: ["Shopify", "Ecommerce", "Theme", "Conversion"],
    deliverables: "Shopify setup, product pages, theme customization, store improvements.",
  },
  {
    num: "02",
    title: "Next.js Websites",
    desc: "I create *modern* Next.js websites with strong performance, clean pages, and smooth interactions.",
    tags: ["Next.js", "React", "Performance", "SEO"],
    deliverables: "Business sites, landing pages, CMS work, API integrations.",
  },
  {
    num: "03",
    title: "UI/UX Design",
    desc: "I design *clear* interfaces that look good and help users move through your site without confusion.",
    tags: ["Figma", "UI/UX", "Design", "Layout"],
    deliverables: "Wireframes, mockups, design systems, responsive layouts.",
  },
  {
    num: "04",
    title: "Motion & Branding",
    desc: "I add *simple* motion and thoughtful visuals to make your website feel polished and memorable.",
    tags: ["GSAP", "Animation", "Branding", "Motion"],
    deliverables: "Scroll effects, promo videos, landing page motion, visual polish.",
  },
];

export default function Services() {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".service-row", {
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 80%",
          toggleActions: "play none none none",
        },
        y: 40,
        opacity: 0,
        stagger: 0.15,
        duration: 0.8,
        ease: "power3.out",
      });
    }, containerRef.current);

    return () => ctx.revert();
  }, []);

  const handleMouseMove = (e) => {
    const row = e.currentTarget;
    const rect = row.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    row.style.setProperty("--mouse-x", `${x}px`);
    row.style.setProperty("--mouse-y", `${y}px`);
  };

  return (
    <section
      ref={containerRef}
      id="services-section"
      className="relative w-full px-6 md:px-20 py-24 md:py-32 z-20 overflow-hidden"
    >
      <div className="w-full">
        {/* Section Header */}
        <div className="mb-16 md:mb-20">
          <p className="font-sans text-[10px] text-[#ff6b1a] tracking-[0.5em] uppercase mb-4 font-medium">
            What I Do
          </p>
          <h2
            className="font-sans font-black tracking-tighter text-white leading-none"
            style={{ fontSize: "clamp(2.5rem, 7vw, 5.5rem)" }}
          >
            Services.
          </h2>
        </div>

        {/* Services Alternating List */}
        <div className="flex flex-col border-t border-white/10">
          {SERVICES.map((srv, idx) => {
            const isEven = idx % 2 === 0;
            return (
              <div
                key={srv.num}
                onMouseMove={handleMouseMove}
                className="service-row group relative w-full border-b border-white/10 overflow-hidden py-12 md:py-16 transition-colors duration-500 hover:bg-white/[0.01]"
              >
                {/* Mouse-glow tracking effect */}
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-500"
                  style={{
                    background: "radial-gradient(350px circle at var(--mouse-x, 0px) var(--mouse-y, 0px), rgba(255, 107, 26, 0.08), transparent)",
                  }}
                />

                {/* Animated bottom border highlight */}
                <div className="absolute bottom-0 left-0 w-0 h-[1px] bg-[#ff6b1a] group-hover:w-full transition-all duration-700 ease-out z-10" />

                {isEven ? (
                  /* Even Row: Number & Title on Left, Description on Right on Desktop */
                  <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center">
                    {/* Left Column (Number & Title) */}
                    <div className="md:col-span-5 flex items-baseline gap-4 md:gap-6 transform transition-transform duration-300 ease-out group-hover:translate-x-2">
                      <span className="font-mono text-xl md:text-2xl text-white/20 group-hover:text-[#ff6b1a] transition-colors duration-300 font-bold">
                        {srv.num}
                      </span>
                      <h3 className="font-sans text-2xl md:text-3xl font-black text-white tracking-tight uppercase leading-none">
                        {srv.title}
                      </h3>
                    </div>
                    
                    {/* Right Column (Description & Tags) */}
                    <div className="md:col-span-7 flex flex-col gap-4">
                      <p className="font-sans text-sm md:text-base text-white/40 group-hover:text-white/70 font-light leading-relaxed transition-colors duration-300">
                        {renderParsedText(srv.desc)}
                      </p>
                      {srv.deliverables && (
                        <p className="font-sans text-[11px] text-white/30 group-hover:text-white/50 transition-colors duration-300 font-mono">
                          <span className="text-[#ff6b1a] mr-2">—</span> Focus: {srv.deliverables}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {srv.tags.map((t) => (
                          <span
                            key={t}
                            className="px-2.5 py-1 bg-white/[0.02] border border-white/5 rounded-md text-[9px] text-white/35 uppercase tracking-widest font-mono"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Odd Row: Description on Left, Number & Title on Right on Desktop */
                  <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center">
                    {/* Number & Title (renders first on mobile, right-aligned on desktop) */}
                    <div className="md:col-span-5 md:col-start-8 md:order-2 flex items-baseline justify-start md:justify-end gap-4 md:gap-6 transform transition-transform duration-300 ease-out group-hover:-translate-x-2">
                      <span className="font-mono text-xl md:text-2xl text-white/20 group-hover:text-[#ff6b1a] transition-colors duration-300 font-bold md:order-2">
                        {srv.num}
                      </span>
                      <h3 className="font-sans text-2xl md:text-3xl font-black text-white tracking-tight uppercase leading-none md:order-1 md:text-right">
                        {srv.title}
                      </h3>
                    </div>

                    {/* Description & Tags (renders below title on mobile, left-aligned on desktop) */}
                    <div className="md:col-span-7 md:col-start-1 md:order-1 flex flex-col gap-4">
                      <p className="font-sans text-sm md:text-base text-white/40 group-hover:text-white/70 font-light leading-relaxed transition-colors duration-300">
                        {renderParsedText(srv.desc)}
                      </p>
                      {srv.deliverables && (
                        <p className="font-sans text-[11px] text-white/30 group-hover:text-white/50 transition-colors duration-300 font-mono">
                          <span className="text-[#ff6b1a] mr-2">—</span> Focus: {srv.deliverables}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {srv.tags.map((t) => (
                          <span
                            key={t}
                            className="px-2.5 py-1 bg-white/[0.02] border border-white/5 rounded-md text-[9px] text-white/35 uppercase tracking-widest font-mono"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Hub Link */}
        <div className="mt-12 flex items-center justify-center pt-8 border-t border-white/5">
          <Link
            href="/services"
            className="group px-6 py-3 rounded-full bg-white/5 hover:bg-[#ff6b1a] border border-white/10 hover:border-[#ff6b1a] text-xs font-bold uppercase tracking-wider text-white hover:text-black transition-all duration-300 flex items-center gap-2"
          >
            <span>Explore All Services & Tools</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform duration-300 group-hover:translate-x-1">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </Link>
        </div>
      </div>
    </section>
  );
}
