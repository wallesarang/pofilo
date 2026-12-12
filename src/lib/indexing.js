/**
 * Triggers instant search engine indexing pings for Google, Bing, and IndexNow
 * @param {string[]} urls - Array of full URLs to submit for instant crawling
 */
export async function triggerInstantIndexing(urls = []) {
  if (!urls || urls.length === 0) return;

  const sitemapUrl = "https://5araang.in/sitemap.xml";
  const indexNowKey = "4a8f9c2d1b0e3a5f6c8d7e9f0a1b2c3d";

  try {
    // 1. Notify Google & Bing Sitemap updates immediately
    fetch(`https://www.google.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`).catch(() => {});
    fetch(`https://www.bing.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`).catch(() => {});

    // 2. Trigger IndexNow API for instant crawl
    fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "5araang.in",
        key: indexNowKey,
        keyLocation: `https://5araang.in/${indexNowKey}.txt`,
        urlList: urls,
      }),
    }).catch(() => {});

    console.log("[InstantIndexing] Triggered pings for:", urls);
  } catch (err) {
    console.error("[InstantIndexing] Ping error (non-fatal):", err.message);
  }
}
