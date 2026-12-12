import Navbar from "@/components/Navbar";
import OpenSourceView from "@/views/open-source";

export const metadata = {
  title: "Open Source — Free Portfolio Template by Sarang | Next.js, GSAP, Supabase",
  description: "Sarang's portfolio is fully open-source under MIT license. Download the complete Next.js portfolio template with GSAP animations, Supabase integration, and admin dashboard — free for personal and commercial use.",
  keywords: [
    "open source portfolio", "free portfolio template", "Next.js portfolio template",
    "free developer portfolio", "open source Next.js", "GSAP portfolio template",
    "portfolio template download", "free portfolio website", "creative developer template",
    "Sarang open source",
  ],
  alternates: { canonical: "https://5araang.in/open-source" },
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
    title: "Open Source Portfolio Template — Free Download | Sarang",
    description: "Download the full source code of Sarang's cinematic portfolio. Built with Next.js, GSAP, Three.js, Tailwind CSS, and Supabase. MIT licensed — free forever.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home",        "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Open Source", "item": "https://5araang.in/open-source" },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <Navbar />
      <OpenSourceView />
    </>
  );
}
