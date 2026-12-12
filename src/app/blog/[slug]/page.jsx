import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Cursor from "@/components/Cursor";
import BlogInteractions from "@/components/BlogInteractions";
import BlogViewTracker from "@/components/BlogViewTracker";
import BlogSidebar from "@/components/BlogSidebar";
import ReadingProgress from "@/components/ReadingProgress";
import ShareButton from "@/components/ShareButton";
import { supabase } from "@/lib/supabase";
import { slugify } from "@/lib/slugify";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://5araang.in";

export function getSEODescription(content, metaDescription) {
  if (metaDescription && metaDescription.trim()) {
    let desc = metaDescription.trim().replace(/\n/g, " ");
    if (!desc.toLowerCase().includes("sarang")) {
      desc = `${desc} | Insights by Sarang.`;
    }
    return desc.substring(0, 155) + (desc.length > 155 ? "..." : "");
  }

  if (!content) return "";

  const cleanContent = content
    .replace(/(##+|###+)\s+/g, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const keyword = "sarang";
  const lowerContent = cleanContent.toLowerCase();
  const kwIndex = lowerContent.indexOf(keyword);

  if (kwIndex !== -1 && kwIndex > 120) {
    let start = Math.max(0, kwIndex - 50);
    const spaceBefore = cleanContent.indexOf(" ", start);
    if (spaceBefore !== -1 && spaceBefore < kwIndex) {
      start = spaceBefore + 1;
    }
    let snippet = cleanContent.substring(start, start + 150).trim();
    if (start > 0) {
      snippet = "..." + snippet;
    }
    if (start + 150 < cleanContent.length) {
      snippet = snippet + "...";
    }
    return snippet;
  }

  let fallback = cleanContent.substring(0, 155).trim();
  if (cleanContent.length > 155) {
    fallback += "...";
  }

  if (!fallback.toLowerCase().includes("sarang")) {
    const limit = 130;
    fallback = cleanContent.substring(0, limit).trim();
    if (cleanContent.length > limit) {
      fallback += "...";
    }
    fallback = `${fallback} | Insights by Sarang.`;
  }

  return fallback;
}

export async function generateMetadata({ params }) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return { title: "Blog" };
  const { slug } = await params;

  try {
    const { data: post } = await supabase.from("blogs").select("*").eq("slug", slug).single();
    if (!post) return { title: "Post Not Found" };

    const title       = post.meta_title || `Sarang Blog | ${post.title}`;
    const description = getSEODescription(post.content, post.meta_description);
    const url         = `${BASE}/blog/${post.slug}`;

    return {
      title: { absolute: title },
      description,
      keywords: ["Sarang", "Sarang Blog", "Sarang Developer", post.title, "Creative Developer", "Shopify Expert", "QRWALLA", "Free QR Code Generator"],
      alternates: { canonical: url, types: { "application/rss+xml": `${BASE}/blog/rss.xml` } },
      robots: { index: true, follow: true, "max-image-preview": "large" },
      openGraph: {
        title, description, url, type: "article", locale: "en_US",
        siteName: "Sarang — Creative Developer",
        publishedTime: post.created_at, authors: ["Sarang"],
        images: post.image_url ? [{ url: post.image_url, width: 1200, height: 1500, alt: post.title }] : [],
      },
      twitter: {
        card: "summary_large_image", site: "@sarangdev", title, description,
        images: post.image_url ? [post.image_url] : [],
      },
    };
  } catch (error) {
    console.error("[generateMetadata error]", error);
    return { title: "Blog" };
  }
}

function renderInline(text) {
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="text-white font-bold">{part.slice(2, -2)}</strong>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#ff6b1a] hover:underline font-semibold"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return part;
  });
}

