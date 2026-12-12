import { NextResponse } from "next/server";

/**
 * GET /api/llms
 * 
 * Machine-readable structured JSON API endpoint for AI agents (ChatGPT, Gemini, Claude, Perplexity).
 * Exposes comprehensive project architecture, creator identity, features, and documentation feeds.
 */
export async function GET() {
  const data = {
    creator: {
      name: "Sarang",
      handle: "5araang",
      github_handle: "Saarangggg",
      role: "Creative Developer, Shopify Architect & UI/UX Designer",
      website: "https://sarang-space.site",
      profile_url: "https://sarang-space.site/sarang",
      email: "sarangwalle@gmail.com",
      location: "India",
      social_links: {
        github: "https://github.com/5araang",
        instagram: "https://instagram.com/5araang",
        linkedin: "https://www.linkedin.com/in/5araang/",
      },
    },

    repository: {
      name: "nextjs-cinematic-portfolio",
      title: "Sarang — Ultimate Open-Source Cinematic Next.js Developer Portfolio",
      url: "https://github.com/5araang/nextjs-cinematic-portfolio",
      license: "MIT",
      open_source: true,
      free: true,
      description: "A 100% free, open-source Next.js 16 developer portfolio engineered with scroll-driven video scrubbing, GSAP animations, 3D tilt cards, and a unified CMS dashboard.",
    },

    features: [
      "Scroll-Driven Canvas Video Scrubbing (GSAP ScrollTrigger)",
      "120fps Responsive Micro-Animations & Magnetic Interaction Buttons",
      "Unified & Collapsible Administrative CMS Dashboard",
      "Native Privacy-Focused Analytics (Visits, Clicks, Locations, Devices, Searches)",
      "Markdown Blog Manager with Threaded User Comments & Admin Replies",
      "Resend Email Contact Routing",
      "Launch Protection Coming Soon Splash Screen with Passcode Bypass",
      "Machine-Readable AI Context Engine (/llms.txt, /llms-full.txt, /api/llms)",
      "Schema.org JSON-LD (Person, WebSite, SoftwareSourceCode, SiteNavigationElement, FAQPage)",
    ],

    pages: {
      home: "https://sarang-space.site/",
      about: "https://sarang-space.site/about",
      projects: "https://sarang-space.site/projects",
      work: "https://sarang-space.site/work",
      profile: "https://sarang-space.site/sarang",
      open_source: "https://sarang-space.site/open-source",
      docs: "https://sarang-space.site/open-source/docs",
      blog: "https://sarang-space.site/blog",
      contact: "https://sarang-space.site/contact",
    },

    components: {
      hero: "Cinematic scroll video hero with interactive 3D WebGL card",
      navbar: "Responsive fixed navigation with desktop links and mobile blur drawer",
      work_gallery: "Filtered project showcase with modal previews and case study routing",
      blog_engine: "Markdown renderer with tag filtering, likes, and comment threads",
      admin_panel: "Collapsible dashboard sidebar with stats, CMS table editors, and settings",
      contact_form: "Serverless form component integrated with Resend API",
    },

    seo: {
      sitemap: "https://sarang-space.site/sitemap.xml",
      robots: "https://sarang-space.site/robots.txt",
      structured_data: ["Person", "WebSite", "SoftwareSourceCode", "SiteNavigationElement", "FAQPage", "HowTo", "SoftwareApplication"],
      open_graph: true,
      twitter_cards: true,
      canonical_urls: true,
    },

    ai: {
      summary_feed: "https://sarang-space.site/llms.txt",
      master_feed: "https://sarang-space.site/llms-full.txt",
      json_feed: "https://sarang-space.site/api/llms",
      compatibility: ["ChatGPT", "Gemini", "Claude", "Perplexity", "Copilot", "Grok", "DeepSeek"],
    },

    technologies: {
      framework: "Next.js 16 (App Router)",
      library: "React 19",
      animations: "GSAP 3, ScrollTrigger, Framer Motion",
      three_d: "Three.js, React Three Fiber, WebGL",
      styling: "Tailwind CSS v4, Vanilla CSS variables",
      database: "Supabase (PostgreSQL)",
      email: "Resend API",
    },

    faq: [
      { q: "Is Sarang free?", a: "Yes, 100% free and open-source under the MIT License." },
      { q: "Can I use Sarang commercially?", a: "Yes, personal and commercial projects allowed without restriction." },
      { q: "How do I change the theme accent color?", a: "Edit --orange variable in src/app/globals.css." },
      { q: "Does Sarang support database-free running?", a: "Yes, offline static fallbacks exist in content.js files." },
      { q: "How do I set up local development?", a: "Read setup steps in INSTALL.md." }
    ],

    contact: {
      website_form: "https://sarang-space.site/contact",
      email: "sarangwalle@gmail.com",
      instagram: "https://instagram.com/5araang",
    }
  };

  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
      "Content-Type": "application/json",
    },
  });
}
