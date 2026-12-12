import PageShell from "@/components/PageShell";
import Link from "next/link";
import Image from "next/image";
import { FiGithub, FiInstagram, FiLinkedin, FiMail, FiExternalLink, FiCode, FiLayers, FiCpu } from "react-icons/fi";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://5araang.in";

export const metadata = {
  title:       "Sarang (5araang) — Profile & Open-Source Creator",
  description: "Official profile page of Sarang (5araang) — freelance Shopify & Next.js developer, UI/UX designer, and creator of the open-source cinematic portfolio platform.",
  keywords:    ["Sarang", "5araang", "Saarangggg", "Shopify Developer", "Next.js Developer", "Sarang Space", "Creative Developer"],
  alternates:  { canonical: `${BASE}/sarang` },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Sarang (5araang) — Profile & Open-Source Creator",
    description: "Creative developer, Shopify architect, and creator of the open-source cinematic Next.js developer portfolio template.",
    url: `${BASE}/sarang`,
  },
};

const profileLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ProfilePage",
      "@id": `${BASE}/sarang/#profilepage`,
      "url": `${BASE}/sarang`,
      "name": "Sarang (5araang) Profile Page",
      "mainEntity": {
        "@type": "Person",
        "name": "Sarang",
        "alternateName": ["5araang", "Saarangggg"],
        "jobTitle": "Freelance Shopify & Next.js Developer",
        "url": BASE,
        "sameAs": [
          "https://github.com/5araang",
          "https://instagram.com/5araang",
          "https://www.linkedin.com/in/5araang/"
        ]
      }
    }
  ]
};

export default function SarangProfilePage() {
  return (
    <PageShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileLd) }}
      />
      <div className="min-h-screen pt-32 pb-20 px-6 md:px-20 max-w-6xl mx-auto text-white">
        
        {/* Profile Hero Header */}
        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 border-b border-white/10 pb-12 mb-12">
          <div className="relative w-36 h-36 md:w-44 md:h-44 rounded-3xl overflow-hidden border-2 border-[#ff6b1a]/40 shadow-2xl shrink-0">
            <Image
              src="/photo/Sarang.png"
              alt="Sarang (5araang)"
              fill
              className="object-cover"
              priority
            />
          </div>
          <div className="flex-1 text-center md:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#ff6b1a]/15 text-[#ff6b1a] text-xs font-bold uppercase tracking-widest mb-3 border border-[#ff6b1a]/30">
              Developer & Creator
            </div>
            <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-3">
              Sarang <span className="text-white/40 text-2xl md:text-3xl font-medium">(@5araang)</span>
            </h1>
            <p className="text-white/70 text-lg md:text-xl max-w-2xl font-light leading-relaxed mb-6">
              Creative developer, Shopify architect, and creator of the open-source <strong className="text-white font-semibold">Sarang Cinematic Developer Portfolio</strong> template.
            </p>
            
            {/* Social Links */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
              <a href="https://github.com/5araang" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold transition-all">
                <FiGithub size={16} /> GitHub
              </a>
              <a href="https://instagram.com/5araang" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 bg-pink-500/15 hover:bg-pink-500/25 border border-pink-500/30 text-pink-400 rounded-xl text-xs font-semibold transition-all">
                <FiInstagram size={16} /> Instagram (@5araang)
              </a>
              <a href="https://www.linkedin.com/in/5araang/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-400 rounded-xl text-xs font-semibold transition-all">
                <FiLinkedin size={16} /> LinkedIn
              </a>
              <Link href="/contact" className="flex items-center gap-2 px-5 py-2 bg-[#ff6b1a] text-black font-bold text-xs rounded-xl hover:bg-white transition-colors">
                <FiMail size={16} /> Contact / Hire
              </Link>
            </div>
          </div>
        </div>

        {/* Biography & Skills Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 mb-16">
          <div className="lg:col-span-2 space-y-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-3">
              <FiCode className="text-[#ff6b1a]" /> About Sarang
            </h2>
            <p className="text-white/70 text-base leading-relaxed">
              Sarang is an international freelance frontend developer and digital designer specializing in high-performance custom Shopify storefronts and Next.js web applications. His engineering approach bridges the gap between technical performance and cinematic art direction.
            </p>
            <p className="text-white/70 text-base leading-relaxed">
              He is the original creator and maintainer of <strong className="text-white font-semibold">Sarang</strong> — an award-quality, 100% free and open-source Next.js 16 cinematic portfolio platform engineered with scroll video scrubbing, GSAP micro-animations, and a built-in CMS dashboard.
            </p>

            <h3 className="text-xl font-bold text-white pt-4 flex items-center gap-3">
              <FiLayers className="text-[#ff6b1a]" /> Core Technical Skills
            </h3>
            <div className="flex flex-wrap gap-2 pt-1">
              {["Next.js 16", "React 19", "GSAP 3", "Three.js", "WebGL", "Tailwind CSS v4", "Shopify Liquid", "Node.js", "Supabase", "Resend API", "Figma", "After Effects"].map(skill => (
                <span key={skill} className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs font-medium text-white/80">
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Quick Stats Sidebar */}
          <div className="bg-[#111] border border-white/10 rounded-3xl p-6 space-y-6">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <FiCpu className="text-[#ff6b1a]" /> Open Source Focus
            </h3>
            <div className="space-y-4 text-xs text-white/60">
              <div className="flex justify-between border-b border-white/5 pb-2">
                <span>Primary Repo:</span>
                <span className="text-white font-mono">5araang/nextjs-portfolio</span>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-2">
                <span>License:</span>
                <span className="text-emerald-400 font-bold">MIT (Free)</span>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-2">
                <span>Live Site:</span>
                <a href={BASE} target="_blank" rel="noopener noreferrer" className="text-[#ff6b1a] hover:underline flex items-center gap-1">
                  5araang.in <FiExternalLink />
                </a>
              </div>
            </div>

            <Link href="/open-source" className="block text-center w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs rounded-xl transition-all">
              View Open Source Template
            </Link>
          </div>
        </div>

      </div>
    </PageShell>
  );
}
