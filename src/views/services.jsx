"use client";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  FiZap,
  FiFileText,
  FiImage,
  FiSliders,
  FiCheckCircle,
  FiArrowUpRight,
  FiShield,
  FiCode,
  FiLayout,
  FiTrendingUp,
  FiLayers,
  FiCpu,
  FiCompass
} from "react-icons/fi";
import ContactPopup from "@/components/ContactPopup";
import ContactCTA from "@/components/ContactCTA";

gsap.registerPlugin(ScrollTrigger);

const FREE_TOOLS = [
  {
    id: "qr-studio",
    title: "DiCode QR Studio",
    badge: "OPEN SOURCE",
    badgeColor: "bg-[#ff6b1a]/20 text-[#ff6b1a] border-[#ff6b1a]/40",
    desc: "Open-source platform for static & dynamic QR codes with real-time visitor traffic analytics, editable target links, and zero ads.",
    href: "/services/qr-code",
    icon: FiSliders,
    tags: ["DiCode", "Dynamic QR", "Static QR", "Visitor Analytics", "100% Free"],
    highlight: "Featured Utility",
  },
  {
    id: "pdf-studio",
    title: "PDF Studio Suite",
    badge: "CLIENT-SIDE",
    badgeColor: "bg-white/10 text-white border-white/20",
    desc: "Convert images to PDF, generate branded client invoices, format Markdown documents, and apply security watermarks.",
    href: "/services/pdf-studio",
    icon: FiFileText,
    tags: ["Images to PDF", "Invoice Maker", "Markdown Doc", "Watermarker", "100% Private"],
    highlight: "Popular Creator Tool",
  },
  {
    id: "gradient-lab",
    title: "Cyber Gradient & Mesh Lab",
    badge: "CSS UTILITY",
    badgeColor: "bg-purple-500/20 text-purple-400 border-purple-500/40",
    desc: "Design glowing modern dark-mode gradient palettes, CSS mesh glows, and radial lighting with 1-click CSS copying.",
    href: "/services/qr-code", // or sub-section
    icon: FiZap,
    tags: ["CSS Tokens", "Radial Mesh", "Dark Mode", "Copy CSS"],
    highlight: "Design Tool",
  },
  {
    id: "seo-inspector",
    title: "Social Card & Meta Inspector",
    badge: "DEV TOOL",
    badgeColor: "bg-blue-500/20 text-blue-400 border-blue-500/40",
    desc: "Simulate how your URL looks when shared on Twitter/X, WhatsApp, LinkedIn, iMessage, and Discord.",
    href: "/services/qr-code",
    icon: FiCompass,
    tags: ["OpenGraph", "Twitter Cards", "Meta Tags", "Instant Check"],
    highlight: "Dev Utility",
  },
];

const BESPOKE_SERVICES = [
  {
    num: "01",
    title: "Shopify & E-Commerce Engineering",
    desc: "Custom Liquid & Hydrogen theme development, lightning-fast cart architectures, conversion-focused product pages, and checkout integrations.",
    tags: ["Shopify Plus", "Liquid", "Hydrogen", "Conversion Rate", "Custom Apps"],
    deliverables: "Bespoke storefronts, speed optimization, cart drawers, third-party integrations.",
  },
  {
    num: "02",
    title: "Next.js & Full-Stack Web Apps",
    desc: "Production-ready web applications built with Next.js 15, React 19, Supabase, and TailwindCSS. Engineered for sub-second speeds and top SEO scores.",
    tags: ["Next.js 15", "React 19", "Supabase", "TypeScript", "TailwindCSS"],
    deliverables: "High-performance apps, custom CMS, interactive dashboards, Edge APIs.",
  },
  {
    num: "03",
    title: "UI/UX & Design Systems",
    desc: "Modern digital interfaces crafted in Figma with comprehensive component libraries, interactive design systems, and responsive layouts.",
    tags: ["Figma", "Design Systems", "Prototyping", "User Journeys"],
    deliverables: "Wireframes, hi-fi mockups, design tokens, interactive micro-interactions.",
  },
  {
    num: "04",
    title: "Interactive 3D & Motion Graphics",
    desc: "GSAP scroll animations, Three.js shaders, WebGL interactive elements, and video post-production that elevate brand perception.",
    tags: ["GSAP", "Three.js", "WebGL", "Framer Motion", "Video Editing"],
    deliverables: "Smooth scroll experiences, 3D product visualizers, cinematic landing pages.",
  },
];

