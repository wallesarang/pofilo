export default function robots() {
  const allowedPaths = [
    "/",
    "/about",
    "/projects",
    "/project/",
    "/work",
    "/work/",
    "/blog",
    "/blog/",
    "/open-source",
    "/open-source/docs",
    "/contact",
    "/sarang",
    "/llms.txt",
    "/llms-full.txt",
    "/resume.pdf",
  ];

  const adminDisallows = [
    "/admin",
    "/admin/",
    "/api/",
    "/coming-soon",
  ];

  const botAgents = [
    "*",
    "GPTBot",
    "ChatGPT-User",
    "Google-Extended",
    "Googlebot",
    "Bingbot",
    "Anthropic-ai",
    "ClaudeBot",
    "PerplexityBot",
    "Bytespider",
    "CCBot",
    "FacebookBot",
    "Twitterbot",
    "LinkedInBot",
    "OAI-SearchBot",
    "cohere-ai",
    "Diffbot",
    "Applebot",
    "Meta-ExternalAgent",
    "Grok",
    "iaskspider",
    "YouBot"
  ];

  return {
    rules: botAgents.map(agent => ({
      userAgent: agent,
      allow: allowedPaths,
      disallow: adminDisallows,
    })),
    sitemap: "https://sarang-space.site/sitemap.xml",
  };
}
