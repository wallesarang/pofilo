import PageShell from "@/components/PageShell";
import ContactPage from "@/views/contact";

export const metadata = {
  title:       { absolute: "Contact Sarang | Hire E-commerce Developer & Shopify Expert" },
  description: "Get in touch with Sarang to hire a freelance e-commerce developer, custom Shopify theme expert, portfolio designer, and creative programmer. Available for custom store setups worldwide.",
  keywords:    ["hire e-commerce developer", "hire Shopify developer", "Shopify store setup", "Sarang contact", "hire website developer", "get quote website design"],
  alternates:  { canonical: "https://5araang.in/contact" },
  openGraph: {
    title: "Hire Sarang | E-commerce Website Developer & Shopify Expert",
    description: "Contact Sarang for e-commerce website development, custom Shopify store theme designs, and frontend development projects. Available worldwide.",
  },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home",    "item": "https://5araang.in" },
    { "@type": "ListItem", "position": 2, "name": "Contact", "item": "https://5araang.in/contact" },
  ],
};

export default function Page() {
  return (
    <PageShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <ContactPage />
    </PageShell>
  );
}

