import { createClient } from "@supabase/supabase-js";

const BASE = "https://sarang-space.site";

export default async function sitemap() {
  const staticPages = [
    { url: BASE,                       lastModified: new Date(), changeFrequency: "weekly",  priority: 1.0  },
    { url: `${BASE}/blog`,             lastModified: new Date(), changeFrequency: "daily",   priority: 0.95 },
    { url: `${BASE}/projects`,         lastModified: new Date(), changeFrequency: "weekly",  priority: 0.9  },
    { url: `${BASE}/work`,             lastModified: new Date(), changeFrequency: "weekly",  priority: 0.9  },
    { url: `${BASE}/about`,            lastModified: new Date(), changeFrequency: "monthly", priority: 0.8  },
    { url: `${BASE}/contact`,          lastModified: new Date(), changeFrequency: "yearly",  priority: 0.75 },
    { url: `${BASE}/sarang`,           lastModified: new Date(), changeFrequency: "monthly", priority: 0.95 },
    { url: `${BASE}/open-source`,      lastModified: new Date(), changeFrequency: "monthly", priority: 0.8  },
    { url: `${BASE}/open-source/docs`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7  },
  ];

  let blogPages = [];
  let projectPages = [];

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // ── Blog posts ────────────────────────────────────────────────────
    const { data: blogs } = await supabase
      .from("blogs")
      .select("slug, created_at")
      .eq("visible", true)
      .order("created_at", { ascending: false });

    if (blogs) {
      blogPages = blogs.map((b) => ({
        url: `${BASE}/blog/${b.slug}`,
        lastModified: b.created_at ? new Date(b.created_at) : new Date(),
        changeFrequency: "weekly",
        priority: 0.85,
      }));
    }

    // ── Project pages ─────────────────────────────────────────────────
    const { data: projects } = await supabase
      .from("works")
      .select("id, updated_at")
      .eq("visible", true)
      .order("created_at", { ascending: false });

    if (projects) {
      projectPages = projects.map((p) => ({
        url: `${BASE}/project/${p.id}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : new Date(),
        changeFrequency: "monthly",
        priority: 0.7,
      }));
    }
  } catch {
    // DB unreachable — serve static pages only
  }

  return [...staticPages, ...blogPages, ...projectPages];
}
