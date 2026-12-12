import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  ArrowRight,
  ArrowLeft,
  Search,
  Tag,
  Share2,
  Check,
  Copy,
  BookOpen,
  Sparkles,
  ChevronRight,
  Code2,
  Terminal,
  ShieldCheck,
  Zap
} from 'lucide-react';

export const BLOG_POSTS = [
  {
    slug: 'how-to-send-whatsapp-message-nodejs-sdk',
    title: 'How to Send WhatsApp Messages in Node.js Using the Official Whape SDK',
    category: 'Node.js',
    tags: ['Node.js', 'TypeScript', 'npm', 'whape-sdk'],
    readTime: '4 min read',
    date: 'Nov 20, 2026',
    author: {
      name: 'Sarang',
      role: 'Creator of Whape & 5araang.in',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=120&auto=format&fit=crop'
    },
    excerpt: 'Step-by-step developer guide for dispatching WhatsApp messages, one-time passwords, and media using the official npm package whape-sdk.',
    content: `
# How to Send WhatsApp Messages in Node.js Using the Official Whape SDK

Sending automated alerts, password resets, and OTPs through WhatsApp shouldn't require complex Meta Cloud verification or rigid 24-hour template reviews. With the official **\`whape-sdk\`** published on npm, you can send your first WhatsApp message in fewer than 10 lines of code.

---

## 1. Installation

Install \`whape-sdk\` directly from npm:

\`\`\`bash
npm install whape-sdk
# or using pnpm / yarn
pnpm add whape-sdk
yarn add whape-sdk
\`\`\`

---

## 2. Generate Your Free API Key

1. Go to the [Whape Dashboard](https://whape.5araang.in).
2. Scan the QR code with WhatsApp on your phone (**Linked Devices > Link a Device**).
3. Copy your live API key (e.g., \`whp_live_abc123\`).

---

## 3. Basic Example: Dispatching a Message

\`\`\`typescript
import { WhapeClient } from 'whape-sdk';

const client = new WhapeClient({
  apiKey: process.env.WHAPE_API_KEY || 'whp_live_your_key_here'
});

async function main() {
  const result = await client.sendMessage({
    to: '919876543210',
    message: 'Hello from Node.js! Your order #4820 has shipped.'
  });

  console.log('Message delivered with ID:', result.messageId);
}

main().catch(console.error);
\`\`\`

---

## 4. Sending High-Priority OTPs

The SDK has a dedicated \`sendOtp\` helper with built-in formatting and automatic retry:

\`\`\`typescript
const otp = await client.sendOtp({
  to: '919876543210',
  code: '582910',
  appName: 'Sarang Cloud',
  expiryMinutes: 10
});

console.log('OTP dispatched:', otp.success);
\`\`\`

---

## 5. Error Handling & Rate Limits

Whape includes automatic retry logic with exponential backoff. You can check your remaining daily quota at any time:

\`\`\`typescript
const status = await client.getStatus();
console.log('Remaining quota today:', status.remaining);
\`\`\`
`
  },
  {
    slug: 'send-whatsapp-otp-python-guide',
    title: 'Send WhatsApp OTPs and PDF Invoices with Python (whape PyPI)',
    category: 'Python',
    tags: ['Python', 'PyPI', 'Django', 'FastAPI'],
    readTime: '5 min read',
    date: 'Nov 19, 2026',
    author: {
      name: 'Sarang',
      role: 'Creator of Whape & 5araang.in',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=120&auto=format&fit=crop'
    },
    excerpt: 'Integrate Python applications (Flask, FastAPI, Django) with WhatsApp for OTP verification and automated media dispatch with the whape package.',
    content: `
# Send WhatsApp OTPs and PDF Invoices with Python (whape PyPI)

Whether you are running Django, Flask, or FastAPI, connecting your Python backend to WhatsApp is straightforward with the official **\`whape\`** package.

---

## 1. Quick Install

\`\`\`bash
pip install whape
\`\`\`

Verified on PyPI: [pypi.org/project/whape](https://pypi.org/project/whape/)

---

## 2. Sending Verification OTPs

\`\`\`python
from whape import WhapeClient

client = WhapeClient(api_key='whp_live_your_key_here')

# Dispatch an OTP code
response = client.send_otp(
    to='919876543210',
    code='482910',
    app_name='MyStore App'
)

print(f"OTP Sent successfully: {response.success}")
\`\`\`

---

## 3. Sending PDF Documents & Invoices

Unlike typical SMS gateways that only support raw strings, Whape lets you send PDF invoices, images, and audio notes directly:

\`\`\`python
res = client.send_media(
    to='919876543210',
    media_url='https://example.com/receipt-402.pdf',
    caption='Thank you for your purchase! Attached is invoice #402.',
    filename='Invoice_402.pdf'
)
print("Receipt dispatched via WhatsApp!")
\`\`\`
`
  },
  {
    slug: 'whatsapp-api-without-meta-cloud-verification',
    title: 'How to Get a Free WhatsApp API Without Meta Cloud Business Verification',
    category: 'Guides',
    tags: ['Meta Cloud', 'API Gateway', 'Developer Free Tier'],
    readTime: '6 min read',
    date: 'Nov 18, 2026',
    author: {
      name: 'Sarang',
      role: 'Creator of Whape & 5araang.in',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=120&auto=format&fit=crop'
    },
    excerpt: 'Stuck on Facebook Business verification or high per-conversation pricing? Learn how Whape offers instant QR pairing and free developer access.',
    content: `
# How to Get a Free WhatsApp API Without Meta Cloud Business Verification

If you have ever tried setting up the official Meta WhatsApp Cloud API, you know the roadblocks:
- Mandatory business document verification (DUNS number, business registration).
- Tedious webhook configuration and token refreshes.
- 24-hour waiting periods for template message approval.
- High per-conversation pricing for small startups.

---

## The Whape Alternative

**[Whape](https://whape.5araang.in)** was engineered specifically for developers, hackers, and modern teams who need reliable messaging right now:

1. **Instant QR Device Pairing**: No corporate verification paperwork. Open WhatsApp on your phone, scan the QR code on our dashboard, and your gateway session is alive in 5 seconds.
2. **True Free Developer Tier**: 50 to 80 free messages every single day with no credit card required.
3. **No Strict Template Approvals**: Send dynamic text, markdown, OTP codes, and attachments directly.
4. **Official Published SDKs**: Ready-to-go client libraries in npm, PyPI, and Go.
`
  },
  {
    slug: 'whatsapp-anti-ban-guide-rate-limits',
    title: 'WhatsApp API Anti-Ban Guide: Best Practices, Human Typing Jitter & Limits',
    category: 'Security',
    tags: ['Anti-Ban', 'Security', 'Rate Limiting', 'Best Practices'],
    readTime: '7 min read',
    date: 'Nov 17, 2026',
    author: {
      name: 'Sarang',
      role: 'Creator of Whape & 5araang.in',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=120&auto=format&fit=crop'
    },
    excerpt: 'Discover how Whape protects your phone number with protocol-level human typing simulation, jitter throttling, and opt-in standards.',
    content: `
# WhatsApp API Anti-Ban Guide: Best Practices, Human Typing Jitter & Limits

The single biggest fear developers face when automating WhatsApp is having their phone number restricted. WhatsApp uses sophisticated heuristics to flag spam bots.

Here is how Whape engineers anti-ban security into the platform:

---

## 1. Human Typing Simulation
Before dispatching any message, Whape emits the \`composing...\` status for a duration proportional to message length, replicating genuine human conversation behavior.

## 2. Dynamic Interval Jitter
Sending messages at exact 1.000-second intervals is an immediate bot tell. Whape introduces random millisecond variance (jitter) to make message bursts indistinguishable from natural user activity.

## 3. Best Practices for Developers
- **Opt-in Only**: Never send unsolicited cold marketing blasts. Only message users who explicitly entered their number for OTPs or notifications.
- **Provide Unsubscribe**: For periodic digests, give users an easy way to reply \`STOP\`.
- **Warm Up New Numbers**: Start with 20-30 messages per day on new phone numbers before ramping to hundreds.
`
  },
  {
    slug: 'build-whatsapp-otp-verification-golang',
    title: 'Building High-Performance WhatsApp Microservices in Go (Golang)',
    category: 'Go',
    tags: ['Golang', 'Go', 'Microservices', 'Concurrency'],
    readTime: '5 min read',
    date: 'Nov 16, 2026',
    author: {
      name: 'Sarang',
      role: 'Creator of Whape & 5araang.in',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=120&auto=format&fit=crop'
    },
    excerpt: 'Learn how to write blazing-fast, concurrent WhatsApp notification workers using Go and the official whape-go package.',
    content: `
# Building High-Performance WhatsApp Microservices in Go (Golang)

When dispatching thousands of real-time alerts or authentication codes, Go's goroutine concurrency model makes it the top choice for microservices.

---

## 1. Install whape-go

\`\`\`bash
go get github.com/psarang098-ship-it/whape-go@v1.0.0
\`\`\`

Package details: [pkg.go.dev/github.com/psarang098-ship-it/whape-go](https://pkg.go.dev/github.com/psarang098-ship-it/whape-go)

---

## 2. Dispatching Concurrent Alerts

\`\`\`go
package main

import (
	"context"
	"fmt"
	"log"
	"os"

	"github.com/psarang098-ship-it/whape-go"
)

func main() {
	apiKey := os.Getenv("WHAPE_API_KEY")
	client := whape.NewClient(apiKey)

	ctx := context.Background()

	res, err := client.SendOTP(ctx, &whape.SendOTPRequest{
		To:            "919876543210",
		Code:          "928104",
		AppName:       "Production Auth",
		ExpiryMinutes: 5,
	})
	if err != nil {
		log.Fatalf("Dispatch error: %v", err)
	}

	fmt.Printf("Delivered with MessageID: %s\\n", res.MessageID)
}
\`\`\`
`
  }
];

