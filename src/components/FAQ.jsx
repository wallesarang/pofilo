"use client";
import React, { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const FAQS = [
  {
    q: "How long does a typical project take?",
    a: "A custom Next.js web application or Shopify storefront takes 2-4 weeks depending on structure complexity. Branding systems and video production campaigns are typically delivered in 1-2 weeks.",
  },
  {
    q: "What is your pricing and project model?",
    a: "I work on fixed-price projects starting at $3,500. This ensures transparent, predictable scoping. For ongoing creative support, code updates, or brand campaigns, monthly retainer partnerships are available.",
  },
  {
    q: "Do you work with international clients?",
    a: "Yes. Approximately 80% of my clients are based in the United States, United Kingdom, and Europe. All design briefs, status checks, and deliverables are handled asynchronously and structured efficiently.",
  },
  {
    q: "Can you redesign our existing Shopify store or React site?",
    a: "Absolutely. I perform conversion audits, structure code cleanups, optimize loading speeds, and rebuild user experiences from the ground up while keeping all search engine indexing (SEO) and product data intact.",
  },
  {
    q: "What do you need from me to begin?",
    a: "We start with a discovery brief outlining your business goals, product categories, and design references. Once the contract is signed, I provide a collaborative portal where we organize media assets and copy.",
  },
];

export default function FAQ() {
  const [openIdx, setOpenIdx] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".faq-item", {
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 85%",
          toggleActions: "play none none none",
        },
        y: 30,
        opacity: 0,
        stagger: 0.1,
        duration: 0.7,
        ease: "power3.out",
      });
    }, containerRef.current);

    return () => ctx.revert();
  }, []);

  const toggle = (idx) => {
    setOpenIdx(openIdx === idx ? null : idx);
  };

  return (
    <section
      ref={containerRef}
      id="faq-section"
      className="relative w-full px-6 md:px-20 py-24 md:py-32 z-20 overflow-hidden"
    >
      <div className="w-full">
        {/* Header */}
        <div className="mb-16 md:mb-20">
          <p className="font-sans text-[10px] text-[#ff6b1a] tracking-[0.5em] uppercase mb-4 font-medium">
            Questions
          </p>
          <h2
            className="font-sans font-black tracking-tighter text-white leading-none"
            style={{ fontSize: "clamp(2.5rem, 7vw, 5.5rem)" }}
          >
            FAQ.
          </h2>
        </div>

        {/* FAQ Accordion List */}
        <div className="flex flex-col border-t border-white/5">
          {FAQS.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="faq-item border-b border-white/5 last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => toggle(idx)}
                  className="w-full py-6 md:py-8 flex justify-between items-center text-left gap-6 group"
                  aria-expanded={isOpen}
                >
                  <span className="font-sans text-sm md:text-[17px] font-bold text-white/70 group-hover:text-white transition-colors duration-300">
                    {faq.q}
                  </span>

                  {/* Plus/Minus Indicator */}
                  <span className="relative size-5 shrink-0 flex items-center justify-center border border-white/10 group-hover:border-[#ff6b1a]/30 rounded-full transition-colors duration-300">
                    <span className="absolute w-2 h-[1px] bg-white group-hover:bg-[#ff6b1a] transition-colors" />
                    <span
                      className={`absolute w-[1px] h-2 bg-white group-hover:bg-[#ff6b1a] transition-all duration-300 ${
                        isOpen ? "rotate-90 opacity-0" : ""
                      }`}
                    />
                  </span>
                </button>

                {/* Smooth expansion wrapper */}
                <div
                  className="grid transition-all duration-500 ease-in-out"
                  style={{
                    gridTemplateRows: isOpen ? "1fr" : "0fr",
                    opacity: isOpen ? 1 : 0,
                  }}
                >
                  <div className="overflow-hidden">
                    <p className="font-sans text-xs md:text-sm text-white/40 leading-relaxed font-light pb-6 md:pb-8 pr-12">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
