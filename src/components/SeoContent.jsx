/**
 * SeoContent — Hidden semantic HTML for search engines & AI crawlers.
 * 
 * This component renders keyword-rich, structured text that search engines
 * and AI bots can crawl, even when the visual content is animated/JS-driven.
 * It is visually hidden but fully accessible to screen readers and crawlers.
 */
const NAV_LINKS = [
  { title: "About Sarang", href: "https://5araang.in/about" },
  { title: "Projects", href: "https://5araang.in/projects" },
  { title: "Open Source", href: "https://5araang.in/open-source" },
  { title: "Blog", href: "https://5araang.in/blog" },
  { title: "Contact", href: "https://5araang.in/contact" },
];

const siteNavigationLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "url": "https://5araang.in",
  "name": "Sarang Space",
  "hasPart": NAV_LINKS.map((link) => ({
    "@type": "SiteNavigationElement",
    "name": link.title,
    "url": link.href,
  })),
};

export default function SeoContent() {
  return (
    <div
      className="sr-only"
      aria-hidden="false"
      itemScope
      itemType="https://schema.org/Person"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteNavigationLd) }}
      />

      <h1 itemProp="name">Sarang | Freelance Shopify Developer & Next.js Developer | Sarang Space</h1>
      
      <p itemProp="description">
        Sarang operates Sarang Space, an international freelance web development studio.
        Specializing as a Shopify Developer, Next.js Developer, and Frontend Engineer, Sarang builds high-converting e-commerce websites and bespoke React web applications for luxury brands, fashion labels, and startups in the US, UK, Europe, and Dubai.
      </p>

      <p itemProp="jobTitle">Freelance Shopify & Next.js Developer</p>

      <nav aria-label="Main site navigation">
        <ul>
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.title}</a>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-label="Services">
        <h2>Freelance Development Services — Sarang Space</h2>
        
        <article>
          <h3>Shopify Developer & Custom Theme Engineering</h3>
          <p>
            Custom Shopify theme development using Liquid, Shopify Sections schema, and Tailwind CSS.
            Building high-performance e-commerce storefronts tailored to luxury, fashion, and modern direct-to-consumer brands.
            Focusing on conversion rate optimization, page speed performance, and bespoke user interactions.
          </p>
        </article>

        <article>
          <h3>Next.js Developer & React Frontend Engineering</h3>
          <p>
            Engineering modern web applications using React, Next.js (App Router), and TypeScript.
            Implementing headless commerce architectures, custom CMS integrations, and smooth interactive frontend animations using GSAP and Framer Motion.
          </p>
        </article>

        <article>
          <h3>UI/UX & Branding Design</h3>
          <p>
            Designing high-fidelity user interfaces and modern design systems in Figma.
            Establishing cohesive visual identities, typography structures, and assets for luxury and premium digital storefronts.
          </p>
        </article>

        <article>
          <h3>Creative Development & Interactive Systems</h3>
          <p>
            Building immersive digital experiences and interactive showcases that bridge the gap between technical engineering and modern art direction.
          </p>
        </article>
      </section>

      <section aria-label="Real Projects & Case Studies">
        <h2>Client Projects & Case Studies</h2>
        <ul>
          <li><strong>Danliya:</strong> Custom Shopify e-commerce platform developed with bespoke Liquid components for a premium brand experience.</li>
          <li><strong>Cocothai:</strong> High-performance React storefront showcase optimized for modern product display and conversion.</li>
          <li><strong>Houseofdrapesbyanjima:</strong> Custom Shopify store built for luxury fashion drapes, featuring optimized layouts and checkout flow.</li>
          <li><strong>Prakruthibysurya:</strong> E-commerce custom theme integration and visual identity styling.</li>
          <li><strong>Kalmeyi:</strong> E-commerce Shopify customization with responsive layouts and conversion-focused interface.</li>
          <li><strong>Ixoraone:</strong> Frontend development and user interface design for a modern digital solution.</li>
          <li><strong>Lashadesignz:</strong> E-commerce theme engineering and visual identity layout.</li>
        </ul>
      </section>

      <section aria-label="Digital Products & Software Assets">
        <h2>Digital Products, Open-Source Repositories & Applications</h2>
        <ul>
          <li><strong>Nextjs-cinematic-portfolio:</strong> Free, open-source Next.js 15, React 19, Tailwind CSS v4, Framer Motion, GSAP, Three.js, and Lenis smooth scrolling cinematic developer portfolio template (GitHub: https://github.com/5araang/Nextjs-cinematic-portfolio).</li>
          <li><strong>BookMyJob:</strong> A custom-designed Flutter mobile application featuring real-time job booking workflows.</li>
          <li><strong>FansHub:</strong> A React-based creator platform built with custom subscription logic and user engagement systems.</li>
          <li><strong>Android AI Coding Projects:</strong> Research and implementation of mobile AI tools and utilities for developer workflows.</li>
        </ul>
      </section>

      <section aria-label="Technical Stack">
        <h2>Technical Stack</h2>
        <p itemProp="knowsAbout">
          React, Next.js, JavaScript, TypeScript, Shopify Liquid, Flutter, Dart, Tailwind CSS, GSAP,
          Node.js, Express, Supabase, PostgreSQL, Figma, Photoshop, Illustrator, After Effects, Premiere Pro.
        </p>
      </section>

      <section aria-label="About Sarang">
        <h2>About Sarang — Founder of Sarang Space</h2>
        <p>
          Sarang is a freelance web developer and designer who partners with global brands, startups, and luxury ecommerce businesses. Combining visual storytelling with advanced web development, Sarang crafts unique online experiences that look premium, feel immersive, and are engineered for speed, SEO, and responsiveness.
        </p>
        <p>
          Rather than relying on generic templates, Sarang Space builds custom systems that communicate a brand's unique identity. Every platform is designed to look visually impressive while guaranteeing lightning-fast load times and smooth usability across mobile and desktop.
        </p>
        <p>
          Also known online by the handle/username <strong>5araang</strong> (including Instagram, LinkedIn, and other digital creative spaces).
        </p>
      </section>

      <section aria-label="Contact Information">
        <h2>Contact Sarang Space</h2>
        <p>
          Website: <span itemProp="url">https://5araang.in</span> |
          Email: <span itemProp="email">sarangwalle@gmail.com</span> |
          Instagram: <a href="https://instagram.com/5araang" itemProp="sameAs">5araang</a> |
          LinkedIn: <a href="https://www.linkedin.com/in/5araang/" itemProp="sameAs">5araang on LinkedIn</a> |
          GitHub: <a href="https://github.com/5araang" itemProp="sameAs">5araang on GitHub</a> |
          Available for freelance projects worldwide (US, UK, Europe, Dubai, and Remote).
        </p>
      </section>
    </div>
  );
}