function renderContent(raw) {
  const blocks = raw.split(/\n\n+/);

  return blocks.map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith("## ")) {
      const text = trimmed.slice(3);
      if (text.toLowerCase().includes("final thought")) {
        return <h2 key={idx} className="text-2xl md:text-3xl font-bold text-[#ff6b1a] mt-12 mb-6 leading-tight">{text}</h2>;
      }
      return <h2 key={idx} className="text-2xl md:text-3xl font-bold text-white mt-12 mb-6 leading-tight">{text}</h2>;
    }

    if (trimmed.startsWith("### ")) {
      return <h3 key={idx} className="text-xl md:text-2xl font-bold text-white/90 mt-10 mb-4">{trimmed.slice(4)}</h3>;
    }

    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every((l) => l.startsWith("- "))) {
      return (
        <ul key={idx} className="mb-6 pl-6 space-y-2.5 list-disc text-white/80 leading-[1.85] text-lg">
          {lines.map((line, lIdx) => (
            <li key={lIdx}>{renderInline(line.slice(2))}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={idx} className="mb-6 text-white/80 leading-[1.85] text-lg tracking-wide">{renderInline(trimmed)}</p>
    );
  });
}

export default async function BlogPost({ params }) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const { slug } = await params;

  let post = null;
  let error = null;

  try {
    const { data, error: err } = await supabase
      .from("blogs").select("*").eq("slug", slug).eq("visible", true).single();
    post = data;
    error = err;
  } catch (err) {
    console.error("[BlogPost supabase error]", err);
  }

  if (error) console.error("[blog slug]", slug, error.message);
  if (!post) notFound();

  const seoDescription = getSEODescription(post.content, post.meta_description);
  const seoTitle = post.meta_title || `Sarang Blog | ${post.title}`;

  let linkedProject = null;
  if (post.project_id) {
    const { data: proj } = await supabase
      .from("works").select("id, title, category, image_url, link").eq("id", post.project_id).single();
    linkedProject = proj || null;
  }

  const { data: initialComments } = await supabase
    .from("comments").select("*").eq("blog_id", post.id).order("created_at", { ascending: true });

  return (
    <main className="min-h-screen bg-[#080808] text-white selection:bg-[#ff6b1a] selection:text-white">
      <ReadingProgress />
      <Cursor />
      <BlogViewTracker blogId={post.id} />
      <Navbar />

      {/* ── Outer container ───────────────────────────────────── */}
      <div className="w-full max-w-[1400px] mx-auto px-5 md:px-10 pt-32 pb-24">

        {/* ── Two-column row: article  |  sticky sidebar ─────── */}
        <div className="flex flex-col lg:flex-row gap-14 items-start relative">

          {/* ── LEFT: title + cover + body ──────────────────── */}
          <div className="min-w-0 flex-1 w-full flex justify-center">
            
            <div className="w-full max-w-3xl">
              {/* Title block — left-aligned */}
              <header className="mb-10 text-left">
                <h1 className="text-3xl md:text-5xl lg:text-6xl font-black tracking-tight leading-[1.15] mb-6">
                  {post.title}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-white/40 text-sm">
                  <span className="text-white/60 font-medium">Sarang</span>
                  <span>·</span>
                  <time dateTime={post.created_at} suppressHydrationWarning>
                    {new Date(post.created_at).toLocaleDateString("en-US", {
                      month: "long", day: "numeric", year: "numeric",
                    })}
                  </time>
                  <span>·</span>
                  <span>{post.views || 0} views</span>
                </div>
              </header>

              {/* Cover image — wide format */}
              {post.image_url && (
                <div className="relative w-full rounded-2xl overflow-hidden mb-12 bg-white/5 aspect-video">
                  <Image
                    src={post.image_url}
                    alt={post.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover"
                    unoptimized
                  />
                </div>
              )}

              {/* Article body */}
              <div className="mb-12">
                {renderContent(post.content)}
              </div>

              {linkedProject && (
                <div className="my-10 p-8 bg-white/[0.02] border border-white/5 rounded-3xl">
                  <h3 className="text-xl font-bold mb-4 text-[#ff6b1a]">Featured Project</h3>
                  <div className="flex flex-col md:flex-row gap-6 items-center">
                    {linkedProject.image_url && (
                      <div className="w-full md:w-1/3 aspect-[4/3] relative rounded-xl overflow-hidden bg-white/5">
                        <Image src={linkedProject.image_url} alt={linkedProject.title} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" unoptimized />
                      </div>
                    )}
                    <div className="w-full md:w-2/3">
                      <h4 className="text-2xl font-bold mb-2">{linkedProject.title}</h4>
                      <p className="text-white/60 mb-4">{linkedProject.category}</p>
                      <Link href={`/project/${slugify(linkedProject.title)}`} className="px-6 py-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors text-sm font-medium">
                        View Project
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* Mobile-only interactions (sidebar hidden on mobile) */}
              <div className="lg:hidden border-t border-white/10 pt-10 mt-10">
                <div className="flex items-center justify-between mb-8">
                  <span className="text-white/30 text-sm">{post.views || 0} views</span>
                  <ShareButton title={post.title} slug={post.slug} />
                </div>
                <BlogInteractions
                  blogId={post.id}
                  initialLikes={post.likes}
                  initialComments={initialComments || []}
                  isFallback={false}
                />
              </div>
            </div>
          </div>

          {/* ── RIGHT: sticky sidebar (desktop only) ─────────── */}
          <div className="hidden lg:block sticky top-32" style={{ width: '320px', flexShrink: 0, height: 'max-content' }}>
            <BlogSidebar
              blogId={post.id}
              initialLikes={post.likes}
              initialComments={initialComments || []}
              title={post.title}
              slug={post.slug}
              views={post.views}
            />
          </div>

        </div>
      </div>

      <Footer />

      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              "@context": "https://schema.org",
              "@type": "BlogPosting",
              "@id": `https://5araang.in/blog/${post.slug}`,
              mainEntityOfPage: { "@type": "WebPage", "@id": `https://5araang.in/blog/${post.slug}` },
              headline: seoTitle,
              description: seoDescription,
              image: post.image_url ? [{ "@type": "ImageObject", url: post.image_url, width: 1200, height: 1500 }] : [],
              datePublished: post.created_at,
              dateModified: post.created_at,
              inLanguage: "en-IN",
              author: {
                "@type": "Person", name: "Sarang", url: "https://5araang.in",
                sameAs: ["https://github.com/5araang", "https://instagram.com/5araang", "https://www.linkedin.com/in/5araang/"],
                address: { "@type": "PostalAddress", addressCountry: "IN" },
              },
              publisher: {
                "@type": "Organization", name: "Sarang Creative Studio", url: "https://5araang.in",
                logo: { "@type": "ImageObject", url: "https://5araang.in/og-image.png" },
              },
              keywords: [post.title, "Sarang", "QRWALLA", "Free QR Code Generator", "create 100% free qr code"].join(", "),
            },
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: "https://5araang.in" },
                { "@type": "ListItem", position: 2, name: "Blog", item: "https://5araang.in/blog" },
                { "@type": "ListItem", position: 3, name: post.title, item: `https://5araang.in/blog/${post.slug}` },
              ],
            },
          ]),
        }}
      />
    </main>
  );
}
