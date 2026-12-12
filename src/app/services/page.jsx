import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Cursor from "@/components/Cursor";
import ServicesView from "@/views/services";

export const metadata = {
  title: "Services & Free Tools — QR Code Studio, PDF Suite & Web Engineering | Sarang",
  description: "Explore free browser-based developer utilities like QR Code Studio PRO and PDF Studio, alongside bespoke Shopify and Next.js engineering services by Sarang.",
  keywords: [
    "free developer tools",
    "QR code generator",
    "QR code studio pro",
    "PDF tools",
    "images to pdf",
    "invoice generator",
    "Shopify developer",
    "Next.js developer",
    "Sarang services",
    "freelance web developer",
  ],
  alternates: { canonical: "https://5araang.in/services" },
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
    title: "Services & Free Utilities — QR Code Studio & PDF Tools | Sarang",
    description: "Free online developer utilities (QR Studio, PDF Suite) & bespoke Shopify/Next.js engineering by Sarang.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Services", "item": "https://5araang.in/services" },
  ],
};

export default function Page() {
  return (
    <main className="min-h-screen bg-[#080808]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="grain-overlay" />
      <Cursor />
      <Navbar />
      <div className="relative z-10">
        <ServicesView />
      </div>
      <Footer />
    </main>
  );
}
