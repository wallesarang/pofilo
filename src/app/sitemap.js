import { createClient } from "@supabase/supabase-js";
import { slugify } from "@/lib/slugify";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://5araang.in";

export const revalidate = 3600;

function toIso(date) {
  return new Date(date).toISOString();
}

export default async function sitemap() {
  const staticPages = [
    { url: BASE,                       lastModified: new Date(), changeFrequency: "daily",   priority: 1.0  },
    { url: `${BASE}/sarang`,           lastModified: new Date(), changeFrequency: "daily",   priority: 0.95 },
    { url: `${BASE}/services`,         lastModified: new Date(), changeFrequency: "daily",   priority: 0.95 },
    { url: `${BASE}/services/qr-code`, lastModified: new Date(), changeFrequency: "daily",   priority: 0.9  },
    { url: `${BASE}/services/pdf-studio`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE}/blog`,             lastModified: new Date(), changeFrequency: "daily",   priority: 0.95 },
    { url: `${BASE}/blog/rss.xml`,     lastModified: new Date(), changeFrequency: "daily",   priority: 0.8  },
    { url: `${BASE}/projects`,         lastModified: new Date(), changeFrequency: "daily",   priority: 0.9  },
    { url: `${BASE}/work`,             lastModified: new Date(), changeFrequency: "daily",   priority: 0.9  },
    { url: `${BASE}/open-source`,      lastModified: new Date(), changeFrequency: "daily",   priority: 0.85 },
    { url: `${BASE}/open-source/docs`, lastModified: new Date(), changeFrequency: "daily",   priority: 0.75 },
    { url: `${BASE}/about`,            lastModified: new Date(), changeFrequency: "weekly",  priority: 0.8  },
    { url: `${BASE}/remote`,           lastModified: new Date(), changeFrequency: "weekly",  priority: 0.8  },
    { url: `${BASE}/contact`,          lastModified: new Date(), changeFrequency: "monthly", priority: 0.75 },
    { url: `${BASE}/llms.txt`,         lastModified: new Date(), changeFrequency: "weekly",  priority: 0.65 },
    { url: `${BASE}/llms-full.txt`,    lastModified: new Date(), changeFrequency: "weekly",  priority: 0.65 },
    { url: `${BASE}/api/llms`,         lastModified: new Date(), changeFrequency: "weekly",  priority: 0.65 },
  ];

  let blogPages = [];
  let projectPages = [];
  let openSourceProjectPages = [];

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // ── Blog posts ────────────────────────────────────────────────────
    const { data: blogs } = await supabase
      .from("blogs")
      .select("slug, created_at, updated_at")
      .eq("visible", true)
      .order("created_at", { ascending: false });

    if (blogs) {
      blogPages = blogs.map((b) => ({
        url: `${BASE}/blog/${b.slug}`,
        lastModified: b.updated_at || b.created_at ? new Date(b.updated_at || b.created_at) : new Date(),
        changeFrequency: "daily",
        priority: 0.9,
      }));
    }

    // ── Project pages ─────────────────────────────────────────────────
    const { data: projects } = await supabase
      .from("works")
      .select("title, updated_at, created_at")
      .eq("visible", true)
      .order("created_at", { ascending: false });

    if (projects) {
      projectPages = projects.map((p) => ({
        url: `${BASE}/project/${slugify(p.title)}`,
        lastModified: p.updated_at || p.created_at ? new Date(p.updated_at || p.created_at) : new Date(),
        changeFrequency: "daily",
        priority: 0.85,
      }));
    }

    // ── Open-source project pages ─────────────────────────────────────
    const { data: openSourceProjects } = await supabase
      .from("open_source_projects")
      .select("title, updated_at, created_at")
      .eq("visible", true)
      .order("created_at", { ascending: false });

    if (openSourceProjects) {
      openSourceProjectPages = openSourceProjects.map((p) => ({
        url: `${BASE}/open-source/${slugify(p.title)}`,
        lastModified: p.updated_at || p.created_at ? new Date(p.updated_at || p.created_at) : new Date(),
        changeFrequency: "daily",
        priority: 0.8,
      }));
    }
  } catch {
    // DB unreachable — serve static pages only
  }

  return [...staticPages, ...blogPages, ...projectPages, ...openSourceProjectPages].map((entry) => ({
    url: entry.url,
    lastModified: entry.lastModified ? toIso(entry.lastModified) : undefined,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));
}