export default function ServicesPage() {
  const [filter, setFilter] = useState("all"); // 'all' | 'tools' | 'bespoke'
  const [isContactOpen, setIsContactOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".service-card", {
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 85%",
          toggleActions: "play none none none",
        },
        y: 35,
        opacity: 0,
        stagger: 0.1,
        duration: 0.8,
        ease: "power3.out",
      });
    }, containerRef.current);

    return () => ctx.revert();
  }, [filter]);

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen pt-28 pb-32 px-4 md:px-12 lg:px-20 text-white selection:bg-[#ff6b1a] selection:text-black overflow-hidden"
    >
      {/* Ambient background glows */}
      <div className="fixed top-1/4 left-1/4 w-[500px] h-[500px] bg-[#ff6b1a]/5 blur-[180px] pointer-events-none rounded-full" />
      <div className="fixed bottom-1/4 right-1/4 w-[600px] h-[600px] bg-orange-600/5 blur-[200px] pointer-events-none rounded-full" />

      {/* Hero Header */}
      <div className="max-w-7xl mx-auto mb-16 md:mb-20">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-[11px] font-mono text-[#ff6b1a] tracking-[0.4em] uppercase font-semibold">
            Services & Utilities
          </span>
          <span className="w-8 h-px bg-[#ff6b1a]/40" />
          <span className="text-[10px] text-white/40 font-mono uppercase tracking-widest">
            Always Fast & Free
          </span>
        </div>

        <h1
          className="font-black tracking-tighter text-white leading-none uppercase"
          style={{ fontSize: "clamp(2.8rem, 8vw, 6.5rem)" }}
        >
          Services <span className="text-[#ff6b1a]">.</span>
        </h1>

        <p className="text-sm md:text-base text-white/50 mt-4 max-w-3xl font-light leading-relaxed">
          Explore free creative developer tools built for speed and privacy, alongside bespoke engineering services for e-commerce, high-performance web applications, and interactive brand experiences.
        </p>

        {/* Filter Navigation */}
        <div className="flex items-center gap-2 mt-8 overflow-x-auto scrollbar-hide border-b border-white/10 pb-4">
          {[
            { id: "all", label: "All Services & Tools" },
            { id: "tools", label: "Free Creator Utilities" },
            { id: "bespoke", label: "Client Engineering & Design" },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-5 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap ${
                  active
                    ? "bg-[#ff6b1a] text-black font-bold shadow-lg shadow-[#ff6b1a]/20"
                    : "bg-white/[0.03] text-white/60 hover:text-white hover:bg-white/[0.08] border border-white/5"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION: FREE UTILITIES */}
      {(filter === "all" || filter === "tools") && (
        <div className="max-w-7xl mx-auto mb-24">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#ff6b1a]">
                Instant • Browser-Powered • 100% Private
              </p>
              <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight mt-1">
                Free Creator & Dev Utilities
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FREE_TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  className="service-card group relative p-8 rounded-3xl bg-white/[0.02] hover:bg-white/[0.04] border border-white/10 hover:border-[#ff6b1a]/50 backdrop-blur-xl transition-all duration-500 flex flex-col justify-between overflow-hidden shadow-2xl"
                >
                  {/* Mouse hover glow */}
                  <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#ff6b1a]/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700 pointer-events-none" />

                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 group-hover:border-[#ff6b1a] flex items-center justify-center text-white group-hover:text-[#ff6b1a] transition-all">
                        <Icon size={22} />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${tool.badgeColor}`}>
                          {tool.badge}
                        </span>
                        <div className="w-8 h-8 rounded-full bg-white/5 group-hover:bg-[#ff6b1a] text-white group-hover:text-black flex items-center justify-center transition-all">
                          <FiArrowUpRight size={16} />
                        </div>
                      </div>
                    </div>

                    <h3 className="text-2xl font-black uppercase tracking-tight text-white group-hover:text-[#ff6b1a] transition-colors mb-3">
                      {tool.title}
                    </h3>
                    <p className="text-xs md:text-sm text-white/50 font-light leading-relaxed mb-6">
                      {tool.desc}
                    </p>
                  </div>

                  <div>
                    <div className="flex flex-wrap gap-2 pt-4 border-t border-white/5">
                      {tool.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/5 text-[10px] font-mono text-white/60"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: BESPOKE CLIENT SERVICES */}
      {(filter === "all" || filter === "bespoke") && (
        <div className="max-w-7xl mx-auto mb-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-4 border-b border-white/10">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#ff6b1a]">
                Freelance & Contract Engineering
              </p>
              <h2 className="text-2xl md:text-4xl font-black uppercase tracking-tight mt-1">
                Client Services & Capabilities
              </h2>
            </div>
            <button
              onClick={() => setIsContactOpen(true)}
              className="px-5 py-2.5 rounded-full bg-[#ff6b1a] hover:bg-white text-black text-xs font-bold uppercase tracking-wider transition-all self-start md:self-auto"
            >
              Start a Project
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {BESPOKE_SERVICES.map((srv) => (
              <div
                key={srv.num}
                className="service-card p-8 rounded-3xl bg-white/[0.015] border border-white/10 hover:border-white/20 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between mb-4">
                    <span className="text-lg font-mono font-bold text-[#ff6b1a]">{srv.num}</span>
                    <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">
                      Custom Solutions
                    </span>
                  </div>
                  <h3 className="text-xl md:text-2xl font-black uppercase tracking-tight text-white mb-3">
                    {srv.title}
                  </h3>
                  <p className="text-xs md:text-sm text-white/50 font-light leading-relaxed mb-4">
                    {srv.desc}
                  </p>
                  <p className="text-xs font-mono text-white/40 mb-6">
                    <span className="text-[#ff6b1a] mr-1.5">—</span>
                    <strong>Deliverables:</strong> {srv.deliverables}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-4 border-t border-white/5">
                  {srv.tags.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-md bg-white/[0.03] border border-white/5 text-[9px] font-mono uppercase tracking-wider text-white/50"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom CTA Banner */}
      <div className="max-w-7xl mx-auto">
        <ContactCTA onOpenContact={() => setIsContactOpen(true)} />
      </div>

      <ContactPopup isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
    </div>
  );
}
