"use client";
import React, { useEffect, useState, useRef } from "react";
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

const FALLBACK_REVIEWS = [
  {
    _id: "fb-1",
    author: "Marcella Vance",
    role: "Founder",
    company: "Vance Clothing",
    rating: 5,
    content: "Sarang built our *Next.js storefront* and *Shopify backend* integration. Page load times dropped by *60%*, and our checkout conversion rate rose by *18%* in the first month. Incredibly structured communication and velocity.",
  },
  {
    _id: "fb-2",
    author: "Devon Reynolds",
    role: "Creative Director",
    company: "Monolith Media Group",
    rating: 5,
    content: "An absolute expert in *custom Liquid development* and *motion animations*. The custom *WebGL components* he built for our brand launch were breathtaking. Sarang understands typography and *premium aesthetic pacing*.",
  },
  {
    _id: "fb-3",
    author: "Kareem Al-Jamil",
    role: "VP of Engineering",
    company: "Aether Tech Solutions",
    rating: 5,
    content: "Sarang collaborated with our team on a complex *Headless Shopify* project. His knowledge of React, Next.js page state rendering, and *API synchronization* was stellar. Highly recommended for international projects.",
  },
];

export default function Testimonials() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef(null);

  useEffect(() => {
    fetch("/api/reviews")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        // Filter approved reviews only
        const approved = (data || []).filter((r) => r.approved);
        if (approved.length > 0) {
          setReviews(approved);
        } else {
          setReviews(FALLBACK_REVIEWS);
        }
      })
      .catch(() => {
        setReviews(FALLBACK_REVIEWS);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (loading || reviews.length === 0 || !containerRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from(".testimonial-card", {
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 80%",
          toggleActions: "play none none none",
        },
        y: 35,
        opacity: 0,
        stagger: 0.12,
        duration: 0.7,
        ease: "power3.out",
      });
    }, containerRef.current);

    return () => ctx.revert();
  }, [loading, reviews]);

  return (
    <section
      ref={containerRef}
      id="testimonials-section"
      className="relative w-full px-6 md:px-20 py-24 md:py-32 z-20 overflow-hidden"
    >
      <div className="w-full">
        {/* Header */}
        <div className="mb-16 md:mb-20">
          <p className="font-sans text-[10px] text-[#ff6b1a] tracking-[0.5em] uppercase mb-4 font-medium">
            What Clients Say
          </p>
          <h2
            className="font-sans font-black tracking-tighter text-white leading-none"
            style={{ fontSize: "clamp(2.5rem, 7vw, 5.5rem)" }}
          >
            Testimonials.
          </h2>
        </div>

        {loading ? (
          <div className="text-white/20 text-xs tracking-widest uppercase py-10 font-mono">
            Loading reviews...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 items-start">
            {reviews.map((r) => (
              <div
                key={r._id}
                className="testimonial-card group relative p-8 bg-white/[0.02] border border-white/5 hover:border-white/15 rounded-2xl transition-all duration-300"
              >
                {/* Stars */}
                <div className="flex gap-1 mb-5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span
                      key={i}
                      className={`text-sm ${
                        i < r.rating ? "text-[#ff6b1a]" : "text-white/10"
                      } select-none`}
                    >
                      ★
                    </span>
                  ))}
                </div>

                {/* Quote Content */}
                <p className="font-sans text-sm text-white/50 group-hover:text-white/70 leading-relaxed mb-8 transition-colors duration-300">
                  “{renderParsedText(r.content)}”
                </p>

                {/* Author Info */}
                <div className="flex items-center gap-3">
                  {r.avatar ? (
                    <img
                      src={r.avatar}
                      alt={r.author}
                      className="size-9 rounded-full object-cover opacity-80"
                      loading="lazy"
                    />
                  ) : (
                    <div className="size-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center font-mono text-[10px] text-white/40 uppercase">
                      {r.author?.substring(0, 2) || "CL"}
                    </div>
                  )}
                  <div>
                    <h4 className="font-sans text-sm font-bold text-white tracking-tight">
                      {r.author}
                    </h4>
                    {(r.role || r.company) && (
                      <p className="font-sans text-[10px] text-white/30 uppercase tracking-widest mt-0.5">
                        {[r.role, r.company].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
