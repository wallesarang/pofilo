import { createClient } from "@supabase/supabase-js";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://5araang.in";

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  const { data: blogs } = await supabase
    .from("blogs")
    .select("title, slug, meta_description, content, image_url, created_at")
    .eq("visible", true)
    .order("created_at", { ascending: false })
    .limit(50);

  const posts = blogs || [];

  const items = posts
    .map((post) => {
      const url = `${BASE}/blog/${post.slug}`;
      const description = post.meta_description || post.content?.substring(0, 200).replace(/\n/g, " ") || "";
      const pubDate = new Date(post.created_at).toUTCString();
      const image = post.image_url
        ? `<enclosure url="${post.image_url}" type="image/webp" />`
        : "";
      return `
    <item>
      <title><![CDATA[${post.title}]]></title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description><![CDATA[${description}]]></description>
      <pubDate>${pubDate}</pubDate>
      ${image}
      <source url="${BASE}/blog/rss.xml">Sarang Blog</source>
    </item>`;
    })
    .join("");

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/rss-style.xsl"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Sarang Blog — Premium Shopify &amp; Next.js Developer</title>
    <link>${BASE}/blog</link>
    <description>Web development insights, cinematic design tips, Shopify tutorials, and creative direction from Sarang — Premium Shopify &amp; Next.js Developer for Modern Brands.</description>
    <language>en</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${BASE}/blog/rss.xml" rel="self" type="application/rss+xml" />
    <image>
      <url>${BASE}/og-image.png</url>
      <title>Sarang Blog</title>
      <link>${BASE}/blog</link>
    </image>
    ${items}
  </channel>
</rss>`;

  return new Response(feed, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