export default function BlogSection({ initialSlug, onNavigateTab }) {
  const [selectedPost, setSelectedPost] = useState(() => {
    if (initialSlug) {
      return BLOG_POSTS.find((p) => p.slug === initialSlug) || null;
    }
    const path = window.location.pathname.toLowerCase();
    if (path.startsWith('/blog/')) {
      const slug = path.replace('/blog/', '').trim();
      return BLOG_POSTS.find((p) => p.slug === slug) || null;
    }
    return null;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [copiedSlug, setCopiedSlug] = useState(null);

  // Sync post when browser back/forward happens
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      if (path === '/blog') {
        setSelectedPost(null);
      } else if (path.startsWith('/blog/')) {
        const slug = path.replace('/blog/', '').trim();
        const found = BLOG_POSTS.find((p) => p.slug === slug);
        if (found) setSelectedPost(found);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openPost = (post) => {
    setSelectedPost(post);
    window.history.pushState({ tab: 'blog', slug: post.slug }, '', `/blog/${post.slug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closePost = () => {
    setSelectedPost(null);
    window.history.pushState({ tab: 'blog' }, '', '/blog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copyPostLink = (slug) => {
    const url = `https://whape.5araang.in/blog/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const categories = ['All', 'Node.js', 'Python', 'Go', 'Security', 'Guides'];

  const filteredPosts = BLOG_POSTS.filter((post) => {
    const matchesCategory = selectedCategory === 'All' || post.category === selectedCategory;
    const matchesQuery =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesQuery;
  });

  // ─────────────────────────────────────────────────────────────
  // SINGLE POST DETAIL VIEW
  // ─────────────────────────────────────────────────────────────
  if (selectedPost) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] text-[#1A1916] pb-24">
        {/* Top Breadcrumb Header */}
        <div className="border-b border-[#E5E5E5] bg-white">
          <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
            <button
              onClick={closePost}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#6B6860] hover:text-[#1A1916] transition-colors cursor-pointer group"
            >
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
              <span>Back to all developer guides</span>
            </button>

            <button
              onClick={() => copyPostLink(selectedPost.slug)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-xs font-medium text-[#6B6860] hover:text-[#1A1916] hover:bg-[#F5F5F5] transition-all cursor-pointer"
            >
              {copiedSlug === selectedPost.slug ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-medium">Link copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share post</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Article Body */}
        <article className="max-w-3xl mx-auto px-6 pt-10 sm:pt-14">
          {/* Metadata badges */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#8E8B82] mb-4">
            <span className="px-2.5 py-0.5 rounded-full bg-[#1A1916] text-white font-medium text-[11px]">
              {selectedPost.category}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {selectedPost.date}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {selectedPost.readTime}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[#1A1916] leading-[1.15] mb-6">
            {selectedPost.title}
          </h1>

          <p className="text-lg text-[#6B6860] leading-relaxed mb-8 pb-8 border-b border-[#E5E5E5]">
            {selectedPost.excerpt}
          </p>

          {/* Author Block */}
          <div className="flex items-center gap-3 mb-10 p-4 rounded-xl bg-white border border-[#E5E5E5]">
            <img
              src={selectedPost.author.avatar}
              alt={selectedPost.author.name}
              className="w-11 h-11 rounded-full object-cover"
            />
            <div>
              <div className="text-sm font-bold text-[#1A1916]">{selectedPost.author.name}</div>
              <div className="text-xs text-[#8E8B82]">{selectedPost.author.role}</div>
            </div>
          </div>

          {/* Formatted Content */}
          <div className="prose prose-stone max-w-none text-[#2C2B27] space-y-6 text-[15px] sm:text-base leading-relaxed">
            {selectedPost.content.split('---').map((section, idx) => (
              <div key={idx} className="space-y-4">
                {section.trim().split('\n\n').map((block, bIdx) => {
                  const trimmed = block.trim();
                  if (!trimmed) return null;

                  if (trimmed.startsWith('# ')) {
                    return null; // Skip main title already rendered above
                  }
                  if (trimmed.startsWith('## ')) {
                    return (
                      <h2 key={bIdx} className="text-2xl font-bold tracking-tight text-[#1A1916] mt-8 mb-3">
                        {trimmed.replace('## ', '')}
                      </h2>
                    );
                  }
                  if (trimmed.startsWith('### ')) {
                    return (
                      <h3 key={bIdx} className="text-lg font-bold text-[#1A1916] mt-6 mb-2">
                        {trimmed.replace('### ', '')}
                      </h3>
                    );
                  }
                  if (trimmed.startsWith('```')) {
                    const lines = trimmed.split('\n');
                    const code = lines.slice(1, -1).join('\n');
                    return (
                      <div key={bIdx} className="my-4 rounded-xl overflow-hidden border border-[#1A1916]/10 bg-[#1A1916] text-[#E5E5E5] text-xs font-mono shadow-sm">
                        <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between bg-black/40 text-[11px] text-white/50">
                          <span>Code snippet</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(code);
                            }}
                            className="hover:text-white transition-colors"
                          >
                            Copy
                          </button>
                        </div>
                        <pre className="p-4 overflow-x-auto leading-relaxed">
                          <code>{code}</code>
                        </pre>
                      </div>
                    );
                  }
                  if (trimmed.startsWith('- ')) {
                    const items = trimmed.split('\n').filter((l) => l.startsWith('- '));
                    return (
                      <ul key={bIdx} className="list-disc pl-5 space-y-2 text-[#4A4843]">
                        {items.map((it, i) => (
                          <li key={i}>{it.replace('- ', '')}</li>
                        ))}
                      </ul>
                    );
                  }
                  return (
                    <p key={bIdx} className="text-[#4A4843] leading-relaxed">
                      {trimmed}
                    </p>
                  );
                })}
              </div>
            ))}
          </div>

          {/* CTA Box */}
          <div className="mt-14 p-8 rounded-2xl bg-gradient-to-br from-[#1A1916] to-[#2C2B27] text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-md">
            <div>
              <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-2">
                <Sparkles className="w-4 h-4" />
                <span>Start Building For Free</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                Send your first WhatsApp OTP in 60 seconds
              </h3>
              <p className="text-xs text-white/70 mt-1 max-w-md">
                Get free daily quota, instant device QR pairing, and access to all SDKs. No credit card required.
              </p>
            </div>
            <button
              onClick={() => {
                if (onNavigateTab) onNavigateTab('signup');
              }}
              className="px-6 py-3 rounded-xl bg-white text-[#1A1916] font-bold text-sm hover:bg-[#F5F5F5] transition-all shrink-0 cursor-pointer shadow-sm"
            >
              Get Free API Key
            </button>
          </div>
        </article>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // BLOG LIST DIRECTORY VIEW
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#1A1916] pb-24">
      {/* Blog Hero Header */}
      <section className="border-b border-[#E5E5E5] bg-white pt-14 pb-12 px-6 sm:px-12">
        <div className="max-w-5xl mx-auto text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold mb-4">
            <Zap className="w-3.5 h-3.5 text-emerald-600" />
            <span>Developer Guides & Tutorials</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#1A1916]">
            Whape Developer Blog
          </h1>
          <p className="text-base sm:text-lg text-[#6B6860] mt-3 max-w-2xl leading-relaxed">
            In-depth guides, code walkthroughs, SDK releases, and anti-ban engineering tutorials for WhatsApp automation.
          </p>

          {/* Search & Category Filter */}
          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8E8B82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guides, SDKs, OTPs, anti-ban..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E5E5E5] bg-white text-sm text-[#1A1916] placeholder:text-[#8E8B82] focus:outline-none focus:border-[#1A1916] transition-colors"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#1A1916] text-white shadow-2xs'
                      : 'bg-[#F5F5F5] text-[#6B6860] hover:text-[#1A1916] hover:bg-[#EBEBEB]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Blog Cards Grid */}
      <section className="max-w-5xl mx-auto px-6 sm:px-12 pt-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredPosts.map((post) => (
            <div
              key={post.slug}
              onClick={() => openPost(post)}
              className="group p-6 rounded-2xl border border-[#E5E5E5] bg-white hover:border-[#1A1916]/30 hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#8E8B82] mb-3">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F5F5F5] font-semibold text-[#1A1916] text-[11px] border border-[#E5E5E5]">
                    {post.category}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {post.readTime}
                    </span>
                  </div>
                </div>

                <h2 className="text-xl font-bold text-[#1A1916] group-hover:text-emerald-700 transition-colors leading-snug">
                  {post.title}
                </h2>

                <p className="text-sm text-[#6B6860] mt-3 line-clamp-3 leading-relaxed">
                  {post.excerpt}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#F5F5F5] flex items-center justify-between text-xs">
                <span className="text-[#8E8B82]">{post.date}</span>
                <span className="font-semibold text-[#1A1916] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Read Guide
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>

        {filteredPosts.length === 0 && (
          <div className="py-20 text-center">
            <BookOpen className="w-8 h-8 text-[#8E8B82] mx-auto mb-3" />
            <h3 className="text-base font-bold text-[#1A1916]">No matching developer guides found</h3>
            <p className="text-xs text-[#6B6860] mt-1">Try another search term or reset category filters.</p>
          </div>
        )}
      </section>
    </div>
  );
}
