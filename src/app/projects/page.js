import { Suspense } from "react";
import Cursor from "@/components/Cursor";
import Navbar from "@/components/Navbar";
import ProjectsPage from "@/views/projects";

export const metadata = {
  title:       "Projects — Case Studies & Client Work by Sarang",
  description: "Explore detailed case studies of Sarang's freelance projects — website development, video editing, and design work with client testimonials and tech breakdowns.",
  keywords:    ["portfolio projects", "case studies", "freelance work", "client projects", "5araang", "5araang projects", "5araang"],
  alternates:  { canonical: "https://5araang.in/projects" },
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
    title: "Projects — Sarang | Case Studies & Client Work",
    description: "Detailed case studies of web development, video editing, and design projects by Sarang.",
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home",     "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://5araang.in/projects" },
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

