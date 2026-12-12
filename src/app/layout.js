import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import TrackVisit from "@/components/TrackVisit";
import SnowfallWrapper from "@/components/SnowfallWrapper";
import { Analytics } from "@vercel/analytics/next";
import NewsletterPopup from "@/components/NewsletterPopup";
import LiveNotificationPopup from "@/components/LiveNotificationPopup";
import ReviewWidget from "@/components/ReviewWidget";
import Script from "next/script";
import { GoogleAnalytics } from "@next/third-parties/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap"
});

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://5araang.in";

export const viewport = {
  themeColor: "#ff6b1a",
};

export const metadata = {
  metadataBase: new URL(BASE),
  title: {
    default: "Sarang Space | Freelance Shopify & Next.js Developer (US & Worldwide)",
    template: "%s — Sarang Space | Freelance Shopify & Next.js Developer",
  },
  description:
    "Sarang Space is a freelance Shopify developer, Next.js engineer, and creative web developer serving startups and brands across the US, UK, Europe, and Dubai. Designing high-performance e-commerce storefronts, React applications, and bespoke design systems.",
  keywords: [
    "Shopify Developer USA", "Next.js Developer US", "Freelance Shopify Developer US",
    "React Developer United States", "Hire Next.js Developer US", "Headless Ecommerce Developer US",
    "Ecommerce Website Developer", "Freelance Web Developer", "UI/UX Designer US",
    "Frontend Developer US", "Branding Designer", "Shopify Expert USA", "Sarang",
    "Sarang Space", "Sarang Developer", "Headless Shopify Storefronts", "GSAP Web Animations",
    "Shopify Liquid Developer UK Europe Dubai", "5araang", "5araang developer"
  ],
  authors: [{ name: "Sarang", url: BASE }],
  creator: "Sarang",
  publisher: "Sarang",

  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["en_GB", "en_CA", "en_AU"],
    url: BASE,
    siteName: "Sarang Space — Freelance Shopify & Next.js Developer",
    title: "Sarang Space | Freelance Shopify & Next.js Developer (US & Worldwide)",
    description: "Freelance Shopify Developer & Next.js Engineer serving startups and ecommerce brands across the US, UK, Europe, and Dubai. High-performance storefronts & web apps.",
    images: [{
      url: "/og-image.png",
      width: 1200,
      height: 630,
      alt: "Sarang Space — Freelance Shopify & Next.js Developer",
    }],
  },

  twitter: {
    card: "summary_large_image",
    title: "Sarang Space | Freelance Shopify & Next.js Developer (US & Worldwide)",
    description: "Freelance Shopify Developer & Next.js Engineer serving startups and ecommerce brands across the US, UK, Europe, and Dubai.",
    images: ["/og-image.png"],
    creator: "@sarangdev",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  icons: {
    icon: [
      { url: "/photo/favicon.png", type: "image/png" },
    ],
    apple: "/photo/favicon.png",
    shortcut: "/photo/favicon.png",
  },

  manifest: "/manifest.json",

  alternates: {
    canonical: BASE,
    types: {
      "text/plain": `${BASE}/llms.txt`,
      "application/json": `${BASE}/api/llms`,
    },
    languages: {
      "en-US": BASE,
      "en-GB": BASE,
      "en-CA": BASE,
      "en-AU": BASE,
      "x-default": BASE,
    },
  },

  category: "portfolio",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${BASE}/#person`,
      "name": "Sarang",
      "url": BASE,
      "jobTitle": "Freelance Shopify & Next.js Developer",
      "description": "Sarang is a freelance Shopify developer, Next.js developer, and frontend engineer building high-performance e-commerce platforms and React applications under Sarang Space. Specializing in React, Next.js, and custom Shopify Liquid development.",
      "knowsAbout": [
        "Shopify Developer", "Next.js Developer", "React Developer",
        "Ecommerce Website Developer", "Freelance Web Developer", "UI/UX Designer",
        "Frontend Developer", "Branding Designer", "Shopify Expert",
        "Next.js", "React", "GSAP", "Tailwind CSS",
        "JavaScript", "TypeScript", "Node.js", "Shopify Liquid",
        "Shopify Functions", "Figma", "After Effects",
        "Premiere Pro", "DaVinci Resolve", "Photoshop", "Illustrator"
      ],
      "hasOccupation": [
        {
          "@type": "Occupation",
          "name": "Freelance Shopify & Next.js Developer",
          "skills": "React, Next.js, GSAP, Shopify Liquid, Headless E-commerce"
        },
        {
          "@type": "Occupation",
          "name": "Frontend Developer & React Engineer",
          "skills": "React, Next.js, TypeScript, Tailwind CSS"
        },
        {
          "@type": "Occupation",
          "name": "UI/UX & Branding Designer",
          "skills": "Figma, Photoshop, Illustrator"
        }
      ],
      "makesOffer": [
        {
          "@type": "Offer",
          "itemOffered": {
            "@type": "Service",
            "name": "E-Commerce & Shopify Development",
            "description": "Bespoke high-performance websites, Shopify custom themes, and Next.js applications engineered for speed, SEO, and conversion"
          }
        },
        {
          "@type": "Offer",
          "itemOffered": {
            "@type": "Service",
            "name": "Branding Systems & Premium UI/UX",
            "description": "Elegant brand identity systems, high-fidelity prototypes, and interactive user interface design in Figma"
          }
        },
        {
          "@type": "Offer",
          "itemOffered": {
            "@type": "Service",
            "name": "Motion Graphics & Interactive Systems",
            "description": "High-end motion graphics, brand films, and promotional media using After Effects and Premiere Pro"
          }
        }
      ],
      "sameAs": [
        "https://github.com/5araang",
        "https://instagram.com/5araang",
        "https://www.linkedin.com/in/5araang/"
      ],
    },
    {
      "@type": "ProfessionalService",
      "@id": `${BASE}/#localbusiness`,
      "name": "Sarang Space — Freelance Shopify & Next.js Developer (US & Worldwide)",
      "image": `${BASE}/og-image.png`,
      "url": BASE,
      "priceRange": "$$",
      "areaServed": [
        { "@type": "Country", "name": "United States" },
        { "@type": "Country", "name": "United Kingdom" },
        { "@type": "Country", "name": "Canada" },
        { "@type": "Country", "name": "Australia" },
        { "@type": "Country", "name": "United Arab Emirates" },
        { "@type": "Country", "name": "Germany" },
        { "@type": "AdministrativeArea", "name": "Worldwide" }
      ],
      "knowsLanguage": ["en"],
      "description": "Premium international freelance Shopify and Next.js development studio engineering custom storefronts, React web apps, and design systems for global brands across the United States, UK, Europe, and Dubai.",
      "founder": { "@id": `${BASE}/#person` }
    },
    {
      "@type": "WebSite",
      "@id": `${BASE}/#website`,
      "url": BASE,
      "name": "Sarang Space — Freelance Shopify & Next.js Developer",
      "description": "Sarang Space is a freelance web development studio led by Sarang, specializing in Shopify development and Next.js React applications.",
      "publisher": { "@id": `${BASE}/#person` },
      "potentialAction": {
        "@type": "SearchAction",
        "target": `${BASE}/blog?q={search_term_string}`,
        "query-input": "required name=search_term_string"
      },
      "inLanguage": "en-US",
    },
    {
      "@type": "ItemList",
      "@id": `${BASE}/#sitenav`,
      "name": "Sarang Space Navigation Sitelinks",
      "description": "Main navigation sitelinks for Sarang Space developer portfolio",
      "itemListElement": [
        {
          "@type": "SiteNavigationElement",
          "position": 1,
          "name": "About Sarang",
          "description": "Learn about Sarang — creative developer, Shopify architect, and Next.js specialist.",
          "url": `${BASE}/about`
        },
        {
          "@type": "SiteNavigationElement",
          "position": 2,
          "name": "Projects & Case Studies",
          "description": "Explore client projects, custom Shopify storefronts, and Next.js applications.",
          "url": `${BASE}/projects`
        },
        {
          "@type": "SiteNavigationElement",
          "position": 3,
          "name": "Open Source Portfolio Template",
          "description": "Free 100% open-source cinematic Next.js developer portfolio template.",
          "url": `${BASE}/open-source`
        },
        {
          "@type": "SiteNavigationElement",
          "position": 4,
          "name": "Open Source Setup Documentation",
          "description": "Step-by-step setup guide, database SQL script, and deployment instructions.",
          "url": `${BASE}/open-source/docs`
        },
        {
          "@type": "SiteNavigationElement",
          "position": 5,
          "name": "Blog & Articles",
          "description": "Web design insights, Next.js tutorials, and Shopify engineering guides.",
          "url": `${BASE}/blog`
        },
        {
          "@type": "SiteNavigationElement",
          "position": 6,
          "name": "Contact & Hire Sarang",
          "description": "Get in touch with Sarang for freelance web development inquiries.",
          "url": `${BASE}/contact`
        }
      ]
    },
    {
      "@type": "ProfilePage",
      "@id": `${BASE}/#profilepage`,
      "url": BASE,
      "name": "Sarang Space — Freelance Developer Portfolio",
      "isPartOf": { "@id": `${BASE}/#website` },
      "about": { "@id": `${BASE}/#person` },
      "mainEntity": { "@id": `${BASE}/#person` },
      "breadcrumb": {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": BASE },
        ],
      },
    },
    {
      "@type": "ItemList",
      "name": "Portfolio Services",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Freelance Shopify & Next.js Development",
          "description": "Engineering custom storefronts, custom Shopify themes, and Next.js applications with smooth GSAP animations.",
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Motion Graphics & Interactive Systems",
          "description": "Producing high-end motion graphics, brand films, and cinematic video content.",
        },
        {
          "@type": "ListItem",
          "position": 3,
          "name": "UI/UX & Branding Systems",
          "description": "Designing modern storefronts, brand identity guidelines, and premium e-commerce design systems.",
        },
      ],
    },
    {
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "How long does a typical project take?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "A custom Next.js web application or Shopify storefront takes 2-4 weeks depending on structure complexity. Branding systems and video production campaigns are typically delivered in 1-2 weeks."
          }
        },
        {
          "@type": "Question",
          "name": "What is your pricing and project model?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "I work on fixed-price projects starting at $3,500. This ensures transparent, predictable scoping. For ongoing creative support, code updates, or brand campaigns, monthly retainer partnerships are available."
          }
        },
        {
          "@type": "Question",
          "name": "Do you work with international clients?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes. Approximately 80% of my clients are based in the United States, United Kingdom, and Europe. All design briefs, status checks, and deliverables are handled asynchronously and structured efficiently."
          }
        },
        {
          "@type": "Question",
          "name": "Can you redesign our existing Shopify store or React site?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Absolutely. I perform conversion audits, structure code cleanups, optimize loading speeds, and rebuild user experiences from the ground up while keeping all search engine indexing (SEO) and product data intact."
          }
        },
        {
          "@type": "Question",
          "name": "What do you need from me to begin?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "We start with a discovery brief outlining your business goals, product categories, and design references. Once the contract is signed, I provide a collaborative portal where we organize media assets and copy."
          }
        }
      ]
    },
    {
      "@type": "HowTo",
      "name": "How to Hire Sarang for Premium Development and Design Work",
      "description": "Steps to partner with Sarang on custom Shopify, Next.js, motion, or branding projects",
      "totalTime": "PT5M",
      "step": [
        {
          "@type": "HowToStep",
          "position": 1,
          "name": "Visit the contact page",
          "text": "Go to 5araang.in/contact to find the contact form and inquiry options.",
          "url": `${BASE}/contact`
        },
        {
          "@type": "HowToStep",
          "position": 2,
          "name": "Describe your project",
          "text": "Fill out the contact form with your project type (website, video, design), rough scope, and timeline.",
          "url": `${BASE}/contact`
        },
        {
          "@type": "HowToStep",
          "position": 3,
          "name": "Receive a response",
          "text": "Sarang responds within 24 hours to discuss requirements, timeline, and pricing."
        },
        {
          "@type": "HowToStep",
          "position": 4,
          "name": "Start the project",
          "text": "Once scope and pricing are agreed upon, work begins with regular updates and delivery milestones."
        }
      ]
    },
    {
      "@type": "WebPage",
      "@id": `${BASE}/#webpage`,
      "url": BASE,
      "name": "Sarang — Premium Shopify & Next.js Developer",
      "isPartOf": { "@id": `${BASE}/#website` },
      "about": { "@id": `${BASE}/#person` },
      "description": "Portfolio of Sarang — a premium Shopify & Next.js developer engineering high-end e-commerce storefronts, custom branding systems, and cinematic digital experiences.",
      "inLanguage": "en-US",
      "speakable": {
        "@type": "SpeakableSpecification",
        "cssSelector": ["h1", "h2", ".hero-tagline", ".about-summary", "article p"]
      }
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${BASE}/#sourcecode`,
      "name": "Sarang Portfolio — Open Source Creative Developer Portfolio Template",
      "description": "A free, open-source cinematic portfolio template built with Next.js, GSAP, Three.js, and Tailwind CSS. Anyone can download, customize, host, and build on top of it.",
      "codeRepository": "https://github.com/5araang/nextjs-cinematic-portfolio",
      "programmingLanguage": ["JavaScript", "React", "Next.js", "CSS"],
      "runtimePlatform": "Node.js",
      "license": "https://opensource.org/licenses/MIT",
      "author": { "@id": `${BASE}/#person` },
      "keywords": "open source portfolio, free portfolio template, Next.js portfolio, creative developer portfolio, GSAP portfolio template",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${BASE}/#softwareapp`,
      "name": "Sarang Portfolio Platform",
      "operatingSystem": "All",
      "applicationCategory": "DeveloperApplication",
      "offers": {
        "@type": "Offer",
        "price": "0",
        "priceCurrency": "USD"
      },
      "author": { "@id": `${BASE}/#person` }
    },
    {
      "@type": "CreativeWork",
      "@id": `${BASE}/#creativework`,
      "name": "Sarang Cinematic Portfolio Platform & CMS",
      "author": { "@id": `${BASE}/#person` },
      "headline": "Open Source Next.js 16 Developer Portfolio Platform",
      "inLanguage": "en-US"
    }
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`} suppressHydrationWarning>
      <head suppressHydrationWarning>
        {/* ── Resource hints & preconnects ── */}
        <link rel="preconnect" href="https://nxkdzpjoniidfjigiidf.supabase.co" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://www.googletagmanager.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link rel="dns-prefetch" href="https://ip-api.com" />
        <link rel="dns-prefetch" href="https://api.github.com" />

        {/* ── Structured Data for Google + AI bots ── */}
        <script
          id="structured-data-jsonld"
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* ── LLMs.txt discovery (AI chatbot standard) ── */}
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM-readable site info" />

        {/* ── Custom Search/Keywords XML index for AEO ── */}
        <link rel="search" type="application/xml" href="/searchwords.xml" title="Search Keywords" />

        {/* ── Google Search Console verification ── */}
        {process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION && (
          <meta name="google-site-verification" content={process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION} />
        )}

        {/* ── Google AdSense Account Meta Tag ── */}
        <meta name="google-adsense-account" content="ca-pub-8293822128703110" />
      </head>
      <body suppressHydrationWarning>
        {/* Google Tag Manager (Head tag loaded after hydration) */}
        {process.env.NEXT_PUBLIC_GTM_ID && (
          <Script id="gtm-script" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${process.env.NEXT_PUBLIC_GTM_ID}');`}
          </Script>
        )}

        {/* Google AdSense Script (loaded after hydration to prevent DOM mismatch) */}
        <Script
          id="google-adsense"
          strategy="afterInteractive"
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8293822128703110"
          crossOrigin="anonymous"
        />

        {/* Google Tag Manager (noscript fallback) */}
        {process.env.NEXT_PUBLIC_GTM_ID && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${process.env.NEXT_PUBLIC_GTM_ID}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
              data-clarity-ignore="true"
            />
          </noscript>
        )}
        <TrackVisit />
        <SnowfallWrapper />
        <div className="bottom-blur" aria-hidden="true" />
        {children}
        <Analytics />
        <NewsletterPopup />
        <LiveNotificationPopup />
        <ReviewWidget />
        {process.env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />}
        {process.env.NEXT_PUBLIC_MS_ADS_ID && (
          <Script id="ms-ads-uet" strategy="afterInteractive">
            {`(function(w,d,t,r,u){var f,n,i;w[u]=w[u]||[],f=function(){var o={ti:"${process.env.NEXT_PUBLIC_MS_ADS_ID}"};o.q=w[u],w[u]=new UET(o),w[u].push("pageLoad")},n=d.createElement(t),n.src=r,n.async=1,n.onload=n.onreadystatechange=function(){var s=this.readyState;s&&s!=="loaded"&&s!=="complete"||(f(),n.onload=n.onreadystatechange=null)},i=d.getElementsByTagName(t)[0],i.parentNode.insertBefore(n,i)})(window,document,"script","//bat.bing.com/bat.js","uetq");`}
          </Script>
        )}
      </body>
    </html>
  );
}

