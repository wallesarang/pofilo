<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
                xmlns:html="http://www.w3.org/TR/REC-html40"
                xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"
                xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html xmlns="http://www.w3.org/1999/xhtml" lang="en">
      <head>
        <title>XML Sitemap — QRWALLA.in</title>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style type="text/css">
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
            background-color: #0a0a0a;
            color: #f5f5f5;
            margin: 0;
            padding: 40px 20px;
          }
          .container {
            max-width: 920px;
            margin: 0 auto;
          }
          .header {
            background: #121212;
            border: 1px solid #262626;
            border-radius: 14px;
            padding: 24px 28px;
            margin-bottom: 24px;
          }
          .badge {
            display: inline-block;
            padding: 4px 10px;
            border-radius: 999px;
            background: rgba(34, 197, 94, 0.12);
            border: 1px solid rgba(34, 197, 94, 0.3);
            color: #22c55e;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            margin-bottom: 10px;
          }
          h1 {
            margin: 0 0 8px 0;
            font-size: 24px;
            font-weight: 700;
            letter-spacing: -0.02em;
          }
          p {
            margin: 0;
            color: #a3a3a3;
            font-size: 13.5px;
            line-height: 1.6;
          }
          a {
            color: #22c55e;
            text-decoration: none;
          }
          a:hover {
            text-decoration: underline;
          }
          .table-card {
            background: #121212;
            border: 1px solid #262626;
            border-radius: 14px;
            overflow: hidden;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            text-align: left;
            font-size: 13.5px;
          }
          th {
            background: #171717;
            color: #a3a3a3;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            padding: 14px 20px;
            border-bottom: 1px solid #262626;
          }
          td {
            padding: 14px 20px;
            border-bottom: 1px solid #1f1f1f;
            color: #d4d4d4;
          }
          tr:last-child td {
            border-bottom: none;
          }
          tr:hover td {
            background: rgba(255, 255, 255, 0.02);
          }
          .priority {
            font-family: monospace;
            color: #22c55e;
            font-weight: 600;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="badge">Google Search Console Ready</div>
            <h1>QRWALLA.in — Official XML Sitemap</h1>
            <p>
              This XML Sitemap is used by search engines (Google, Bing) and AI Answer Engines to index
              <a href="https://www.qrwalla.in">https://www.qrwalla.in</a>. Total URLs:
              <strong><xsl:value-of select="count(sitemap:urlset/sitemap:url)"/></strong>.
            </p>
          </div>
          <div class="table-card">
            <table>
              <thead>
                <tr>
                  <th>URL Location</th>
                  <th>Change Frequency</th>
                  <th>Priority</th>
                  <th>Last Modified</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="sitemap:urlset/sitemap:url">
                  <tr>
                    <td>
                      <xsl:variable name="itemURL">
                        <xsl:value-of select="sitemap:loc"/>
                      </xsl:variable>
                      <a href="{$itemURL}">
                        <xsl:value-of select="sitemap:loc"/>
                      </a>
                    </td>
                    <td><xsl:value-of select="sitemap:changefreq"/></td>
                    <td class="priority"><xsl:value-of select="sitemap:priority"/></td>
                    <td><xsl:value-of select="sitemap:lastmod"/></td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </div>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>

