import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';

export interface BlogArticle {
  slug: string;
  title: string;
  summary: string;
  category: string;
  readTime: string;
  publishedAt: string;
  sections: Array<{ heading: string; body: string }>;
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: 'sell-surplus-materials-locally',
    title: 'How to Sell Surplus Building & Farm Materials Locally',
    summary: 'Turn leftover timber, bricks, tiles, coconut shells, or metal scrap into cash by listing them for nearby buyers.',
    category: 'Selling Guide',
    readTime: '3 min read',
    publishedAt: '2026-11-15',
    sections: [
      {
        heading: '1. Measure clearly before posting',
        body: 'Buyers act faster when they know the exact quantity and unit — kilograms, bundles, bags, or pieces. Clear numbers reduce back-and-forth questions.',
      },
      {
        heading: '2. Take 2 to 4 daylight photos',
        body: 'Simple, well-lit photos of the actual stock build immediate trust. Show any wear or storage condition honestly.',
      },
      {
        heading: '3. Set a fair price or mark as Negotiable',
        body: 'Use Negotiable pricing so local buyers can send structured offers directly in chat. Once you accept an offer, THAROO locks the terms into an order.',
      },
    ],
  },
  {
    slug: 'give-household-items-second-life',
    title: 'Give Household Items a Second Life Instead of Scrapping Them',
    summary: 'Why listing working furniture, appliances, and packaging materials for free or low cost helps your community and cuts waste.',
    category: 'Reuse',
    readTime: '2 min read',
    publishedAt: '2026-11-18',
    sections: [
      {
        heading: 'Reuse beats landfill',
        body: 'Tables, chairs, storage drums, and clean cartons are often discarded simply because owners lack a quick local channel to pass them on.',
      },
      {
        heading: 'Post Free Items in under a minute',
        body: 'Select Free Giveaway when posting on THAROO. Nearby families, workshops, and students can request pickup without any payment step.',
      },
    ],
  },
  {
    slug: 'direct-offer-bargaining-guide',
    title: 'How Structured Offer Bargaining Works on THAROO',
    summary: 'Negotiate prices cleanly with Offer, Counteroffer, and Accept cards inside chat.',
    category: 'How It Works',
    readTime: '2 min read',
    publishedAt: '2026-11-20',
    sections: [
      {
        heading: 'Send a clear offer',
        body: 'On any paid listing, tap Make an Offer to propose your price and quantity. The seller receives an interactive offer card in chat.',
      },
      {
        heading: 'Counter or accept in one tap',
        body: 'Sellers can accept, decline, or counteroffer. When both sides agree, the accepted price automatically creates an order with manual UPI verification.',
      },
    ],
  },
  {
    slug: 'find-bulk-materials-with-wanted',
    title: 'Find Bulk Reusable Materials with Wanted Requests',
    summary: 'Need 200 kg of dry coconut shells or reclaimed wooden pallets? Post a Wanted request and let local suppliers come to you.',
    category: 'Buying Guide',
    readTime: '2 min read',
    publishedAt: '2026-11-22',
    sections: [
      {
        heading: 'Reverse marketplace for buyers',
        body: 'Instead of searching dozens of pages, publish the material, quantity, target budget, and PIN code you need on the Wanted page.',
      },
      {
        heading: 'Compare supplier offers',
        body: 'Local sellers with matching stock can send offers directly, opening a dedicated conversation where you can finalize pickup or delivery.',
      },
    ],
  },
];

export function BlogIndexPage() {
  useSeo({
    title: 'Blog & Guides — THAROO Marketplace',
    description: 'Practical guides on buying, selling, reusing, and negotiating everyday goods and surplus materials on THAROO.',
    canonicalPath: '/blog',
  });

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C2420]">Guides &amp; Stories</h1>
        <p className="text-sm text-[#5A6660] mt-1">Simple tips for buying, selling, and reusing materials locally.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {BLOG_ARTICLES.map((post) => (
          <Link
            key={post.slug}
            to={`/blog/${post.slug}`}
            className="bg-white rounded-2xl border border-[#E3E8E5] p-6 hover:border-[#1B4332]/40 transition flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-3 text-xs text-[#5A6660] mb-2">
                <span className="font-semibold text-[#1B4332]">{post.category}</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {post.readTime}
                </span>
              </div>
              <h2 className="font-bold text-lg text-[#1C2420] leading-snug mb-2">{post.title}</h2>
              <p className="text-sm text-[#5A6660] leading-relaxed">{post.summary}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332]">
              Read article <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function BlogPostPage() {
  const { slug } = useParams();
  const post = BLOG_ARTICLES.find((a) => a.slug === slug);

  useSeo({
    title: post ? `${post.title} — THAROO Blog` : 'Article Not Found — THAROO',
    description: post?.summary || 'THAROO Marketplace guide.',
    canonicalPath: post ? `/blog/${post.slug}` : '/blog',
    jsonLd: post
      ? {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.summary,
          datePublished: post.publishedAt,
          publisher: { '@type': 'Organization', name: 'THAROO', url: 'https://tharoo.shop' },
        }
      : undefined,
  });

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-xl font-bold mb-2">Article not found</h1>
        <Link to="/blog" className="text-sm font-semibold text-[#1B4332] hover:underline">
          Back to Blog
        </Link>
      </div>
    );
  }

  return (
    <article className="max-w-3xl mx-auto px-4 py-10">
      <Link to="/blog" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6660] hover:text-[#1B4332] mb-6">
        <ArrowLeft className="w-3.5 h-3.5" /> All guides
      </Link>

      <div className="flex items-center gap-3 text-xs text-[#5A6660] mb-3">
        <span className="font-semibold text-[#1B4332]">{post.category}</span>
        <span>•</span>
        <span>{post.readTime}</span>
        <span>•</span>
        <time dateTime={post.publishedAt}>{post.publishedAt}</time>
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold text-[#1C2420] leading-tight mb-4">{post.title}</h1>
      <p className="text-base text-[#5A6660] leading-relaxed mb-8">{post.summary}</p>

      <div className="bg-white rounded-2xl border border-[#E3E8E5] p-6 sm:p-8 space-y-6">
        {post.sections.map((s) => (
          <section key={s.heading} className="space-y-1.5">
            <h2 className="text-base font-bold text-[#1C2420]">{s.heading}</h2>
            <p className="text-sm text-[#3C4942] leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/explore" className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">
          Explore Nearby Items
        </Link>
        <Link to="/sell" className="px-5 py-2.5 rounded-xl border border-[#DCE3DF] bg-white text-sm font-semibold text-[#1C2420]">
          Post an Item
        </Link>
      </div>
    </article>
  );
}
