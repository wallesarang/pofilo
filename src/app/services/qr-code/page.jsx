import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Cursor from "@/components/Cursor";
import QrRedirectView from "@/views/qr-redirect";

export const metadata = {
  title: "Dynamic QR Code Studio — Sub-0.1ms Redirects & Cloud Sync | Sarang",
  description: "Free, ad-free dynamic QR code platform with sub-millisecond redirects, Redis caching, real-time destination editing, and Supabase cloud sync.",
  keywords: [
    "dynamic QR code",
    "QR code generator",
    "sub millisecond redirect",
    "redis qr cache",
    "free dynamic QR",
    "editable QR code",
    "supabase QR code",
    "Sarang tools",
  ],
  alternates: { canonical: "https://5araang.in/services/qr-code" },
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
    title: "Dynamic QR Code Studio — Sub-0.1ms Redirects | Sarang",
    description: "Create free, ad-free dynamic QR codes with instant Redis-cached redirects and Supabase cloud sync.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Services", "item": "https://5araang.in/services" },
    { "@type": "ListItem", "position": 3, "name": "Dynamic QR Studio", "item": "https://5araang.in/services/qr-code" },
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
        <QrRedirectView />
      </div>
      <Footer />
    </main>
  );
}
