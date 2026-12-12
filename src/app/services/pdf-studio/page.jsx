import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Cursor from "@/components/Cursor";
import PdfStudioView from "@/views/pdf-studio";

export const metadata = {
  title: "PDF Studio — Free Browser-Powered PDF Tools & Invoice Maker | Sarang",
  description: "Free browser-based PDF suite: Convert multiple images to PDF, generate professional client invoices, format Markdown documents, and apply custom security watermark stamps. 100% private.",
  keywords: [
    "PDF studio",
    "images to PDF converter",
    "free PDF tools",
    "online invoice generator",
    "markdown to PDF",
    "PDF watermark tool",
    "free client tools",
    "Sarang PDF suite",
  ],
  alternates: { canonical: "https://5araang.in/services/pdf-studio" },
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
    title: "PDF Studio Suite — Free Images to PDF & Invoice Generator | Sarang",
    description: "Client-side private PDF toolkit: Convert images to PDF, create professional invoices, and stamp watermarks instantly.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Services", "item": "https://5araang.in/services" },
    { "@type": "ListItem", "position": 3, "name": "PDF Studio", "item": "https://5araang.in/services/pdf-studio" },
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
        <PdfStudioView />
      </div>
      <Footer />
    </main>
  );
}
