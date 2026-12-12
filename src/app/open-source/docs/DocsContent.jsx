"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FiArrowLeft, FiTerminal, FiFolder, FiDatabase,
  FiPlay, FiShield, FiSearch, FiGlobe, FiPackage, FiEdit3,
  FiCopy, FiCheck, FiExternalLink,
} from "react-icons/fi";
import Cursor from "@/components/Cursor";

const NAV = [
  { group: "Setup",
    items: [
      { id: "getting-started",  label: "1. Getting Started",         icon: FiTerminal },
      { id: "supabase",         label: "2. Supabase Setup",           icon: FiDatabase },
      { id: "db-tables",        label: "3. Database Tables",          icon: FiDatabase },
      { id: "resend",           label: "4. Resend Emails",            icon: FiFolder   },
      { id: "env-vars",         label: "5. Environment Variables",    icon: FiShield   },
      { id: "jwt",              label: "6. JWT Secret",               icon: FiShield   },
      { id: "run-dev",          label: "7. Run Dev Server",           icon: FiPlay     },
    ]
  },
  { group: "Admin & Content",
    items: [
      { id: "admin",            label: "8. Admin Dashboard",          icon: FiFolder   },
      { id: "adding-projects",  label: "9. Adding Projects",          icon: FiPackage  },
      { id: "website-tour",     label: "10. Website Structure",       icon: FiGlobe    },
      { id: "editing",          label: "11. Editing Your Info",       icon: FiEdit3    },
    ]
  },
  { group: "Deploy",
    items: [
      { id: "search-console",   label: "12. Google Search Console",   icon: FiSearch   },
      { id: "bing",             label: "13. Bing Webmaster",          icon: FiSearch   },
      { id: "deployment",       label: "14. Deploy to Vercel",        icon: FiGlobe    },
      { id: "security",         label: "15. Security Notes",          icon: FiShield   },
    ]
  },
];

function Code({ children, scroll = false }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    const text = typeof children === "string" ? children : children?.toString?.() ?? "";
    navigator.clipboard.writeText(text.trim()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <div className={`bg-[#0d0d0d] border border-white/8 rounded-2xl relative group ${scroll ? "max-h-80 overflow-y-auto [&::-webkit-scrollbar]:w-[3px] [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-[#ff6b1a]/50 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-[#ff6b1a]" : ""}`}>
      <button
        onClick={handleCopy}
        className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/8 text-white/30 hover:text-white hover:bg-white/10 transition-all duration-200 text-[10px] uppercase tracking-widest"
      >
        {copied ? <FiCheck size={11} className="text-[#ff6b1a]" /> : <FiCopy size={11} />}
        {copied ? <span className="text-[#ff6b1a]">Copied</span> : <span>Copy</span>}
      </button>
      <div className="p-5 pt-10">
        <pre className="text-xs md:text-sm text-white/65 font-mono overflow-x-auto leading-relaxed whitespace-pre">
          {children}
        </pre>
      </div>
    </div>
  );
}

