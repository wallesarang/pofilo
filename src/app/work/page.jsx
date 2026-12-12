import { Suspense } from "react";
import Cursor from "@/components/Cursor";
import Navbar from "@/components/Navbar";
import ProjectsPage from "@/views/projects";

export const metadata = {
  title:       "Work & Projects — Portfolio & Case Studies by Sarang",
  description: "Explore Sarang's showcase of custom Shopify storefronts, Next.js web applications, UI/UX design systems, and motion graphics.",
  keywords:    ["Shopify Developer Work", "Next.js Portfolio Projects", "Freelance Web Developer Work", "5araang work", "5araang projects"],
  alternates:  { canonical: "https://5araang.in/work" },
  openGraph: {
    title: "Work & Projects — Sarang",
    description: "Explore Sarang's showcase of custom Shopify storefronts and Next.js web applications.",
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Work", "item": "https://5araang.in/work" },
  ],
};

export default function Page() {
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="grain-overlay" />
      <Cursor />
      <Navbar />
      <div className="relative z-10">
        <Suspense fallback={<div className="min-h-screen bg-[#060606]" />}>
          <ProjectsPage />
        </Suspense>
      </div>
    </main>
  );
}
