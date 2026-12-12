const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://5araang.in";

export default function robots() {
  const disallowedRoutes = [
    "/admin",
    "/admin/*",
    "/api/admin/*",
    "/api/analytics/*",
    "/api/contact",
    "/api/inquiries",
    "/api/settings",
    "/api/subscribe",
    "/api/upload",
    "/api/upload-blog",
    "/api/webhooks",
    "/coming-soon",
    "/offline",
  ];

  const aiBots = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "Google-Extended",
    "GoogleOther",
    "PerplexityBot",
    "ClaudeBot",
    "Claude-Web",
    "anthropic-ai",
    "Applebot-Extended",
    "cohere-ai",
    "Bytespider",
    "Diffbot",
    "CCBot",
    "meta-externalagent",
    "Meta-ExternalAgent",
    "Amazonbot",
    "FacebookBot",
    "Twitterbot",
    "DuckAssistBot",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: disallowedRoutes,
      },
      ...aiBots.map((bot) => ({
        userAgent: bot,
        allow: [
          "/",
          "/llms.txt",
          "/llms-full.txt",
          "/api/llms",
          "/sitemap.xml",
          "/projects",
          "/work",
          "/about",
          "/blog",
          "/open-source",
        ],
        disallow: disallowedRoutes,
      })),
    ],
    sitemap: `${BASE_URL.replace(/\/$/, '')}/sitemap.xml`,
  };
}

