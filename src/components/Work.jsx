"use client";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SECTION } from "@/app/work/content";
import { slugify } from "@/lib/slugify";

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

const FALLBACK_WORKS = [
  {
    id: "danliya",
    title: "Danliya Custom Shopify Store",
    category: "Website",
    description: "A premium *Shopify storefront* developed with bespoke *Liquid modules*, performance optimizations, and *clean brand layout* scaling.",
    image_url: "/photo/project.webp",
    link: null,
    tech: "Shopify Liquid · JavaScript · Tailwind CSS",
  },
  {
    id: "cocothai",
    title: "Cocothai Storefront Showcase",
    category: "Website",
    description: "A high-performance *product showcase* developed with *React and Next.js*, featuring optimized media elements and *smooth transitions*.",
    image_url: "/photo/about.webp",
    link: null,
    tech: "React · Next.js · CSS Modules · Framer Motion",
  },
  {
    id: "houseofdrapes",
    title: "House of Drapes by Anjima",
    category: "Website",
    description: "Custom *Shopify theme design* and conversion-focused frontend built for a *modern boutique brand*.",
    image_url: "/photo/hero.webp",
    link: null,
    tech: "Shopify Liquid · Custom UI · Conversion Tuning",
  },
  {
    id: "bookmyjob",
    title: "BookMyJob Flutter Application",
    category: "Designs",
    description: "Cross-platform *mobile application design* and frontend engineering, designed for *intuitive booking workflows*.",
    image_url: null,
    link: null,
    tech: "Flutter · Dart · Firebase · Figma",
  },
  {
    id: "fanshub",
    title: "FansHub Creator Platform",
    category: "Website",
    description: "Full-stack *React platform* built for content creators, featuring *user authentication*, subscription logic, and modular dashboard widgets.",
    image_url: null,
    link: null,
    tech: "React · Next.js · Node.js · Supabase",
  },
];

