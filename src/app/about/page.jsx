import PageShell from "@/components/PageShell";
import AboutPage from "@/views/about";

export const metadata = {
  title:       { absolute: "About Sarang | Premium Shopify & Next.js Developer" },
  description: "Meet Sarang — a premium Shopify & Next.js developer engineering high-end e-commerce storefronts, custom branding systems, and cinematic digital experiences for global brands.",
  keywords:    ["Shopify Developer", "Next.js Developer", "Premium Web Designer", "Ecommerce Website Developer", "Creative Developer", "UI/UX Designer", "Branding Designer", "Motion Graphics Designer", "Modern Website Development", "Premium Digital Experiences", "About Sarang", "5araang", "5araang about", "5araang"],
  alternates:  { canonical: "https://5araang.in/about" },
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
    title: "About Sarang | Premium Shopify & Next.js Developer",
    description: "Sarang is a premium Shopify and Next.js developer specializing in high-performance headless storefronts, custom Shopify themes, and modern design systems.",
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home",  "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "About", "item": "https://5araang.in/about" },
  ],
};

export default function Page() {
  return (
    <PageShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <style>{`.bottom-blur { display: none !important; }`}</style>
      <AboutPage />
    </PageShell>
  );
}

