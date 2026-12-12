"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FiGithub, FiDownload, FiBook, FiUsers, FiEye, FiArrowDown, FiStar, FiGitBranch, FiExternalLink } from "react-icons/fi";
import TrackedLink from "@/components/TrackedLink";
import Cursor from "@/components/Cursor";
import { slugify } from "@/lib/slugify";

function CountUp({ target, suffix = "" }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!target) return;
    let start = 0;
    const duration = 1200;
    const step = 16;
    const increment = target / (duration / step);
    const timer = setInterval(() => {
      start += increment;
      if (start >= target) { setVal(target); clearInterval(timer); }
      else setVal(Math.floor(start));
    }, step);
    return () => clearInterval(timer);
  }, [target]);
  return <>{val.toLocaleString()}{suffix}</>;
}

const GITHUB_USER = "5araang";
const GITHUB_REPO = "5araang/nextjs-cinematic-portfolio";

const CATEGORIES = ["Code", "Videos", "Templates", "Designs"];

export default function OpenSourceView() {
  const [stats, setStats] = useState(null);
  const [ghRepo, setGhRepo] = useState(null);
  const [ghUser, setGhUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");

  useEffect(() => {
    fetch("/api/analytics/visit")
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setStats(data); })
      .catch(() => {});

    fetch(`https://api.github.com/repos/${GITHUB_REPO}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setGhRepo(data); })
      .catch(() => {});

    fetch(`https://api.github.com/users/${GITHUB_USER}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setGhUser(data); })
      .catch(() => {});

    fetch("/api/open-source")
      .then(r => r.ok ? r.json() : [])
      .then(data => setProjects(data))
      .catch(() => {});
  }, []);

  const downloads  = stats?.totalDownloads ?? 0;
  const repoViews  = stats?.clicksByLabel?.find?.(c => c._id === "Open Source Repository")?.count ?? 0;
  const totalVisits = stats?.totalVisits ?? 0;
  const stars = ghRepo?.stargazers_count ?? 0;
  const forks = ghRepo?.forks_count ?? 0;

  return (
    <main className="min-h-screen pt-32 pb-20 px-6 md:px-20 flex flex-col items-center justify-center relative overflow-hidden">
      <Cursor />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#ff6b1a]/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-3xl w-full text-center flex flex-col items-center">
        <div className="w-20 h-20 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mb-8">
          <FiGithub size={40} className="text-[#ff6b1a]" />
        </div>

        <h1 className="text-white text-5xl md:text-7xl font-black tracking-tighter mb-6">
          Open Source <br/>
          <span className="text-white/30">Initiative</span>
        </h1>

        <p className="text-white/50 text-lg md:text-xl font-light leading-relaxed max-w-2xl mx-auto mb-10">
          This portfolio is entirely open-source. My goal is to help other developers build premium, high-end cinematic experiences by studying the code, animations, and architecture used here.
        </p>

        {/* ── GitHub Profile Card ── */}
        <a
          href={`https://github.com/${GITHUB_USER}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center gap-4 bg-white/[0.03] hover:bg-white/[0.06] border border-white/8 rounded-2xl p-4 mb-6 transition-all duration-300 group text-left"
        >
          {ghUser?.avatar_url ? (
            <img src={ghUser.avatar_url} alt={GITHUB_USER} className="w-12 h-12 rounded-full border border-white/10" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <FiGithub size={20} className="text-white/30" />
            </div>
          )}
          <div className="flex-1 min-w-0 text-left">
            <p className="text-white font-bold text-sm">{ghUser?.name || GITHUB_USER}</p>
            <p className="text-white/30 text-xs truncate">{ghUser?.bio || `github.com/${GITHUB_USER}`}</p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-1.5 text-white/40">
              <FiStar size={13} className="text-yellow-400" />
              <span className="text-sm font-bold text-white">{ghRepo ? stars.toLocaleString() : <span className="text-white/20">—</span>}</span>
            </div>
            <div className="flex items-center gap-1.5 text-white/40">
              <FiGitBranch size={13} />
              <span className="text-sm font-bold text-white">{ghRepo ? forks.toLocaleString() : <span className="text-white/20">—</span>}</span>
            </div>
            <FiExternalLink size={13} className="text-white/20 group-hover:text-[#ff6b1a] transition-colors" />
          </div>
        </a>

        {/* ── Live Stats ── */}
        <div className="w-full grid grid-cols-3 gap-3 mb-12">
          {[
            { icon: FiArrowDown, label: "Downloads",    value: downloads,   suffix: "+" },
            { icon: FiEye,       label: "Repo Views",   value: repoViews,   suffix: "+" },
            { icon: FiUsers,     label: "Site Visits",  value: totalVisits, suffix: "+" },
          ].map(({ icon: Icon, label, value, suffix }) => (
            <div key={label} className="flex flex-col items-center gap-1.5 py-5 px-3 bg-white/[0.03] border border-white/8 rounded-2xl">
              <Icon size={14} className="text-[#ff6b1a] mb-1" />
              <span className="text-white font-black text-2xl md:text-3xl tracking-tighter">
                {stats ? <CountUp target={value} suffix={suffix} /> : <span className="text-white/20 animate-pulse">—</span>}
              </span>
              <span className="text-[9px] uppercase tracking-[0.35em] text-white/25 font-medium">{label}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
          <TrackedLink
            href="https://github.com/5araang/nextjs-cinematic-portfolio"
            isExternal={true}
            target="_blank"
            rel="noopener noreferrer"
            label="Open Source Repository"
            className="w-full sm:w-auto px-8 py-4 bg-white text-black font-black text-[11px] uppercase tracking-[0.2em] rounded-full hover:scale-105 transition-transform duration-300 flex items-center justify-center gap-3"
          >
            <FiGithub size={16} />
            View Repository
          </TrackedLink>

          <TrackedLink
            href="https://github.com/5araang/nextjs-cinematic-portfolio/archive/refs/heads/main.zip"
            isExternal={true}
            target="_blank"
            rel="noopener noreferrer"
            label="Open Source Download"
            className="w-full sm:w-auto px-8 py-4 bg-transparent border border-white/10 text-white font-bold text-[11px] uppercase tracking-[0.2em] rounded-full hover:bg-white/5 transition-colors duration-300 flex items-center justify-center gap-3"
          >
            <FiDownload size={16} />
            Download Source
          </TrackedLink>

          <TrackedLink
            href="/open-source/docs"
            label="Open Source Docs"
            className="w-full sm:w-auto px-8 py-4 bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 text-[#ff6b1a] font-bold text-[11px] uppercase tracking-[0.2em] rounded-full hover:bg-[#ff6b1a]/20 transition-colors duration-300 flex items-center justify-center gap-3"
          >
            <FiBook size={16} />
            Documentation
          </TrackedLink>
        </div>

        <div className="mt-20 pt-10 border-t border-white/5 w-full">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            <div className="p-6 bg-white/[0.02] border border-white/5 rounded-3xl hover:bg-white/[0.04] transition-colors">
              <h3 className="text-white font-bold mb-2">Modern Stack</h3>
              <p className="text-white/40 text-sm">Built with Next.js App Router, React, and Tailwind CSS for optimal performance.</p>
            </div>
            <div className="p-6 bg-white/[0.02] border border-white/5 rounded-3xl hover:bg-white/[0.04] transition-colors">
              <h3 className="text-white font-bold mb-2">Cinematic Motion</h3>
              <p className="text-white/40 text-sm">Smooth, high-end animations powered by GSAP and custom WebGL components.</p>
            </div>
            <div className="p-6 bg-white/[0.02] border border-white/5 rounded-3xl hover:bg-white/[0.04] transition-colors">
              <h3 className="text-white font-bold mb-2">Admin Dashboard</h3>
              <p className="text-white/40 text-sm">Includes a secure, hidden admin panel connected to a robust database.</p>
            </div>
          </div>
        </div>

        {/* ── Custom Open Source Projects ── */}
        {projects.length > 0 && (
          <div className="mt-24 pt-10 border-t border-white/5 w-full text-left">
            <h2 className="text-white text-3xl font-black tracking-tighter mb-2">Creative Assets & Code</h2>
            <p className="text-white/40 text-sm font-light mb-8 max-w-2xl">Explore direct download links for film overlays, video packages, animations, and extra open-source code templates.</p>

            <div className="flex flex-wrap gap-2 mb-8 border-b border-white/5 pb-6">
              {["All", ...CATEGORIES].map(cat => {
                const count = cat === "All" ? projects.length : projects.filter(p => p.category === cat).length;
                if (count === 0 && cat !== "All") return null;
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-full text-[10px] uppercase tracking-widest font-black transition-all ${
                      active
                        ? "bg-[#ff6b1a] text-black"
                        : "bg-white/5 text-white/50 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
              {(selectedCategory === "All" ? projects : projects.filter(p => p.category === selectedCategory)).map(proj => (
                <ProjectCard key={proj.id} project={proj} />
              ))}
            </div>
          </div>
        )}

      </div>
    </main>
  );
}

function ProjectCard({ project }) {
  const [stars, setStars] = useState(null);

  useEffect(() => {
    if (!project.github_repo) return;
    fetch(`https://api.github.com/repos/${project.github_repo}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) setStars(data.stargazers_count);
      })
      .catch(() => {});
  }, [project.github_repo]);

  return (
    <div className="flex flex-col md:flex-row gap-5 p-5 bg-white/[0.02] border border-white/5 hover:border-white/10 rounded-3xl transition-all duration-300 group hover:bg-white/[0.04] text-left">
      {project.image_url ? (
        <Link href={`/open-source/${slugify(project.title)}`} className="shrink-0">
          <img
            src={project.image_url}
            alt={project.title}
            className="w-full md:w-32 h-32 object-cover rounded-2xl border border-white/10 hover:opacity-80 transition-opacity"
          />
        </Link>
      ) : (
        <Link href={`/open-source/${slugify(project.title)}`} className="w-full md:w-32 h-32 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 hover:bg-white/10 transition-colors">
          <FiGithub size={30} className="text-white/15" />
        </Link>
      )}

      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="text-white font-bold text-lg group-hover:text-[#ff6b1a] transition-colors truncate">
              <Link href={`/open-source/${slugify(project.title)}`}>
                {project.title}
              </Link>
            </h3>
            <span className="text-[9px] uppercase tracking-wider bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 text-[#ff6b1a] px-2 py-0.5 rounded shrink-0">
              {project.category}
            </span>
          </div>
          <p className="text-white/45 text-xs font-light line-clamp-2 leading-relaxed mb-4">
            {project.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-y-3 gap-x-2 border-t border-white/5 pt-4 mt-auto w-full">
          {project.github_repo && stars !== null ? (
            <div className="flex items-center gap-1.5 text-white/40 text-xs whitespace-nowrap shrink-0">
              <FiStar size={13} className="text-yellow-400" />
              <span className="font-bold text-white/70">{stars} stars</span>
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-4 ml-auto shrink-0">
            {project.demo_url && (
              <a
                href={project.demo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/60 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                Demo <FiExternalLink size={12} />
              </a>
            )}
            {project.github_repo ? (
              <TrackedLink
                href={`https://github.com/${project.github_repo}`}
                isExternal={true}
                target="_blank"
                rel="noopener noreferrer"
                label={`View Repository: ${project.title}`}
                className="px-4 py-2 bg-white text-black font-black text-[10px] uppercase tracking-wider rounded-full hover:scale-105 transition-transform flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <FiGithub size={12} /> GitHub
              </TrackedLink>
            ) : project.download_url ? (
              <TrackedLink
                href={project.download_url}
                isExternal={true}
                target="_blank"
                rel="noopener noreferrer"
                label={`Download Project: ${project.title}`}
                className="px-4 py-2 bg-white text-black font-black text-[10px] uppercase tracking-wider rounded-full hover:scale-105 transition-transform flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <FiDownload size={12} /> Download
              </TrackedLink>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