export default function Work() {
  const ref = useRef(null);
  const [works, setWorks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/works")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        // filter visible and grab top 3
        const visible = (data || []).filter((w) => w.visible).slice(0, 3);
        if (visible.length > 0) {
          setWorks(visible);
        } else {
          setWorks(FALLBACK_WORKS);
        }
      })
      .catch(() => {
        setWorks(FALLBACK_WORKS);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (loading || works.length === 0 || !ref.current) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray(".work-item").forEach((item) => {
        gsap.from(item, {
          scrollTrigger: {
            trigger: item,
            start: "top 90%",
            toggleActions: "play none none none",
          },
          y: 40,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
        });
      });
    }, ref.current);

    return () => ctx.revert();
  }, [loading, works]);

  const normalizeCategory = (cat) => {
    const c = (cat || "").toLowerCase();
    if (c.includes("web") || c.includes("site")) return "Next.js & Shopify Dev";
    if (c.includes("design") || c.includes("poster") || c.includes("ui") || c.includes("graphic")) return "UI/UX & Branding";
    if (c.includes("photo") || c.includes("image") || c.includes("pic")) return "Photography & Arts";
    if (c.includes("video") || c.includes("motion") || c.includes("film") || c.includes("edit")) return "Cinematic Motion";
    return cat || "Creative Work";
  };

  return (
    <section
      ref={ref}
      id="work-section"
      className="relative w-full min-h-screen px-6 md:px-20 pt-24 pb-28 md:pt-48 md:pb-56 flex flex-col justify-center z-20"
    >
      <div className="w-full">
        {/* Header and Filters */}
        <div className="mb-14 md:mb-20">
          <p className="font-sans text-[10px] text-[#ff6b1a] tracking-[0.5em] uppercase mb-4 font-medium">
            {SECTION.label}
          </p>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <h2
              className="font-sans font-black tracking-tighter text-white leading-none"
              style={{ fontSize: "clamp(3rem, 8vw, 6rem)" }}
            >
              {SECTION.heading}
            </h2>

            {/* Category pills — decorative only */}
            <div className="flex flex-wrap gap-2 lg:pb-2">
              {["Website", "Design", "Video"].map((cat) => (
                <Link
                  key={cat}
                  href={`/projects?cat=${cat.toLowerCase()}`}
                  className="px-4 py-2 rounded-full text-[10px] md:text-xs font-medium tracking-widest uppercase transition-all duration-300 bg-transparent text-white/40 border border-white/10 hover:text-white hover:border-white/30"
                >
                  {cat}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Project Cards List */}
        <div className="flex flex-col">
          {loading ? (
            <div className="text-white/20 text-xs tracking-widest uppercase py-10 font-mono">
              Loading projects...
            </div>
          ) : (
            works.map((w, i) => (
              <Link
                key={w.id}
                href={`/project/${slugify(w.title)}`}
                className="work-item group relative flex items-start gap-4 md:gap-8 py-10 md:py-14 border-b border-white/8 hover:border-white/20 transition-all duration-500"
              >
                {/* Left orange accent bar */}
                <div className="absolute left-0 top-0 bottom-0 w-px bg-[#ff6b1a] origin-top scale-y-0 group-hover:scale-y-100 transition-transform duration-500 ease-out" />

                {/* Number */}
                <div className="pl-3 shrink-0 w-8 pt-1">
                  <span className="font-mono text-[10px] text-white/20 group-hover:text-[#ff6b1a] tracking-widest transition-colors duration-300">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 translate-x-0 group-hover:translate-x-1.5 transition-transform duration-500 ease-out">
                  <p className="font-sans text-[10px] text-white/30 group-hover:text-[#ff6b1a]/70 tracking-[0.4em] uppercase font-light mb-2 transition-colors duration-300">
                    {normalizeCategory(w.category)}
                  </p>
                  <h3 className="font-sans text-xl md:text-2xl font-black text-white tracking-tighter mb-3 group-hover:text-white transition-colors duration-300">
                    {w.title}
                  </h3>
                  <p className="font-sans text-sm text-white/35 group-hover:text-white/60 font-light leading-relaxed max-w-2xl transition-colors duration-300 line-clamp-3">
                    {renderParsedText(w.description)}
                  </p>

                  <span className="mt-4 inline-flex items-center gap-1.5 text-[10px] text-white/20 group-hover:text-white/55 tracking-widest uppercase transition-colors duration-200">
                    Read More
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 8L8 2M8 2H4M8 2v4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                    </svg>
                  </span>
                </div>

                {/* Image preview thumbnail (hover state only) */}
                {w.image_url && (
                  <div className="hidden md:block shrink-0 w-28 h-20 overflow-hidden rounded-xl border border-white/5 opacity-0 group-hover:opacity-85 translate-y-2 group-hover:translate-y-0 transition-all duration-500 ease-out relative">
                    <Image
                      src={w.image_url}
                      alt={w.title}
                      width={220}
                      height={160}
                      className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700"
                    />
                  </div>
                )}
              </Link>
            ))
          )}

          {/* View Full Projects CTA */}
          <Link
            href="/projects"
            className="work-item group relative flex items-center gap-4 md:gap-8 py-10 md:py-14 border-b border-white/8 hover:border-white/20 transition-all duration-500"
          >
            <div className="absolute left-0 top-0 bottom-0 w-px bg-[#ff6b1a] origin-top scale-y-0 group-hover:scale-y-100 transition-transform duration-500 ease-out" />
            <div className="pl-3 shrink-0 w-8">
              <span className="font-mono text-[10px] text-white/20 group-hover:text-[#ff6b1a] tracking-widest transition-colors duration-300">→</span>
            </div>
            <div className="flex-1 translate-x-0 group-hover:translate-x-1.5 transition-transform duration-500 ease-out">
              <p className="font-sans text-[10px] text-white/30 group-hover:text-[#ff6b1a]/70 tracking-[0.4em] uppercase font-light mb-2 transition-colors duration-300">
                Full Portfolio
              </p>
              <h3 className="font-sans text-xl md:text-2xl font-black text-white tracking-tighter group-hover:text-white transition-colors duration-300">
                View All Projects
              </h3>
            </div>
            <div className="hidden md:flex items-center gap-2 text-white/20 group-hover:text-[#ff6b1a] transition-colors duration-300 pr-2">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <path d="M6 14h16M16 8l6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
