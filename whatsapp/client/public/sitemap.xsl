<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />
  <xsl:template match="/">
    <html lang="en">
      <head>
        <title>XML Sitemap — Whape</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; background: #FAFAFA; color: #1A1916; margin: 0; padding: 40px 20px; }
          .wrap { max-width: 960px; margin: 0 auto; background: #FFF; border: 1px solid #E5E5E5; border-radius: 16px; padding: 32px; box-shadow: 0 2px 10px rgba(0,0,0,0.03); }
          h1 { margin: 0 0 6px; font-size: 24px; letter-spacing: -0.5px; }
          p { margin: 0 0 24px; font-size: 13px; color: #6B6860; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th { text-align: left; padding: 10px 12px; background: #FAFAFA; border-bottom: 1px solid #E5E5E5; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #8E8B82; }
          td { padding: 11px 12px; border-bottom: 1px solid #F0F0F0; }
          tr:hover td { background: #FAFAFA; }
          a { color: #1A1916; font-weight: 500; text-decoration: none; }
          a:hover { text-decoration: underline; }
          .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #ECFBF3; color: #0F9B4B; font-size: 11px; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="wrap">
          <h1>Whape XML Sitemap</h1>
          <p>
            Contains <strong><xsl:value-of select="count(sitemap:urlset/sitemap:url)" /></strong> indexed URLs for <strong>whape.5araang.in</strong>.
          </p>
          <table>
            <thead>
              <tr>
                <th>URL</th>
                <th>Priority</th>
                <th>Change Freq</th>
                <th>Last Modified</th>
              </tr>
            </thead>
            <tbody>
              <xsl:for-each select="sitemap:urlset/sitemap:url">
                <tr>
                  <td><a href="{sitemap:loc}"><xsl:value-of select="sitemap:loc" /></a></td>
                  <td><span class="badge"><xsl:value-of select="sitemap:priority" /></span></td>
                  <td><xsl:value-of select="sitemap:changefreq" /></td>
                  <td><xsl:value-of select="sitemap:lastmod" /></td>
                </tr>
              </xsl:for-each>
            </tbody>
          </table>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