function ExtLink({ href, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-[#ff6b1a] hover:text-white underline underline-offset-2 transition-colors duration-200 group"
    >
      {children}
      <FiExternalLink size={11} className="opacity-60 group-hover:opacity-100 transition-opacity" />
    </a>
  );
}

function IC({ children }) {
  return (
    <code className="text-white/80 bg-white/8 px-1.5 py-0.5 rounded text-[13px] font-mono">{children}</code>
  );
}

function SectionHead({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-4 mb-6">
      <div className="w-10 h-10 shrink-0 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#ff6b1a]">
        <Icon size={18} />
      </div>
      <h2 className="text-xl md:text-2xl text-white font-bold tracking-tight">{title}</h2>
    </div>
  );
}

function Note({ type = "info", children }) {
  const styles = {
    info:   "border-white/10 bg-white/3 text-white/50",
    warn:   "border-yellow-500/30 bg-yellow-500/5 text-yellow-300/70",
    danger: "border-red-500/30 bg-red-500/5 text-red-300/70",
  };
  const labels = { info: "ℹ Note", warn: "⚠ Warning", danger: "🚫 Important" };
  return (
    <div className={`border rounded-xl px-5 py-4 text-sm leading-relaxed ${styles[type]}`}>
      <span className="font-bold mr-2">{labels[type]}</span>{children}
    </div>
  );
}

function Table({ rows }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-white/8">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/8">
            {Object.keys(rows[0]).map(k => (
              <th key={k} className="px-4 py-3 text-left text-[10px] uppercase tracking-widest text-white/30 font-medium">{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-white/5 last:border-0">
              {Object.values(row).map((v, j) => (
                <td key={j} className="px-4 py-3 text-white/50">{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Steps({ items }) {
  return (
    <ol className="space-y-3 text-white/50 leading-relaxed list-decimal list-inside marker:text-[#ff6b1a] marker:font-bold">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ol>
  );
}

export default function DocsContent() {
  const [activeId, setActiveId] = useState("getting-started");
  const allIds = NAV.flatMap(g => g.items.map(i => i.id));
  const sidebarRef = useRef(null);
  const activeButtonRef = useRef(null);

  useEffect(() => {
    if (activeButtonRef.current && sidebarRef.current) {
      const sidebar = sidebarRef.current;
      const btn = activeButtonRef.current;
      const btnTop = btn.offsetTop;
      const btnBottom = btnTop + btn.offsetHeight;
      const sidebarTop = sidebar.scrollTop;
      const sidebarBottom = sidebarTop + sidebar.clientHeight;
      if (btnTop < sidebarTop + 60) {
        sidebar.scrollTo({ top: btnTop - 60, behavior: "smooth" });
      } else if (btnBottom > sidebarBottom - 60) {
        sidebar.scrollTo({ top: btnBottom - sidebar.clientHeight + 60, behavior: "smooth" });
      }
    }
  }, [activeId]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(e => { if (e.isIntersecting) setActiveId(e.target.id); });
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );
    allIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <Cursor />

      <div className="fixed top-0 inset-x-0 z-50 border-b border-white/6 bg-[#080808]/90 backdrop-blur-xl px-6 md:px-10 h-16 flex items-center justify-between">
        <Link href="/open-source" className="inline-flex items-center gap-2 text-white/40 hover:text-[#ff6b1a] transition-colors text-[11px] uppercase tracking-widest font-bold">
          <FiArrowLeft size={14} /> Back
        </Link>
        <span className="text-[11px] uppercase tracking-[0.4em] text-white/20 font-medium hidden md:block">Documentation</span>
        <Link href="/" className="text-[11px] uppercase tracking-widest text-white/30 hover:text-white transition-colors">Home</Link>
      </div>

      <div className="pt-16 flex h-[calc(100vh-4rem)] overflow-hidden">

        <aside ref={sidebarRef} className="hidden lg:flex flex-col w-64 xl:w-72 shrink-0 h-full overflow-y-auto border-r border-white/6 px-6 py-8 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <p className="text-[10px] uppercase tracking-[0.4em] text-white/20 mb-6">Contents</p>
          <nav className="flex flex-col gap-6">
            {NAV.map(group => (
              <div key={group.group}>
                <p className="text-[9px] uppercase tracking-[0.35em] text-white/20 font-bold mb-3">{group.group}</p>
                <ul className="space-y-1">
                  {group.items.map(({ id, label, icon: Icon }) => {
                    const isActive = activeId === id;
                    return (
                      <li key={id}>
                        <button
                          ref={isActive ? activeButtonRef : null}
                          onClick={() => scrollTo(id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] text-left transition-all duration-200 ${
                            isActive
                              ? "bg-[#ff6b1a]/10 text-[#ff6b1a] border border-[#ff6b1a]/20"
                              : "text-white/35 hover:text-white/70 hover:bg-white/4"
                          }`}
                        >
                          <Icon size={12} className="shrink-0" />
                          <span className="leading-tight">{label}</span>
                          {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#ff6b1a] shrink-0" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        <div className="flex-1 h-full overflow-y-auto px-6 md:px-12 xl:px-20 py-12 max-w-4xl [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">

          <div className="mb-16">
            <p className="text-[10px] text-[#ff6b1a] tracking-[0.5em] uppercase font-medium mb-3">Full Setup Guide</p>
            <h1 className="text-4xl md:text-6xl font-black tracking-tighter leading-[0.9] mb-5">
              Documentation
            </h1>
            <p className="text-white/40 text-base md:text-lg leading-relaxed max-w-xl">
              A complete step-by-step guide to install, configure, and deploy your cinematic portfolio using Next.js, Supabase, and Resend.
            </p>
          </div>

          <div className="space-y-20">

            <section id="getting-started" className="scroll-mt-24">
              <SectionHead icon={FiTerminal} title="1. Getting Started" />
              <p className="text-white/50 mb-5 leading-relaxed">Clone the repository and install all dependencies. This project uses Next.js App Router, Tailwind CSS, GSAP, and Supabase.</p>
              <Code>{`git clone https://github.com/5araang/nextjs-cinematic-portfolio.git
cd nextjs-cinematic-portfolio
npm install`}</Code>
              <p className="text-white/50 mt-4 leading-relaxed">After install, the project requires environment variables before it can run. Continue to the next steps.</p>
            </section>

            <section id="supabase" className="scroll-mt-24">
              <SectionHead icon={FiDatabase} title="2. Supabase Setup" />
              <p className="text-white/50 mb-5 leading-relaxed">
                Your portfolio gallery, admin dashboard, analytics, and contact data are all powered by Supabase — a free open-source Firebase alternative.
              </p>
              <div className="space-y-4">
                <div className="bg-white/3 border border-white/8 rounded-xl p-5">
                  <p className="text-white font-bold mb-2 text-sm">Step 1 — Create Account</p>
                  <p className="text-white/45 text-sm leading-relaxed">Go to <ExtLink href="https://supabase.com">supabase.com</ExtLink>, click <strong className="text-white">Start your project</strong>, and sign in with GitHub or Email.</p>
                </div>
                <div className="bg-white/3 border border-white/8 rounded-xl p-5">
                  <p className="text-white font-bold mb-3 text-sm">Step 2 — Create New Project</p>
                  <Table rows={[
                    { Field: "Project Name", Example: "sarang-portfolio" },
                    { Field: "Database Password", Example: "Use a strong password" },
                    { Field: "Region", Example: "Mumbai / Singapore" },
                  ]} />
                </div>
                <div className="bg-white/3 border border-white/8 rounded-xl p-5">
                  <p className="text-white font-bold mb-3 text-sm">Step 3 — Copy API Keys</p>
                  <p className="text-white/45 text-sm mb-3">Go to <IC>Project Settings → API</IC> and copy these three values:</p>
                  <ul className="space-y-2 text-white/45 text-sm">
                    <li>• <IC>Project URL</IC> → <IC>NEXT_PUBLIC_SUPABASE_URL</IC></li>
                    <li>• <IC>Anon/Public Key</IC> → <IC>NEXT_PUBLIC_SUPABASE_ANON_KEY</IC></li>
                    <li>• <IC>Service Role Key</IC> → <IC>SUPABASE_SERVICE_ROLE_KEY</IC></li>
                  </ul>
                  <div className="mt-3">
                    <Note type="danger">Never expose the Service Role Key publicly or commit it to GitHub.</Note>
                  </div>
                </div>
              </div>
            </section>

            <section id="db-tables" className="scroll-mt-24">
              <SectionHead icon={FiDatabase} title="3. Create Database Tables" />
              <p className="text-white/50 mb-5 leading-relaxed">
                Go to <strong className="text-white">Supabase Dashboard → SQL Editor → New Query</strong>, paste the SQL below, and click <strong className="text-white">Run</strong>.
              </p>
              <Code scroll>{`-- ── Works (portfolio gallery) ──────────────────
CREATE TABLE IF NOT EXISTS works (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    title       TEXT        NOT NULL,
    description TEXT        NOT NULL DEFAULT '',
    category    TEXT        NOT NULL DEFAULT 'Website',
    tech        TEXT        NOT NULL DEFAULT '',
    image_url   TEXT        NOT NULL DEFAULT '',
    link        TEXT        NOT NULL DEFAULT '',
    sort_order  INTEGER     NOT NULL DEFAULT 0,
    visible     BOOLEAN     NOT NULL DEFAULT TRUE,
    gallery     JSONB       NOT NULL DEFAULT '[]',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Projects (case-study pages) ─────────────────
CREATE TABLE IF NOT EXISTS projects (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    title       TEXT        NOT NULL,
    description TEXT        NOT NULL DEFAULT '',
    category    TEXT        NOT NULL DEFAULT 'Website',
    tech        TEXT        NOT NULL DEFAULT '',
    image_url   TEXT        NOT NULL DEFAULT '',
    link        TEXT        NOT NULL DEFAULT '',
    sort_order  INTEGER     NOT NULL DEFAULT 0,
    visible     BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Inquiries (contact form) ─────────────────────
CREATE TABLE IF NOT EXISTS inquiries (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT        NOT NULL,
    email      TEXT        NOT NULL DEFAULT '',
    message    TEXT        NOT NULL DEFAULT '',
    ip         TEXT        NOT NULL DEFAULT '',
    read       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Reviews (testimonials) ───────────────────────
CREATE TABLE IF NOT EXISTS reviews (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    author     TEXT        NOT NULL,
    role       TEXT        NOT NULL DEFAULT '',
    company    TEXT        NOT NULL DEFAULT '',
    content    TEXT        NOT NULL,
    rating     INTEGER     NOT NULL DEFAULT 5,
    avatar     TEXT        NOT NULL DEFAULT '',
    approved   BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Visits (page analytics) ─────────────────────
CREATE TABLE IF NOT EXISTS visits (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    page       TEXT        NOT NULL DEFAULT '/',
    referrer   TEXT        NOT NULL DEFAULT '',
    userAgent  TEXT        NOT NULL DEFAULT '',
    ip         TEXT        NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Ad Clicks (link tracking) ───────────────────
CREATE TABLE IF NOT EXISTS ad_clicks (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    label      TEXT        NOT NULL,
    url        TEXT        NOT NULL,
    page       TEXT        NOT NULL DEFAULT '/',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Searches (search tracking) ──────────────────
CREATE TABLE IF NOT EXISTS searches (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    query         TEXT        NOT NULL UNIQUE,
    count         INTEGER     NOT NULL DEFAULT 1,
    last_searched TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Settings (social links, config) ─────────────
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT  PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'
);

INSERT INTO settings (key, value) VALUES
    ('social_links', '{"instagram":"","github":"","linkedin":"","twitter":"","youtube":"","behance":"","dribbble":"","whatsapp":""}'),
    ('coming_soon',  'false')
ON CONFLICT (key) DO NOTHING;

-- ── Row Level Security ───────────────────────────
ALTER TABLE works     ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects  ENABLE ROW LEVEL SECURITY;
ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews   ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits    ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE searches  ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "works_public_read"       ON works      FOR SELECT USING (visible = TRUE);
CREATE POLICY "works_service_all"       ON works      USING (auth.role() = 'service_role');
CREATE POLICY "projects_public_read"    ON projects   FOR SELECT USING (visible = TRUE);
CREATE POLICY "projects_service_all"    ON projects   USING (auth.role() = 'service_role');
CREATE POLICY "inquiries_public_insert" ON inquiries  FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "inquiries_service_all"   ON inquiries  USING (auth.role() = 'service_role');
CREATE POLICY "reviews_public_read"     ON reviews    FOR SELECT USING (approved = TRUE);
CREATE POLICY "reviews_service_all"     ON reviews    USING (auth.role() = 'service_role');
CREATE POLICY "visits_public_insert"    ON visits     FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "visits_service_all"      ON visits     USING (auth.role() = 'service_role');
CREATE POLICY "ad_clicks_public_insert" ON ad_clicks  FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "ad_clicks_service_all"   ON ad_clicks  USING (auth.role() = 'service_role');
CREATE POLICY "searches_public_insert"  ON searches   FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "searches_service_all"    ON searches   USING (auth.role() = 'service_role');
CREATE POLICY "settings_public_read"    ON settings   FOR SELECT USING (TRUE);
CREATE POLICY "settings_service_all"    ON settings   USING (auth.role() = 'service_role');

-- ── Storage Bucket (for image uploads) ──────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('project-photos', 'project-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "photos_public_read"    ON storage.objects FOR SELECT USING (bucket_id = 'project-photos');
CREATE POLICY "photos_service_upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'project-photos' AND auth.role() = 'service_role');
CREATE POLICY "photos_service_delete" ON storage.objects FOR DELETE USING (bucket_id = 'project-photos' AND auth.role() = 'service_role');`}</Code>
            </section>

            <section id="resend" className="scroll-mt-24">
              <SectionHead icon={FiFolder} title="4. Resend Email Setup" />
              <p className="text-white/50 mb-5 leading-relaxed">The contact form uses Resend to deliver messages directly to your inbox.</p>
              <Steps items={[
                <>Go to <ExtLink href="https://resend.com">resend.com</ExtLink> and sign up with GitHub.</>,
                <>Go to <IC>Dashboard → API Keys → Create API Key</IC>.</>,
                <>Set Name: <IC>Portfolio</IC>, Permission: <IC>Full Access</IC>.</>,
                <>Copy the key — it starts with <IC>re_</IC> — into your <IC>.env.local</IC>.</>,
                <>Set <IC>ADMIN_EMAIL</IC> to the email address where you want to receive notifications.</>,
              ]} />
            </section>

            <section id="env-vars" className="scroll-mt-24">
              <SectionHead icon={FiShield} title="5. Environment Variables" />
              <p className="text-white/50 mb-5 leading-relaxed">
                Create a file called <IC>.env.local</IC> in the root of your project and paste the following. Fill in each value.
              </p>
              <Code>{`# ─────────────────────────────────────────────
# SARANG PORTFOLIO — ENVIRONMENT VARIABLES
# NEVER SHARE THIS FILE OR COMMIT TO GITHUB
# ─────────────────────────────────────────────

# ── SUPABASE ──────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# ── RESEND ────────────────────────────────
RESEND_API_KEY=re_your_api_key

# ── ADMIN AUTH ────────────────────────────
ADMIN_PASSWORD=choose-a-strong-password

# ── JWT SECRET ────────────────────────────
JWT_SECRET=your-super-secret-random-string

# ── CONTACT EMAIL ─────────────────────────
ADMIN_EMAIL=you@example.com

# ── WEBSITE URL ───────────────────────────
NEXT_PUBLIC_SITE_URL=https://yourdomain.com

# ── WHATSAPP NUMBER ───────────────────────
NEXT_PUBLIC_WHATSAPP_NUMBER=919876543210

# ── SEO VERIFICATION ──────────────────────
NEXT_PUBLIC_GOOGLE_VERIFICATION=google-code
NEXT_PUBLIC_BING_VERIFICATION=bing-code`}</Code>
              <div className="mt-4">
                <Note type="warn">Add <IC>.env.local</IC> to your <IC>.gitignore</IC> to keep it private.</Note>
              </div>
            </section>

            <section id="jwt" className="scroll-mt-24">
              <SectionHead icon={FiShield} title="6. Generate JWT Secret" />
              <p className="text-white/50 mb-5 leading-relaxed">The admin login uses JWT. Generate a secure random string and paste it as <IC>JWT_SECRET</IC>.</p>
              <p className="text-white/40 text-sm mb-3">Mac / Linux:</p>
              <Code>{`openssl rand -base64 32`}</Code>
              <p className="text-white/40 text-sm mt-4 mb-3">Windows PowerShell:</p>
              <Code>{`[System.Web.Security.Membership]::GeneratePassword(32,4)`}</Code>
            </section>

            <section id="run-dev" className="scroll-mt-24">
              <SectionHead icon={FiPlay} title="7. Run Development Server" />
              <p className="text-white/50 mb-5 leading-relaxed">Start the local dev server. Open your browser at <IC>http://localhost:3000</IC>.</p>
              <Code>{`npm run dev`}</Code>
            </section>

            <section id="admin" className="scroll-mt-24">
              <SectionHead icon={FiFolder} title="8. Admin Dashboard" />
              <p className="text-white/50 mb-5 leading-relaxed">
                The hidden admin panel is at <IC>/admin/login</IC>. Use the password from <IC>ADMIN_PASSWORD</IC> in your <IC>.env.local</IC>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {["Add & Edit Projects", "Manage Gallery & Categories", "Read Contact Messages", "View Analytics & Visits", "Track Link Clicks", "Manage Reviews"].map(f => (
                  <div key={f} className="bg-white/3 border border-white/8 rounded-xl px-4 py-3 text-sm text-white/50 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a]" />{f}
                  </div>
                ))}
              </div>
            </section>

            <section id="adding-projects" className="scroll-mt-24">
              <SectionHead icon={FiPackage} title="9. Adding Projects" />
              <p className="text-white/50 mb-5 leading-relaxed">No code needed. Everything goes through the Admin Dashboard.</p>
              <Steps items={[
                <>Log in at <IC>/admin/login</IC>.</>,
                <>Go to <strong className="text-white">Projects → Add New Project</strong>.</>,
                <>Fill in the fields:</>,
              ]} />
              <div className="mt-4">
                <Table rows={[
                  { Field: "Title", Example: "Nike Concept" },
                  { Field: "Description", Example: "Cinematic branding project" },
                  { Field: "Category", Example: "Website / Designs / Photos / Videos" },
                  { Field: "Image URL", Example: "https://..." },
                  { Field: "Project Link", Example: "https://..." },
                ]} />
              </div>
              <p className="text-white/40 text-sm mt-4">The project instantly appears in the frontend gallery after saving.</p>
            </section>

            <section id="website-tour" className="scroll-mt-24">
              <SectionHead icon={FiGlobe} title="10. Website Structure" />
              <div className="space-y-3">
                {[
                  { section: "Hero", desc: "3D intro animations, GSAP cinematic transitions, smooth scroll." },
                  { section: "About", desc: "Edit from src/app/about/content.js — bio, tech stack, experience, resume." },
                  { section: "Work Gallery", desc: "Interactive WebGL circular gallery, powered by Supabase. Categories: Websites, Designs, Photos, Videos." },
                  { section: "Contact", desc: "Connected to Resend email API and Supabase messages table." },
                  { section: "Admin /admin/login", desc: "Hidden dashboard to manage all content without touching code." },
                ].map(({ section, desc }) => (
                  <div key={section} className="flex gap-4 bg-white/3 border border-white/8 rounded-xl p-4">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] mt-2 shrink-0" />
                    <div>
                      <p className="text-white font-bold text-sm mb-1">{section}</p>
                      <p className="text-white/45 text-sm">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section id="editing" className="scroll-mt-24">
              <SectionHead icon={FiEdit3} title="11. Editing Your Personal Info" />
              <p className="text-white/50 mb-5 leading-relaxed">
                Replace all demo content with your own. Use global search in your editor — <IC>Ctrl + Shift + F</IC> (Windows) or <IC>Cmd + Shift + F</IC> (Mac) — and search these keywords one by one:
              </p>
              <Table rows={[
                { "Search For": "Sarang", "Replace With": "Your name" },
                { "Search For": "example@gmail.com", "Replace With": "Your email" },
                { "Search For": "919876543210", "Replace With": "Your WhatsApp number" },
                { "Search For": "yourdomain.com", "Replace With": "Your website URL" },
                { "Search For": "5araang.in", "Replace With": "Your live domain" },
              ]} />
              <p className="text-white/40 text-sm mt-5 mb-3">Important files to edit directly:</p>
              <div className="space-y-3">
                {[
                  { file: "src/app/about/content.js", desc: "Name, bio, skills, experience, resume URL" },
                  { file: "src/app/layout.js", desc: "SEO title, description, OpenGraph, keywords" },
                  { file: ".env.local", desc: "Email, WhatsApp number, domain URL" },
                  { file: "public/", desc: "Hero video, background images, portrait photos, logos" },
                ].map(({ file, desc }) => (
                  <div key={file} className="bg-white/3 border border-white/8 rounded-xl p-4">
                    <IC>{file}</IC>
                    <p className="text-white/40 text-sm mt-1">{desc}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="search-console" className="scroll-mt-24">
              <SectionHead icon={FiSearch} title="12. Google Search Console" />
              <Steps items={[
                <>Go to <ExtLink href="https://search.google.com/search-console">Google Search Console</ExtLink> and add your domain.</>,
                <>Choose <strong className="text-white">HTML Tag</strong> verification. Copy only the content value from the meta tag.</>,
                <>Paste it into <IC>.env.local</IC> as <IC>NEXT_PUBLIC_GOOGLE_VERIFICATION=xxxx</IC>.</>,
                <>After deployment, submit your sitemap: <IC>https://yourdomain.com/sitemap.xml</IC>.</>,
              ]} />
            </section>

            <section id="bing" className="scroll-mt-24">
              <SectionHead icon={FiSearch} title="13. Bing Webmaster Tools" />
              <Steps items={[
                <>Go to <ExtLink href="https://www.bing.com/webmasters">Bing Webmaster Tools</ExtLink>.</>,
                <>Add your website and copy the verification code.</>,
                <>Paste into <IC>.env.local</IC> as <IC>NEXT_PUBLIC_BING_VERIFICATION=xxxx</IC>.</>,
              ]} />
            </section>

            <section id="deployment" className="scroll-mt-24">
              <SectionHead icon={FiGlobe} title="14. Deploy to Vercel" />
              <p className="text-white/50 mb-5 leading-relaxed">This portfolio is optimized for Vercel — the same company that makes Next.js.</p>
              <Steps items={[
                <>Push your code to a new GitHub repository: <IC>git push</IC>.</>,
                <>Go to <ExtLink href="https://vercel.com">vercel.com</ExtLink>, click <strong className="text-white">Add New → Project</strong>.</>,
                <>Import your GitHub repo.</>,
                <>Under <strong className="text-white">Environment Variables</strong>, paste all keys from your <IC>.env.local</IC>.</>,
                <>Click <strong className="text-white">Deploy</strong>. Done — your portfolio is live.</>,
              ]} />
              <div className="mt-4">
                <Note type="info">After deployment, add your live domain to Supabase's allowed URLs under <IC>Project Settings → Authentication → URL Configuration</IC>.</Note>
              </div>
            </section>

            <section id="security" className="scroll-mt-24">
              <SectionHead icon={FiShield} title="15. Security Notes" />
              <div className="space-y-3">
                {[
                  "Never upload or commit .env.local to GitHub.",
                  "Never expose the Supabase Service Role Key publicly.",
                  "Use a strong, unique ADMIN_PASSWORD.",
                  "Enable Row Level Security (RLS) in Supabase for all tables.",
                  "Use HTTPS domain only — never HTTP in production.",
                  "Rotate your JWT_SECRET periodically.",
                ].map((note, i) => (
                  <div key={i} className="flex items-start gap-3 text-sm text-white/50">
                    <span className="mt-1 w-1.5 h-1.5 rounded-full bg-red-400/60 shrink-0" />
                    {note}
                  </div>
                ))}
              </div>
            </section>

            <div className="border-t border-white/8 pt-12 pb-6">
              <p className="text-white/20 text-sm leading-relaxed">
                Built for creators, designers, filmmakers, and developers. This portfolio is fully open-source and customizable.
              </p>
              <Link href="/open-source" className="inline-flex items-center gap-2 mt-6 text-[#ff6b1a] hover:text-white text-sm font-bold transition-colors group">
                <FiArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> Back to Open Source
              </Link>
            </div>

          </div>
        </div>
      </div>
    </main>
  );
}
