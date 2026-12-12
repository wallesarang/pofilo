"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createSmoothLenis } from "@/lib/lenisConfig";

gsap.registerPlugin(ScrollTrigger);

if (typeof window !== "undefined") {
  const isValidTarget = (t) => {
    if (t === null || t === undefined) return false;
    if (Array.isArray(t) && t.length === 0) return false;
    return true;
  };

  // Safely guard ScrollTrigger.create against null triggers
  if (ScrollTrigger?.create) {
    const _origSTCreate = ScrollTrigger.create;
    ScrollTrigger.create = function (vars) {
      if (!vars) return;
      if (vars.trigger !== undefined && !isValidTarget(vars.trigger)) return;
      try {
        return _origSTCreate.call(this, vars);
      } catch (e) {
        return;
      }
    };
  }

  // Safely guard gsap.timeline against null scrollTrigger triggers
  const _origTimeline = gsap.timeline;
  gsap.timeline = function (vars) {
    if (vars && vars.scrollTrigger) {
      const trg = vars.scrollTrigger.trigger;
      if (trg !== undefined && !isValidTarget(trg)) {
        const { scrollTrigger, ...restVars } = vars;
        return _origTimeline.call(this, restVars);
      }
    }
    try {
      return _origTimeline.call(this, vars);
    } catch (e) {
      return _origTimeline.call(this);
    }
  };

  if (gsap.utils?.toArray) {
    const _origToArray = gsap.utils.toArray;
    gsap.utils.toArray = function (targets, scope, leaveScopes) {
      if (!isValidTarget(targets)) return [];
      try {
        const res = _origToArray.call(this, targets, scope, leaveScopes);
        return Array.isArray(res) ? res.filter(Boolean) : res;
      } catch (err) {
        return [];
      }
    };
  }

  const _origTo = gsap.to;
  const _origFrom = gsap.from;
  const _origFromTo = gsap.fromTo;
  const _origSet = gsap.set;

  gsap.to = function (targets, vars) {
    if (!isValidTarget(targets)) return gsap.timeline();
    if (vars && vars.scrollTrigger && vars.scrollTrigger.trigger !== undefined && !isValidTarget(vars.scrollTrigger.trigger)) {
      delete vars.scrollTrigger;
    }
    try {
      return _origTo.call(this, targets, vars);
    } catch (e) {
      return gsap.timeline();
    }
  };

  gsap.from = function (targets, vars) {
    if (!isValidTarget(targets)) return gsap.timeline();
    if (vars && vars.scrollTrigger && vars.scrollTrigger.trigger !== undefined && !isValidTarget(vars.scrollTrigger.trigger)) {
      delete vars.scrollTrigger;
    }
    try {
      return _origFrom.call(this, targets, vars);
    } catch (e) {
      return gsap.timeline();
    }
  };

  gsap.fromTo = function (targets, fromVars, toVars) {
    if (!isValidTarget(targets)) return gsap.timeline();
    if (toVars && toVars.scrollTrigger && toVars.scrollTrigger.trigger !== undefined && !isValidTarget(toVars.scrollTrigger.trigger)) {
      delete toVars.scrollTrigger;
    }
    try {
      return _origFromTo.call(this, targets, fromVars, toVars);
    } catch (e) {
      return gsap.timeline();
    }
  };

  gsap.set = function (targets, vars) {
    if (!isValidTarget(targets)) return targets;
    try {
      return _origSet.call(this, targets, vars);
    } catch (e) {
      return targets;
    }
  };
}

import dynamic from "next/dynamic";

import Cursor from "@/components/Cursor";
import Navbar from "@/components/Navbar";
const VideoScrub = dynamic(() => import("@/components/VideoScrub"), { ssr: false });
import Hero from "@/components/Hero";
import TrustedBy from "@/components/TrustedBy";
import About from "@/components/About";
import Services from "@/components/Services";
import Work from "@/components/Work";
import WhyMe from "@/components/WhyMe";
import Process from "@/components/Process";
import Testimonials from "@/components/Testimonials";
import FAQ from "@/components/FAQ";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import SeoContent from "@/components/SeoContent";

export default function Home() {
  const blurWrapRef = useRef(null);
  const footerRef   = useRef(null);

  useEffect(() => {
    const lenis = createSmoothLenis();

    lenis.on("scroll", () => {
      ScrollTrigger.update();
      if (blurWrapRef.current && footerRef.current) {
        const footerTop = footerRef.current.getBoundingClientRect().top;
        const vh = window.innerHeight;
        // opacity = 1 while footer is below viewport, fades as footer enters
        const opacity = footerTop >= vh ? 1 : Math.max(0, footerTop / vh);
        blurWrapRef.current.style.opacity = opacity;
      }
    });

    const tick = (time) => { lenis.raf(time * 1000); };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.destroy();
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <main>
      {/* SEO-crawlable structured content (visually hidden) */}
      <SeoContent />

      {/* grain */}
      <div className="grain-overlay" />

      {/* difference cursor */}
      <Cursor />

      {/* sticky scrubbed video — lives behind everything */}
      <VideoScrub />

      {/* fixed nav */}
      <Navbar />

      {/* bottom blur — fixed to viewport, fades when footer arrives */}
      <div ref={blurWrapRef} className="bottom-blur" />

      {/* scrollable sections */}
      <div className="relative z-10">
        <Hero />
        <TrustedBy />
        <About />
        <Services />
        <Work />
        <WhyMe />
        <Process />
        <Testimonials />
        <FAQ />
        <Contact />
        <div ref={footerRef}><Footer /></div>
      </div>
    </main>
  );
}
