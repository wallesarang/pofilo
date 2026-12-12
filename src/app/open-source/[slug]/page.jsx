import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import Image from "next/image";
import { FiArrowLeft, FiGithub, FiExternalLink, FiDownload } from "react-icons/fi";
import { slugify } from "@/lib/slugify";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://5araang.in";

export const revalidate = 3600;

async function getProject(slugOrId) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);

  if (isUuid) {
    const { data } = await supabase
      .from("open_source_projects")
      .select("*")
      .eq("id", slugOrId)
      .eq("visible", true)
      .single();

    if (data) return data;
  }

  // Fetch all visible projects and match slug
  const { data: projects } = await supabase
    .from("open_source_projects")
    .select("*")
    .eq("visible", true);

  if (!projects) return null;
  return projects.find((p) => slugify(p.title) === slugOrId) || null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const project = await getProject(slug);

  if (!project) {
    return {
      title: "Project Not Found | Sarang",
      description: "The requested open-source project could not be found.",
    };
  }

  const cleanSlug = slugify(project.title);
  const url = `${BASE}/open-source/${cleanSlug}`;

  return {
    title: `${project.title} | Open Source Project by Sarang`,
    description: project.description || `Open-source project by Sarang: ${project.title}`,
    alternates: { canonical: url },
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
      title: `${project.title} | Open Source Project by Sarang`,
      description: project.description || `Open-source project by Sarang: ${project.title}`,
      url,
      type: "website",
      images: project.image_url ? [{ url: project.image_url, width: 1200, height: 630, alt: project.title }] : [],
    },
  };
}

export default async function OpenSourceProjectPage({ params }) {
  const { slug } = await params;
  const project = await getProject(slug);

  if (!project) notFound();

  return (
    <main className="min-h-screen bg-[#050505] text-white px-6 py-24 md:px-20">
      <div className="max-w-4xl mx-auto">
        <Link href="/open-source" className="inline-flex items-center gap-2 text-white/50 hover:text-[#ff6b1a] transition-colors mb-8 text-sm font-semibold uppercase tracking-[0.25em]">
          <FiArrowLeft size={14} /> Back to Open Source
        </Link>

        {project.image_url ? (
          <div className="relative w-full h-72 md:h-96 overflow-hidden rounded-3xl border border-white/10 mb-8">
            <Image src={project.image_url} alt={project.title} fill className="object-cover" />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 mb-4">
          <span className="text-[10px] uppercase tracking-[0.35em] text-[#ff6b1a] font-bold">{project.category || "Code"}</span>
          <span className="text-white/25 text-xs">Open Source Project</span>
        </div>

        <h1 className="text-3xl md:text-5xl font-black tracking-tight mb-4">{project.title}</h1>
        <p className="text-white/70 text-lg leading-relaxed mb-8">{project.description}</p>

        <div className="flex flex-wrap gap-3 mb-10">
          {project.github_repo ? (
            <a
              href={`https://github.com/${project.github_repo}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white text-black font-semibold"
            >
              <FiGithub size={16} /> View on GitHub
            </a>
          ) : null}
          {project.demo_url ? (
            <a
              href={project.demo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-white/10 text-white/80 hover:bg-white/5"
            >
              <FiExternalLink size={16} /> Live Demo
            </a>
          ) : null}
          {project.download_url ? (
            <a
              href={project.download_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#ff6b1a]/20 text-[#ff6b1a] hover:bg-[#ff6b1a]/10"
            >
              <FiDownload size={16} /> Download
            </a>
          ) : null}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm leading-relaxed text-white/70">
          <p>This project is part of the public open-source portfolio collection by Sarang. It is designed to be reusable, inspectable, and easy to adapt for your own work.</p>
        </div>
      </div>
    </main>
  );
}
