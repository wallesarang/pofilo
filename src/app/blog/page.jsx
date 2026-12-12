import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Cursor from "@/components/Cursor";

export const revalidate = 300;

export const metadata = {
  title: { absolute: "Sarang Blog | E-commerce, Shopify & Web Design Insights" },
  description:
    "Explore e-commerce guides, custom Shopify theme tutorials, cinematic design tips, and creative web development insights by Sarang — serving clients worldwide.",
  alternates: {
    canonical: "https://5araang.in/blog",
    types: { "application/rss+xml": "https://5araang.in/blog/rss.xml" },
  },
  keywords: ["Shopify developer blog", "e-commerce tutorials", "Shopify guide", "Sarang e-commerce", "Sarang Blog", "Sarang Developer", "Creative Developer", "Shopify Expert"],
  robots: { index: true, follow: true, "max-image-preview": "large" },
  openGraph: {
    title: "Sarang Blog | E-commerce, Shopify & Web Design Insights",
    description: "E-commerce tutorials, custom Shopify theme design, premium animations, and creative web development guides by Sarang.",
    url: "https://5araang.in/blog",
    type: "website",
    locale: "en_US",
    siteName: "Sarang — Creative Developer",
    images: [{ url: "https://5araang.in/og-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@sarangdev",
    title: "Sarang Blog | E-commerce & Shopify Insights",
    description: "E-commerce tutorials, Shopify design guides, and web development insights by Sarang.",
    images: ["https://5araang.in/og-image.png"],
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Blog", "item": "https://5araang.in/blog" },
  ],
};

export default async function BlogArchive() {
  let blogs = [];


  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY   // service role bypasses RLS
      );
      const { data, error } = await supabase
        .from("blogs")
        .select("*")
        .eq("visible", true)
        .order("created_at", { ascending: false });

      if (error) console.error("[blog page]", error.message);
      if (data) blogs = data;
    } catch (e) {
      console.error("[blog page] fetch failed:", e.message);
    }
  }


  return (
    <main className="min-h-screen bg-[#080808] text-white selection:bg-[#ff6b1a] selection:text-white pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <Cursor />
      <Navbar />

      <div className="pt-32 px-6 md:px-12 max-w-6xl mx-auto">
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-12">
          Insights <br />
          <span className="text-white/40">&amp; Stories</span>
        </h1>

        {blogs.length === 0 ? (
          <div className="text-center py-32 text-white/30">
            <p className="text-2xl font-bold mb-3">No posts yet</p>
            <p className="text-sm">Check back soon for articles and insights.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {blogs.map((post) => {
              // eslint-disable-next-line react-doctor/rendering-hydration-mismatch-time
              const formattedDate = new Date(post.created_at).toLocaleDateString();
              return (
                <Link key={post.id} href={`/blog/${post.slug}`} className="group block">
                  <div className="relative aspect-[16/9] bg-white/5 rounded-2xl overflow-hidden mb-6">
                    {post.image_url ? (
                      <Image
                        src={post.image_url}
                        alt={post.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                        unoptimized
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-white/10 text-sm">
                        No Cover
                      </div>
                    )}
                  </div>
                  <h2 className="text-2xl font-bold mb-3 group-hover:text-[#ff6b1a] transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-white/60 line-clamp-3">
                    {post.content.substring(0, 150)}...
                  </p>
                  <div className="flex items-center gap-4 mt-4 text-sm text-white/40">
                    <span suppressHydrationWarning>{formattedDate}</span>
                    <span>•</span>
                    <span>{post.views || 0} views</span>
                    <span>•</span>
                    <span>{post.likes || 0} likes</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-20">
        <Footer />
      </div>
    </main>
  );
}
