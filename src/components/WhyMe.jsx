"use client";
import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const REASONS = [
  {
    num: "01",
    title: "Velocity & Agility",
    desc: "Typical delivery for custom Shopify stores or Next.js web applications is 2–3 weeks, maintaining high execution speed and responsiveness.",
  },
  {
    num: "02",
    title: "Direct Collaboration",
    desc: "You work directly with the developer and designer building your product. Zero agency overhead, zero communication latency.",
  },
  {
    num: "03",
    title: "Hybrid Core Expertise",
    desc: "Bridging the gap between creative design and production-grade software engineering, ensuring final code matches the design files exactly.",
  },
  {
    num: "04",
    title: "Device Precision",
    desc: "Fully responsive layouts built mobile-first and tested extensively on physical mobile, tablet, and desktop viewports.",
  },
  {
    num: "05",
    title: "Full Code Ownership",
    desc: "No proprietary platforms or vendor locks. Clean, modular React code and custom Shopify Liquid templates that your team owns completely.",
  },
];

export default function WhyMe() {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      // Reveal the left header
      gsap.from(".whyme-header", {
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 80%",
          toggleActions: "play none none none",
        },
        y: 40,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
      });

      // Reveal the right reasons list
      gsap.from(".whyme-item", {
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 75%",
          toggleActions: "play none none none",
        },
        x: 30,
        opacity: 0,
        stagger: 0.12,
        duration: 0.8,
        ease: "power3.out",
      });
    }, containerRef.current);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={containerRef}
      id="whyme-section"
      className="relative w-full px-6 md:px-20 py-24 md:py-32 z-20 overflow-hidden"
    >
      <div className="w-full flex flex-col lg:flex-row gap-12 lg:gap-24 items-start">
        {/* Left Column - Big Text Hook */}
        <div className="whyme-header w-full lg:w-[40%] flex flex-col">
          <p className="font-sans text-[10px] text-[#ff6b1a] tracking-[0.5em] uppercase mb-4 font-medium">
            Why Work With Me
          </p>
          <h2
            className="font-sans font-black tracking-tighter text-white leading-none mb-6"
            style={{ fontSize: "clamp(2rem, 5vw, 4rem)" }}
          >
            The difference is in the execution.
          </h2>
          <p className="font-sans text-sm text-white/40 leading-relaxed font-light">
            I build custom digital storefronts and web solutions engineered for performance, scale, and clarity. The development process is focused on clean architecture and business growth.
          </p>
        </div>

        {/* Right Column - Bullet Details */}
        <div className="w-full lg:w-[60%] flex flex-col gap-8 md:gap-10">
          {REASONS.map((r, i) => (
            <div
              key={i}
              className="whyme-item group flex gap-5 items-start py-4 border-b border-white/5 last:border-0 hover:border-white/10 transition-colors duration-300"
            >
              <span className="font-mono text-sm md:text-base text-[#ff6b1a]/80 pt-0.5 select-none tracking-wider">
                {r.num}
              </span>
              <div>
                <h3 className="font-sans text-base font-bold text-white mb-2 group-hover:text-[#ff6b1a] transition-colors duration-300">
                  {r.title}
                </h3>
                <p className="font-sans text-xs md:text-sm text-white/35 group-hover:text-white/50 leading-relaxed font-light transition-colors duration-300">
                  {r.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
