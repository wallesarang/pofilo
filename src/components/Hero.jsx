"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BlurText from "./BlurText";
import SantaHat from "./SantaHat";

gsap.registerPlugin(ScrollTrigger);

export default function Hero() {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".hero-label", { y: 20, opacity: 0, duration: 0.8, ease: "power3.out", delay: 0.2 });
      gsap.from(".hero-line",  { y: 90, opacity: 0, stagger: 0.1, duration: 1.1, ease: "power4.out", delay: 0.4 });
      
      // Premium staggered letter effect for the main name
      gsap.from(".hero-letter", { 
        y: 100, 
        opacity: 0, 
        rotateX: -40,
        stagger: 0.06, 
        duration: 1.2, 
        ease: "power4.out", 
        delay: 0.5 
      });

      gsap.from(".hero-sub",   { y: 30, opacity: 0, duration: 0.9, ease: "power3.out", delay: 0.8 });
    }, ref.current);
    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={ref}
      className="relative min-h-screen md:min-h-[135vh] flex flex-col justify-center pt-28 pb-12 md:pt-36 md:pb-0 px-6 md:px-20 overflow-hidden"
    >
      <div className="relative z-10 w-full">
        <p className="hero-label text-[10px] sm:text-xs text-[#ff6b1a] tracking-[0.16em] uppercase font-bold mb-4 md:mb-6 max-w-[85vw] md:max-w-none">
          Shopify & Next.js Developer
        </p>

        <h1
          className="font-black tracking-tighter leading-[0.75] mb-8 md:mb-12 flex flex-col relative z-10 hero-clamp-text"
        >
          <span className="hero-line block ghost z-0">Hey, I'm</span>
          <span className="block text-white mt-2 md:-mt-6 z-10 hero-perspective">
            {"Sarang".split("").map((char, index) => (
              <span key={index} className="hero-letter inline-block">
                {char === " " ? "\u00A0" : char}
              </span>
            ))}
            <span className="hero-letter inline-block relative group cursor-default">
              .
              <span
                aria-hidden="true"
                className="absolute bottom-[0.16em] left-1/2 -translate-x-[46%] pointer-events-none santa-sway transition-transform duration-300 group-hover:scale-110"
                style={{
                  "--hat-tilt": "-14deg",
                  width: "0.68em",
                  height: "0.68em",
                }}
              >
                <SantaHat size="100%" className="w-full h-full" />
              </span>
            </span>
          </span>
        </h1>

        <div className="max-w-2xl hero-sub flex flex-col gap-6">
          <BlurText
            text="I build fast *Shopify stores* and custom *Next.js websites* for brands that want a better online presence. I focus on clear design, smooth user experience, and simple code that works well on every device."
            delay={25}
            animateBy="words"
            direction="bottom"
            stepDuration={0.22}
            animateOnMount={true}
            className="text-base md:text-[17px] text-white/60 font-medium leading-[1.6]"
          />
          <BlurText
            text="I work with startups, ecommerce brands, and creative teams around the world. I help turn ideas into websites that are easy to use and simple to grow."
            delay={20}
            animateBy="words"
            direction="bottom"
            stepDuration={0.2}
            animateOnMount={true}
            className="text-xs md:text-sm text-white/40 font-light leading-relaxed"
          />
          <BlurText
            text="Every project is built from scratch with *strong SEO*, *fast performance*, and a clean, modern experience in mind."
            delay={15}
            animateBy="words"
            direction="bottom"
            stepDuration={0.18}
            animateOnMount={true}
            className="text-xs md:text-sm text-white/30 font-light leading-relaxed"
          />

          <p className="mt-8 text-[10px] text-white/40 tracking-[0.4em] uppercase font-medium">
            Explore ↓
          </p>
        </div>
      </div>

    </section>
  );
}
