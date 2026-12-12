import DocsContent from "./DocsContent";

export const metadata = {
  title: "Documentation — Open Source Portfolio Setup Guide | Sarang",
  description: "Complete step-by-step guide to install, configure, and deploy Sarang's open-source Next.js portfolio template. Covers Supabase setup, Resend email, admin dashboard, SEO, and Vercel deployment.",
  keywords: [
    "portfolio template documentation", "Next.js portfolio setup", "Supabase portfolio guide",
    "open source portfolio install", "portfolio template tutorial", "deploy Next.js portfolio",
  ],
  alternates: { canonical: "https://5araang.in/open-source/docs" },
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
    title: "Open Source Portfolio Docs — Setup Guide | Sarang",
    description: "Step-by-step setup guide for Sarang's free Next.js portfolio template. Install, configure, and deploy in minutes.",
  },
};

export default function Page() {
  return <DocsContent />;
}
