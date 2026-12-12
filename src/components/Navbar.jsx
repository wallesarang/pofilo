"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { FiGithub } from "react-icons/fi";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import ContactPopup from "./ContactPopup";
import SantaHat from "./SantaHat";

gsap.registerPlugin(ScrollTrigger);

const LINKS = [
  { label: "Projects", href: "/projects" },
  { label: "About", href: "/about" },
  { label: "Open Source", href: "/open-source" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

export default function Navbar() {
  const navRef    = useRef(null);
  const menuRef   = useRef(null);
  const pathname  = usePathname();
  const [open, setOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);

  // Close menu on route change
  useEffect(() => { setOpen(false); }, [pathname]);

  // Lock body scroll when menu open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  useEffect(() => {
    if (!navRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        navRef.current,
        { y: -30, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.2, ease: "power3.out", delay: 0.3 }
      );
    }, navRef.current);
    return () => ctx.revert();
  }, []);

  // Mobile menu transitions are handled within the MobileMenu component mount hook

  const getBackLink = (path) => {
    if (path?.startsWith("/services/")) return "/services";
    if (path?.startsWith("/project/")) return "/projects";
    if (path?.startsWith("/blog/")) return "/blog";
    return "/";
  };

  const getBackLabel = (path) => {
    if (path?.startsWith("/services/")) return "Services";
    if (path?.startsWith("/project/")) return "Works";
    if (path?.startsWith("/blog/")) return "Blog";
    return "Back";
  };

  return (
    <>
      <nav
        ref={navRef}
        aria-label="Main navigation"
        className="fixed top-0 left-0 right-0 z-[60] flex justify-between items-center px-5 md:px-20 py-4 md:py-7"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none" />

        {/* Logo + back */}
        <div className="relative flex items-center gap-3 md:gap-5">
          {pathname !== "/" && (
            <Link href={getBackLink(pathname)} className="flex items-center gap-2 text-white/40 hover:text-[#ff6b1a] transition-colors duration-300 group">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="transition-transform duration-300 group-hover:-translate-x-1">
                <path d="M11 14L6 9l5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="text-[10px] tracking-[0.35em] uppercase font-medium">{getBackLabel(pathname)}</span>
            </Link>
          )}
          <Link href="/" className="flex items-center hover:opacity-80 transition-opacity duration-300">
            <Image
              src="/photo/logo navbar inverse.png"
              alt="Sarang — Portfolio Designer & Creative Developer"
              width={120} height={40}
              sizes="120px"
              className="h-7 md:h-9 w-auto"
              priority
            />
          </Link>
        </div>

        {/* Desktop links */}
        <ul className="relative hidden md:flex items-center gap-2 text-[11px] uppercase tracking-[0.28em] font-medium">
          {LINKS.map(({ label, href, external, badge }) => {
            const active = pathname === href;
            return (
              <li key={href}>
                {external ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 transition-all duration-300 text-white/50 hover:text-[#25D366] flex items-center gap-1.5 group"
                  >
                    <span>{label}</span>
                    {badge && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#25D366]/20 text-[#25D366] font-bold border border-[#25D366]/30 tracking-tight">
                        {badge}
                      </span>
                    )}
                  </a>
                ) : (
                  <Link href={href} className={`px-4 py-2 transition-all duration-300 ${active ? "text-[#ff6b1a]" : "text-white/50 hover:text-white/80"}`}>
                    {label}
                  </Link>
                )}
              </li>
            );
          })}
          <li aria-hidden="true" className="w-px h-3 bg-white/10 mx-2" />
          <li>
            <Link href="/open-source" className="text-white/50 hover:text-white transition-colors duration-300 flex items-center p-2" title="Open Source Project">
              <FiGithub size={16} />
            </Link>
          </li>
          <li className="ml-2 relative">
            <button 
              suppressHydrationWarning
              type="button"
              onClick={() => setIsContactOpen(true)}
              className="relative px-5 py-2 bg-[#ff6b1a] text-black font-bold rounded-full hover:bg-white hover:text-black transition-colors duration-300 flex items-center gap-2 group"
            >
              <span>Start Now</span>
              <span
                aria-hidden="true"
                className="absolute -top-3.5 -right-2 pointer-events-none santa-sway transition-transform duration-300 group-hover:scale-115"
                style={{ "--hat-tilt": "14deg" }}
              >
                <SantaHat size={26} />
              </span>
            </button>
          </li>
        </ul>        {/* Mobile hamburger */}
        <button
          suppressHydrationWarning
          type="button"
          onClick={() => setOpen(v => !v)}
          className="relative md:hidden flex flex-col justify-center items-center w-10 h-10 gap-[6px] z-[60]"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          <span className={`block w-6 h-[1.5px] bg-white transition-all duration-300 origin-center ${open ? "rotate-45 translate-y-[7.5px]" : ""}`} />
          <span className={`block w-6 h-[1.5px] bg-white transition-all duration-300 ${open ? "opacity-0 scale-x-0" : ""}`} />
          <span className={`block w-6 h-[1.5px] bg-white transition-all duration-300 origin-center ${open ? "-rotate-45 -translate-y-[7.5px]" : ""}`} />
        </button>
      </nav>
 
      {/* Mobile fullscreen menu overlay */}
      {open && (
        <MobileMenu
          menuRef={menuRef}
          pathname={pathname}
          setOpen={setOpen}
          setIsContactOpen={setIsContactOpen}
          LINKS={LINKS}
        />
      )}
      {/* Contact Popup */}
      <ContactPopup isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
    </>
  );
}

