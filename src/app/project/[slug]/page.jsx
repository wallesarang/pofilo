import { cache } from "react";
import { supabase } from "@/lib/supabase";
import { slugify } from "@/lib/slugify";
import ProjectClient from "./ProjectClient";

export const revalidate = 3600;

// Cache query to prevent duplicate requests between generateMetadata and Page component
const getProject = cache(async (slug) => {
  try {
    // Fetch all visible projects and find the one whose title slugifies to this slug.
    // This is DB-friendly and avoids needing a separate slug column.
    const { data } = await supabase
      .from("works")
      .select("*");

    if (!data) return null;

    // Find by slug match
    const found = data.find((p) => slugify(p.title) === slug);
    return found || null;
  } catch (err) {
    console.error("[getProject error]", err);
    return null;
  }
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const project = await getProject(slug);

  if (!project) {
    return {
      title: "Project Not Found | Sarang",
      description: "The requested project could not be found in Sarang's portfolio.",
    };
  }

  // Detect if project is e-commerce/Shopify
  const isEcommerce =
    (project.title && /e-?commerce|shopify|store|shop|cart/i.test(project.title)) ||
    (project.category && /e-?commerce|shopify|store|shop|cart/i.test(project.category)) ||
    (project.description && /e-?commerce|shopify|store|shop|cart/i.test(project.description)) ||
    (project.tech && /shopify/i.test(project.tech)) ||
    (project.services && /shopify|e-?commerce/i.test(project.services));

  // 1. Optimize Title Tag
  const title = `${project.title} | ${project.category || (isEcommerce ? "E-commerce" : "Case Study")} — Sarang`;

  // 2. Optimize Meta Description
  let description = project.description || "";
  if (isEcommerce) {
    if (!description.toLowerCase().includes("e-commerce") && !description.toLowerCase().includes("shopify")) {
      description = `Shopify custom theme & e-commerce website development: ${description}`;
    }
    if (!description.toLowerCase().includes("sarang")) {
      description = `Completed work by Sarang: ${description}`;
    }
  } else {
    if (description && !description.toLowerCase().includes("sarang")) {
      description = `Sarang project showcase: ${description}`;
    }
  }
  // Limit to 155 chars
  description = description.trim().replace(/\n/g, " ");
  if (description.length > 155) {
    description = description.substring(0, 152) + "...";
  }

  // 3. SEO Keywords
  let keywords = ["Sarang", "5araang", "Sarang Space", "Sarang Portfolio", "Creative Developer", "Sarang Project"];
  if (project.category) keywords.push(project.category);
  if (project.tech) {
    const techArray = typeof project.tech === 'string'
      ? project.tech.split(/[,·;]/).map(t => t.trim())
      : project.tech;
    keywords.push(...techArray);
  }
  if (isEcommerce) {
    keywords.push("e-commerce website", "Shopify custom theme", "Sarang e-commerce work", "e-commerce developer", "Shopify developer", "custom online store");
  }

  const url = `https://5araang.in/project/${slug}`;
  const images = project.image_url ? [{ url: project.image_url, width: 1200, height: 630, alt: project.title }] : [];

  return {
    title: { absolute: title },
    description,
    keywords,
    alternates: { canonical: url },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: "Sarang — Creative Developer",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: project.image_url ? [project.image_url] : [],
    },
  };
}

export default async function Page({ params }) {
  const { slug } = await params;
  const project = await getProject(slug);

  // Parse JSON-LD Schema
  let jsonLd = null;
  if (project) {
    const isEcommerce =
      (project.title && /e-?commerce|shopify|store|shop|cart/i.test(project.title)) ||
      (project.category && /e-?commerce|shopify|store|shop|cart/i.test(project.category));

    const seoTitle = isEcommerce && !project.title.toLowerCase().includes("e-commerce")
      ? `${project.title} | E-commerce Website by Sarang`
      : project.title;

    jsonLd = {
      "@context": "https://schema.org",
      "@type": isEcommerce ? "WebSite" : "CreativeWork",
      "@id": `https://5araang.in/project/${slug}`,
      "name": seoTitle,
      "description": project.description || `Portfolio project work by Sarang`,
      "image": project.image_url ? [project.image_url] : [],
      "url": `https://5araang.in/project/${slug}`,
      "creator": {
        "@type": "Person",
        "name": "Sarang",
        "url": "https://5araang.in"
      },
      "keywords": isEcommerce
        ? ["e-commerce website", "Shopify custom theme", "Sarang e-commerce work", "Shopify developer"].join(", ")
        : ["Sarang portfolio", "creative developer", "web design", project.category || "web development"].join(", ")
    };
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <ProjectClient project={project} />
    </>
  );
}
