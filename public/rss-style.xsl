<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="3.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
                xmlns:atom="http://www.w3.org/2005/Atom"
                xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html xmlns="http://www.w3.org/1999/xhtml" lang="en">
      <head>
        <title><xsl:value-of select="/rss/channel/title"/> (RSS Feed)</title>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <style>
          *, *::before, *::after {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          body {
            background-color: #050505;
            color: #f1f1f1;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", sans-serif;
            line-height: 1.6;
            padding: 40px 20px;
            min-height: 100vh;
          }
          .container {
            max-width: 860px;
            margin: 0 auto;
          }
          .header {
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 24px;
            padding: 32px;
            margin-bottom: 40px;
            backdrop-filter: blur(20px);
          }
          .badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 11px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.25em;
            color: #ff6b1a;
            background: rgba(255, 107, 26, 0.1);
            border: 1px solid rgba(255, 107, 26, 0.2);
            padding: 6px 14px;
            border-radius: 100px;
            margin-bottom: 16px;
          }
          h1 {
            font-size: 28px;
            font-weight: 900;
            letter-spacing: -0.03em;
            color: #ffffff;
            margin-bottom: 12px;
          }
          .description {
            font-size: 15px;
            color: rgba(255, 255, 255, 0.6);
            font-weight: 300;
            margin-bottom: 24px;
            line-height: 1.6;
          }
          .notice {
            background: rgba(255, 107, 26, 0.05);
            border-left: 3px solid #ff6b1a;
            padding: 14px 18px;
            border-radius: 8px;
            font-size: 13px;
            color: rgba(255, 255, 255, 0.8);
            margin-bottom: 24px;
          }
          .btn-group {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
          }
          .btn {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 10px 20px;
            border-radius: 100px;
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.15em;
            text-decoration: none;
            transition: all 0.2s ease;
            cursor: pointer;
            border: none;
          }
          .btn-primary {
            background: #ffffff;
            color: #000000;
          }
          .btn-primary:hover {
            background: #e5e5e5;
            transform: translateY(-1px);
          }
          .btn-secondary {
            background: rgba(255, 255, 255, 0.05);
            color: #ffffff;
            border: 1px solid rgba(255, 255, 255, 0.1);
          }
          .btn-secondary:hover {
            background: rgba(255, 255, 255, 0.1);
          }
          .posts-title {
            font-size: 18px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.2em;
            color: rgba(255, 255, 255, 0.4);
            margin-bottom: 20px;
            padding-left: 4px;
          }
          .post-card {
            background: rgba(255, 255, 255, 0.02);
            border: 1px solid rgba(255, 255, 255, 0.06);
            border-radius: 20px;
            padding: 24px;
            margin-bottom: 20px;
            transition: all 0.25s ease;
          }
          .post-card:hover {
            background: rgba(255, 255, 255, 0.04);
            border-color: rgba(255, 255, 255, 0.12);
            transform: translateY(-2px);
          }
          .post-date {
            font-size: 12px;
            color: #ff6b1a;
            font-weight: 600;
            margin-bottom: 8px;
          }
          .post-title {
            font-size: 20px;
            font-weight: 800;
            color: #ffffff;
            margin-bottom: 10px;
            line-height: 1.3;
          }
          .post-title a {
            color: #ffffff;
            text-decoration: none;
          }
          .post-title a:hover {
            color: #ff6b1a;
          }
          .post-desc {
            font-size: 14px;
            color: rgba(255, 255, 255, 0.6);
            line-height: 1.6;
            margin-bottom: 16px;
          }
          .read-more {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 12px;
            font-weight: 700;
            color: #ff6b1a;
            text-decoration: none;
            text-transform: uppercase;
            letter-spacing: 0.1em;
          }
          .read-more:hover {
            text-decoration: underline;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <span class="badge">RSS 2.0 Web Feed</span>
            <h1><xsl:value-of select="/rss/channel/title"/></h1>
            <p class="description"><xsl:value-of select="/rss/channel/description"/></p>
            
            <div class="notice">
              <strong>💡 What is this page?</strong> This is an RSS feed. Paste this page's URL into your favorite news reader app (such as Feedly, Inoreader, Apple News, or NetNewsWire) to subscribe to automatic updates when new articles are published.
            </div>

            <div class="btn-group">
              <a href="https://5araang.in/blog" class="btn btn-primary">Visit Blog Archive →</a>
              <button class="btn btn-secondary" onclick="navigator.clipboard.writeText(window.location.href); alert('RSS Feed URL copied to clipboard!');">Copy Feed URL</button>
            </div>
          </div>

          <h2 class="posts-title">Latest Articles (<xsl:value-of select="count(/rss/channel/item)"/>)</h2>

          <xsl:for-each select="/rss/channel/item">
            <div class="post-card">
              <div class="post-date"><xsl:value-of select="pubDate"/></div>
              <h3 class="post-title">
                <a target="_blank">
                  <xsl:attribute name="href">
                    <xsl:value-of select="link"/>
                  </xsl:attribute>
                  <xsl:value-of select="title"/>
                </a>
              </h3>
              <p class="post-desc"><xsl:value-of select="description"/></p>
              <a class="read-more" target="_blank">
                <xsl:attribute name="href">
                  <xsl:value-of select="link"/>
                </xsl:attribute>
                Read Full Article →
              </a>
            </div>
          </xsl:for-each>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