// Standalone MobileMenu component to run transition animation safely on mount
function MobileMenu({ menuRef, pathname, setOpen, setIsContactOpen, LINKS }) {
  useEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    gsap.fromTo(el,
      { opacity: 0, y: -20 },
      { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }
    );
    gsap.fromTo(".mobile-nav-link",
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, stagger: 0.08, duration: 0.5, ease: "power3.out", delay: 0.1 }
    );
  }, [menuRef]);

  return (
    <div
      ref={menuRef}
      className="fixed inset-0 z-[55] bg-black/95 backdrop-blur-xl flex flex-col justify-center items-start px-6 md:hidden"
    >
      <ul className="flex flex-col gap-8 w-full">
        {LINKS.map(({ label, href, external, badge }) => {
          const active = pathname === href;
          return (
            <li key={href} className="mobile-nav-link">
              {external ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 text-4xl font-black tracking-tighter text-[#25D366] hover:text-white transition-colors duration-300"
                >
                  <span>{label}</span>
                  {badge && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#25D366]/20 text-[#25D366] font-bold border border-[#25D366]/30">
                      {badge}
                    </span>
                  )}
                </a>
              ) : (
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  className={`block text-4xl font-black tracking-tighter transition-colors duration-300 ${active ? "text-[#ff6b1a]" : "text-white/70 hover:text-white"}`}
                >
                  {label}
                </Link>
              )}
            </li>
          );
        })}
        <li className="mobile-nav-link mt-4 pt-4 border-t border-white/10 flex flex-col gap-6">
           <Link
             href="/open-source"
             onClick={() => setOpen(false)}
             className="flex items-center gap-4 text-2xl font-bold tracking-tight text-white/50 hover:text-white transition-colors duration-300"
           >
             <FiGithub size={24} />
             Open Source
           </Link>
           <button 
             suppressHydrationWarning
             type="button"
             onClick={() => {
               setOpen(false);
               setIsContactOpen(true);
             }}
             className="relative w-full py-4 bg-[#ff6b1a] text-black text-xl font-bold tracking-tight rounded-2xl hover:bg-white hover:text-black transition-colors duration-300 flex items-center justify-center gap-2"
           >
             <span>Start Now</span>
             <span
               aria-hidden="true"
               className="absolute -top-3.5 right-4 pointer-events-none santa-sway"
               style={{ "--hat-tilt": "14deg" }}
             >
               <SantaHat size={30} />
             </span>
           </button>
        </li>
      </ul>
      <div className="mobile-nav-link mt-16 text-[10px] text-white/20 tracking-[0.4em] uppercase">
        Sarang Space
      </div>
    </div>
  );
}
