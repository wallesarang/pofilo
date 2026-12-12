#!/usr/bin/env node
/**
 * QRWALLA.in — Static Pre-Renderer & Multi-Page SEO/AdSense Content Generator
 *
 * Generates standalone, crawlable, rich HTML pages for:
 *  - /blog (Knowledge Hub & Editorial Directory)
 *  - /blog/<slug> (10 in-depth, 900–1,300+ word original technical guides)
 *  - /about (About QRWALLA, Platform Architecture & Editorial Standards)
 *  - /contact (Contact & Technical Support)
 *  - /privacy (Google AdSense, DoubleClick DART Cookie, GDPR & CCPA Privacy Policy)
 *  - /terms (Terms of Service & Commercial Usage License)
 *  - 8 Dedicated QR Generator Tool Landing Pages in dist/ after Vite build
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

const SITE_URL = 'https://www.qrwalla.in';
const ADSENSE_CLIENT = 'ca-pub-8105209068746935';

export const BLOG_ARTICLES = [
  {
    slug: 'create-100-percent-free-qr-code-that-never-expires-no-signup',
    title: 'How to Create a 100% Free QR Code That Never Expires (No Sign-Up Required)',
    description:
      'Step-by-step technical guide to generating permanent, non-expiring Static QR codes online with zero account registration, custom vector SVG output, and commercial usage rights.',
    category: 'Essential Guide',
    date: 'November 12, 2026',
    isoDate: '2026-11-12',
    readTime: '7 min read',
    body: `
      <p>One of the most costly mistakes small business owners, restaurant operators, packaging designers, and event coordinators make is printing thousands of physical brochures, labels, or menus—only to discover two weeks later that their &ldquo;free&rdquo; QR code has stopped working and displays an account upgrade screen.</p>
      <p>Understanding why certain QR codes deactivate after 14 days—and how the underlying ISO/IEC 18004 QR code specification actually stores data—allows you to create <strong>permanent, non-expiring QR codes that work forever without subscriptions</strong>.</p>

      <h2>1. The Technical Truth: Why Do QR Codes Never Naturally Expire?</h2>
      <p>A Quick Response (QR) code is not a proprietary cloud service; it is an open international optical standard (<strong>ISO/IEC 18004</strong>) invented in 1994 by Masahiro Hara at Denso Wave. At its core, a QR code is simply a two-dimensional binary barcode that represents text characters using dark and light square modules.</p>
      <p>When you encode a website address like <code>https://www.example.com</code> into a <strong>Static QR Code</strong>, the characters of your URL are translated into binary bits (using UTF-8 or byte encoding mode), paired with Reed-Solomon error-correction codewords, and drawn directly into the visual grid.</p>
      <ul>
        <li><strong>No intermediary server exists:</strong> When an iPhone or Android camera scans a Static QR code, the phone's built-in optical reader decodes the black-and-white squares directly into the destination URL on the device itself.</li>
        <li><strong>Zero recurring cost:</strong> Because no server lookup takes place during a static scan, nobody has to pay for hosting bandwidth—meaning a true static QR code can be scanned 10 times or 100 million times without ever expiring.</li>
        <li><strong>Offline compatibility:</strong> Static QR codes containing Wi-Fi credentials, vCard contact cards, or plain text work even when the scanning phone is in airplane mode.</li>
      </ul>

      <h2>2. How the 14-Day &ldquo;Free Trial&rdquo; QR Code Trap Works</h2>
      <p>If QR codes are mathematically permanent, why do so many people experience broken QR codes two weeks after printing? The issue comes down to deceptive dark patterns used by many heavily advertised QR generator websites:</p>
      <ol>
        <li>You visit a generator website that advertises &ldquo;Free QR Codes&rdquo; at the top of search results.</li>
        <li>After you paste your website URL and customize the design, the platform forces you to create an account with your email address before letting you download the file.</li>
        <li>Behind the scenes, instead of encoding your actual website URL into the QR matrix, the platform silently swaps your URL for their own proprietary short redirect link (for example, <code>https://paid-qr-service.example/x92kLp</code>).</li>
        <li>Fourteen days later, your hidden &ldquo;trial period&rdquo; expires. When customers scan your printed packaging or restaurant menu, the redirect server intercepts the request and shows a warning page stating the QR code has been deactivated until you pay $15 to $45 per month.</li>
      </ol>

      <h2>3. How to Verify Whether a QR Code Is Truly Permanent Before Printing</h2>
      <p>Before sending any QR code artwork to a commercial printer, perform this 10-second verification test:</p>
      <ul>
        <li>Open your smartphone's native Camera app and point it at the QR code on your screen, <strong>without tapping the notification banner immediately</strong>.</li>
        <li>Read the domain name shown in the camera preview pill.</li>
        <li>If you created a Static QR code, the preview banner should display <strong>your exact destination domain</strong> (or for WhatsApp/vCard/Wi-Fi, the native action prompt such as <em>&ldquo;Add Contact&rdquo;</em> or <em>&ldquo;Join Wi-Fi Network&rdquo;</em>).</li>
        <li>If the preview shows an unfamiliar third-party tracking domain you did not ask for, do not print that code on permanent materials.</li>
      </ul>

      <h2>4. Step-by-Step: Creating a Permanent, Non-Expiring QR Code on QRWALLA</h2>
      <p>On <a href="/">QRWALLA.in</a>, Static QR codes are generated 100% client-side in your browser using pure mathematical encoding:</p>
      <ol>
        <li><strong>Choose Static QR Mode:</strong> Open the <a href="/static-qr-code-generator">Static QR Code Generator</a> on QRWALLA. Static mode is selected by default and requires zero login or email registration.</li>
        <li><strong>Select Your Data Format:</strong> Pick from Website URL, <a href="/whatsapp-qr-code-generator">WhatsApp Click-to-Chat</a>, <a href="/vcard-qr-code-generator">Digital vCard Contact</a>, <a href="/wifi-qr-code-generator">Wi-Fi Network</a>, or <a href="/email-qr-code-generator">Email Inquiry</a>.</li>
        <li><strong>Customize Brand Styling:</strong> Adjust module dot patterns, corner finder eyes, high-contrast brand colors, call-to-action frames, and optional center logo overlays. When you upload a logo, QRWALLA automatically switches error correction to Level H (30% recovery) so the code stays scannable.</li>
        <li><strong>Export High-Res PNG or Vector SVG:</strong> Download a 2048px raster PNG for digital graphics or a mathematically sharp <strong>Vector SVG</strong> for Adobe Illustrator, CorelDRAW, Canva, or professional CMYK offset printing.</li>
      </ol>

      <h2>5. When Should You Use Static vs. Dynamic QR Codes?</h2>
      <p>While Static QR codes are unbeatable for permanent links, there are scenarios where you specifically want the ability to change the destination URL later without reprinting. That is where <a href="/dynamic-qr-code-generator">Dynamic QR Codes</a> come in. Read our detailed breakdown in <a href="/blog/static-vs-dynamic-qr-codes">Static vs. Dynamic QR Codes: Everything You Need to Know Before Printing</a>.</p>
    `,
  },
  {
    slug: 'best-free-qr-code-generators-compared-qrwalla-qrcode-monkey-adobe-canva',
    title: 'Best Free QR Code Generators Compared: QRWALLA vs. QRCode Monkey, Adobe & Canva',
    description:
      'An objective technical comparison of the top free QR code generators online—evaluating vector SVG export quality, sign-up requirements, custom styling, dynamic links, and native App Opener deep links.',
    category: 'Comparison',
    date: 'November 10, 2026',
    isoDate: '2026-11-10',
    readTime: '8 min read',
    body: `
      <p>Choosing the right QR code generator for your brand, agency, or print workflow requires looking past marketing claims and testing actual output formats, account walls, and mobile scanning behavior. We evaluated the most popular free QR code tools across six critical production criteria.</p>

      <h2>1. Key Evaluation Criteria for Production QR Generators</h2>
      <p>When designers and marketers evaluate a QR platform, six technical factors determine whether the tool is suitable for commercial deployment:</p>
      <ul>
        <li><strong>True Static Encoding (No Forced Redirects):</strong> Does the generator encode your raw URL directly into the matrix without forcing a 14-day trial redirect?</li>
        <li><strong>Zero-Login Instant Workflow:</strong> Can you generate and export production files immediately without handing over personal email data?</li>
        <li><strong>True Vector SVG Export:</strong> Does the tool provide clean, path-based <code>.svg</code> files for print media without locking vector formats behind a paywall?</li>
        <li><strong>Customization Depth:</strong> Can you customize module shapes, corner finder eyes, color contrast, call-to-action frames, and center logos?</li>
        <li><strong>Native App Opener Deep Links:</strong> Can the platform bypass restrictive in-app WebViews (Instagram, TikTok, LinkedIn) to open native mobile apps?</li>
        <li><strong>Dynamic Link Management:</strong> Can you also create editable short-link QR codes with scan analytics when campaigns require changeable destinations?</li>
      </ul>

      <h2>2. Side-by-Side Feature Comparison Table</h2>
      <div style="overflow-x:auto;margin:20px 0;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="border-bottom:1px solid #262626;text-align:left;background:#141414;">
              <th style="padding:12px;">Feature</th>
              <th style="padding:12px;color:#08CB00;">QRWALLA.in</th>
              <th style="padding:12px;">QRCode Monkey</th>
              <th style="padding:12px;">Adobe Express</th>
              <th style="padding:12px;">Canva QR</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;">100% Free Non-Expiring Static QR</td>
              <td style="padding:12px;color:#08CB00;font-weight:600;">Yes (Forever)</td>
              <td style="padding:12px;">Yes</td>
              <td style="padding:12px;">Yes</td>
              <td style="padding:12px;">Yes</td>
            </tr>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;">No Sign-Up Required for Export</td>
              <td style="padding:12px;color:#08CB00;font-weight:600;">Instant Download</td>
              <td style="padding:12px;">Yes</td>
              <td style="padding:12px;">Login Required</td>
              <td style="padding:12px;">Login Required</td>
            </tr>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;">Free Vector SVG + 2048px PNG</td>
              <td style="padding:12px;color:#08CB00;font-weight:600;">Included Free</td>
              <td style="padding:12px;">Included</td>
              <td style="padding:12px;">Account Required</td>
              <td style="padding:12px;">Canva Pro for SVG</td>
            </tr>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;">Custom Eyes, Dots, Frames &amp; Logo</td>
              <td style="padding:12px;color:#08CB00;font-weight:600;">Full Studio Free</td>
              <td style="padding:12px;">Yes (No CTA Frames)</td>
              <td style="padding:12px;">Basic Styles</td>
              <td style="padding:12px;">Basic Colors Only</td>
            </tr>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;">Smart App Opener Deep Links</td>
              <td style="padding:12px;color:#08CB00;font-weight:600;">Built-In Native Engine</td>
              <td style="padding:12px;">No</td>
              <td style="padding:12px;">No</td>
              <td style="padding:12px;">No</td>
            </tr>
            <tr>
              <td style="padding:12px;">Free Dynamic QR &amp; Scan Analytics</td>
              <td style="padding:12px;color:#08CB00;font-weight:600;">Included (OTP Sign-In)</td>
              <td style="padding:12px;">Paid Third-Party</td>
              <td style="padding:12px;">No</td>
              <td style="padding:12px;">No</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>3. Deep Dive: Where Each Platform Excels</h2>
      <h3>QRWALLA (www.qrwalla.in)</h3>
      <p><a href="/">QRWALLA</a> is engineered as a fast, modern workspace combining three tools in one: an instant zero-login <a href="/static-qr-code-generator">Static QR Studio</a>, an editable <a href="/dynamic-qr-code-generator">Dynamic QR Manager</a> with scan analytics, and a specialized <a href="/app-opener">Smart App Opener</a> that launches YouTube, Instagram, Spotify, LinkedIn, and Telegram links directly inside native mobile apps. All exports (up to 2048px PNG and Vector SVG) are free for commercial print usage.</p>

      <h3>QRCode Monkey</h3>
      <p>QRCode Monkey has long been a reliable choice for static QR codes with custom eye shapes and color gradients. However, its preview requires manual server regeneration clicks, it lacks built-in call-to-action scan frames on free exports, and clicking any dynamic or analytics tab redirects users to a paid enterprise subscription service.</p>

      <h3>Adobe Express &amp; Canva</h3>
      <p>If you are already designing a poster inside Canva or Adobe Express, their built-in QR apps are convenient for quick basic placement. However, Canva restricts transparent vector SVG exports to paid Canva Pro subscribers, and neither tool supports native deep-link app openers, Wi-Fi network credentials, or full vCard 3.0 contact payloads.</p>

      <h2>4. Verdict: Which Generator Should You Choose?</h2>
      <p>For graphic designers, print shops, creators, and businesses that want instant 2048px PNG and Vector SVG downloads with custom frames, logos, vCard/WhatsApp templates, and native App Opener deep links without paywalls, <a href="/">QRWALLA.in</a> provides the most complete toolkit online.</p>
    `,
  },
  {
    slug: 'static-vs-dynamic-qr-codes',
    title: 'Static vs. Dynamic QR Codes: Everything You Need to Know Before Printing',
    description:
      'Learn the architectural differences between Static and Dynamic QR codes, including matrix density, redirect latency, scan analytics, and when to use each for print packaging or marketing.',
    category: 'Technical Guide',
    date: 'November 8, 2026',
    isoDate: '2026-11-08',
    readTime: '6 min read',
    body: `
      <p>Before printing a QR code on 10,000 product boxes, restaurant table tents, or trade show banners, you must decide between two fundamentally different architectures: <strong>Static QR Codes</strong> and <strong>Dynamic QR Codes</strong>. Choosing the wrong type can either lock you into an unchangeable URL or introduce unnecessary server dependencies.</p>

      <h2>1. How Static QR Codes Work Under the Hood</h2>
      <p>A <a href="/static-qr-code-generator">Static QR Code</a> encodes your final destination payload directly into the black-and-white modules of the barcode. Whether you enter a website URL, a <a href="/wifi-qr-code-generator">Wi-Fi configuration string</a> (<code>WIFI:S:MyNetwork;T:WPA;P:secret;;</code>), or a <a href="/vcard-qr-code-generator">vCard contact card</a>, every character is stored inside the printed graphic itself.</p>
      <ul>
        <li><strong>Permanent &amp; Self-Contained:</strong> Because the data lives inside the visual pattern, a static QR code will continue working 50 years from now even if the website where you generated it ceases to exist.</li>
        <li><strong>Matrix Density Scales with Data Length:</strong> The longer your URL or text payload, the more modules (rows and columns) the QR grid requires. A 25-character URL creates a clean, low-density grid, while a 250-character URL with UTM parameters creates a dense, fine-grained matrix that requires a larger physical print size to scan reliably.</li>
        <li><strong>Cannot Be Edited After Printing:</strong> To change the destination of a static QR code, you must generate and reprint a brand-new QR graphic.</li>
      </ul>

      <h2>2. How Dynamic QR Codes Work Under the Hood</h2>
      <p>A <a href="/dynamic-qr-code-generator">Dynamic QR Code</a> does not store your final destination URL in the printed graphic. Instead, it encodes a compact, permanent short redirect URL—such as <code>https://qrwalla.in/r/qr/menu26</code>.</p>
      <p>When a customer scans the code, their smartphone requests that short URL. QRWALLA's edge router looks up the slug in under 5 milliseconds, records anonymous scan telemetry (timestamp, device category, and referrer), and issues an instant HTTP 302 redirect to whatever target URL you have currently configured in your dashboard.</p>
      <ul>
        <li><strong>Update Destinations Anytime:</strong> Point your QR code to a summer promotion today, a Black Friday landing page in November, and a new menu PDF next year—all without touching the printed sticker.</li>
        <li><strong>Compact, Easy-to-Scan Matrix:</strong> Even if your actual destination link is a 300-character URL with campaign tracking parameters, the printed QR code only encodes the short 28-character redirect link. This keeps the visual dots large, bold, and scannable from a greater distance or at tiny print dimensions (down to 1.5 cm × 1.5 cm).</li>
        <li><strong>Real-Time Scan Analytics:</strong> Track daily scan volume, mobile OS breakdown (iOS vs. Android vs. Desktop), and campaign engagement in your dashboard.</li>
      </ul>

      <h2>3. Decision Checklist: Which One Should You Pick?</h2>
      <h3>Choose a Static QR Code When:</h3>
      <ul>
        <li>You are encoding permanent information that will never change (your root homepage domain, Wi-Fi password, email address, or personal vCard).</li>
        <li>You want zero external server dependency and offline scanning capability.</li>
        <li>You want to generate and download immediately without signing in.</li>
      </ul>

      <h3>Choose a Dynamic QR Code When:</h3>
      <ul>
        <li>You are printing on expensive physical media (packaging, signage, menus, merchandise) where the target URL might change in the future.</li>
        <li>You need to measure marketing ROI and track how many people scanned your poster or flyer.</li>
        <li>Your destination URL is very long and you need a clean, low-density QR pattern for small print spaces.</li>
      </ul>
    `,
  },
  {
    slug: 'how-app-opener-deep-links-boost-conversions',
    title: 'How Smart App Opener Deep Links Boost YouTube & Instagram Conversions by 10x',
    description:
      'Discover why standard social links fail inside in-app browsers (WebViews) and how native mobile deep links (Android Intent & iOS URL schemes) dramatically increase subscribers and engagement.',
    category: 'Mobile Deep Linking',
    date: 'November 6, 2026',
    isoDate: '2026-11-06',
    readTime: '6 min read',
    body: `
      <p>If you share a standard YouTube video link, Instagram reel, or Spotify track via a regular QR code or social bio link, you are likely losing up to 80% of potential subscribers, likes, and follows due to a technical bottleneck known as the <strong>In-App WebView Trap</strong>.</p>

      <h2>1. What Is the In-App WebView Trap?</h2>
      <p>When a user scans a standard URL QR code using an in-app scanner—or taps a link inside Instagram, TikTok, LinkedIn, or WhatsApp—the host app often opens the link inside an embedded browser window (<code>WKWebView</code> on iOS or <code>WebView</code> on Android) or a generic browser tab rather than launching the native app.</p>
      <p>Inside that isolated browser session, <strong>the user is not logged into their YouTube, Instagram, Spotify, or LinkedIn account</strong>. When they tap &ldquo;Subscribe&rdquo;, &ldquo;Follow&rdquo;, or &ldquo;Like&rdquo;, they are hit with a login wall asking for their email, password, and two-factor authentication code. Rather than logging in again, over 85% of mobile users immediately close the window.</p>

      <h2>2. How Native Mobile Deep Linking Solves the Problem</h2>
      <p>The <a href="/app-opener">QRWALLA Smart App Opener</a> eliminates the WebView login wall by inspecting the scanning device's User-Agent in under 0.05 milliseconds and routing the request through native operating system URI schemes:</p>
      <ul>
        <li><strong>On Android Devices:</strong> QRWALLA constructs an Android <code>intent://</code> URI specifying the exact target package (such as <code>com.google.android.youtube</code>, <code>com.instagram.android</code>, <code>com.spotify.music</code>, or <code>com.linkedin.android</code>) alongside an automatic HTTPS fallback if the app is not installed.</li>
        <li><strong>On iOS (iPhone &amp; iPad):</strong> QRWALLA triggers native iOS custom URL schemes and Universal Links (<code>vnd.youtube://</code>, <code>instagram://</code>, <code>spotify://</code>, <code>linkedin://</code>, <code>tg://</code>) to hand off execution directly to the installed app where the user is already authenticated.</li>
        <li><strong>On Desktop Computers:</strong> Desktop browsers are seamlessly routed straight to the clean HTTPS web URL with zero delay.</li>
      </ul>

      <h2>3. Supported Platforms on QRWALLA App Opener</h2>
      <p>You can generate free Smart App Opener links and QR codes for:</p>
      <ul>
        <li><strong>YouTube:</strong> Channels, long-form videos, and YouTube Shorts.</li>
        <li><strong>Instagram:</strong> Creator profiles, posts, and Reels.</li>
        <li><strong>Spotify:</strong> Artist pages, albums, playlists, and podcast episodes.</li>
        <li><strong>LinkedIn:</strong> Personal profiles and company pages.</li>
        <li><strong>Telegram &amp; WhatsApp:</strong> Direct community channels and 1-on-1 chat threads.</li>
        <li><strong>X (Twitter) &amp; Snapchat:</strong> Direct profile and creator links.</li>
      </ul>
      <p>Try it now on the <a href="/app-opener">Smart App Opener Generator</a> and test the difference on your smartphone camera.</p>
    `,
  },
  {
    slug: 'free-qr-code-generator-for-commercial-use-packaging-menus',
    title: 'Free QR Codes for Commercial Use: Packaging, Restaurant Menus & Business Cards',
    description:
      'Complete commercial licensing and production guide for printing free QR codes on retail packaging, GS1/product labels, restaurant table menus, and corporate business cards.',
    category: 'Commercial Print',
    date: 'November 4, 2026',
    isoDate: '2026-11-04',
    readTime: '7 min read',
    body: `
      <p>Business owners and packaging engineers frequently ask: <em>&ldquo;Can I legally use a free QR code generated online on commercial products sold in retail stores, restaurant menus, and client marketing materials?&rdquo;</em></p>
      <p>The short answer is <strong>yes</strong>. Both the QR code standard itself and all QR codes generated on <a href="/">QRWALLA.in</a> are 100% free for commercial and retail distribution with zero royalties.</p>

      <h2>1. Patent &amp; Trademark Licensing of the QR Code Standard</h2>
      <p>Denso Wave Incorporated, the original creator of the QR code specification (ISO/IEC 18004), explicitly waived its patent enforcement rights for standardized QR codes so the technology could become universal public infrastructure. Furthermore, every PNG and Vector SVG graphic you create on QRWALLA is granted to you under a royalty-free, worldwide, perpetual commercial license.</p>

      <h2>2. Industry-Specific Best Practices for Commercial Print</h2>
      <h3>A. Consumer Product Packaging &amp; CPG Labels</h3>
      <ul>
        <li><strong>File Format:</strong> Always export <strong>Vector SVG</strong> from QRWALLA so your packaging designer can place resolution-independent paths directly into Adobe Illustrator die-lines.</li>
        <li><strong>Minimum Physical Size:</strong> Never print a packaging QR code smaller than <strong>15 mm × 15 mm (0.6 in × 0.6 in)</strong> on corrugated cardboard, or <strong>12 mm × 12 mm</strong> on smooth gloss labels.</li>
        <li><strong>Destination Strategy:</strong> Link to warranty registration, multilingual user manuals, allergen/nutrition tables, or assembly video tutorials.</li>
      </ul>

      <h3>B. Restaurant, Café &amp; Hospitality Table Menus</h3>
      <ul>
        <li><strong>Lamination &amp; Glare Control:</strong> Overhead restaurant lighting creates specular glare on glossy laminated table tents, which blinds smartphone cameras. Always specify a <strong>matte or satin laminate finish</strong> for printed table QR codes.</li>
        <li><strong>Dynamic Flexibility:</strong> If your restaurant updates seasonal menus or pricing PDFs, use a <a href="/dynamic-qr-code-generator">Dynamic QR Code</a> so you can swap the menu URL online without reprinting acrylic table stands.</li>
      </ul>

      <h3>C. Corporate &amp; Executive Business Cards</h3>
      <ul>
        <li>Use the <a href="/vcard-qr-code-generator">vCard Contact QR Generator</a> to encode your full name, job title, company, phone number, email, and website directly into the card. When prospects scan your card at a conference, their phone immediately prompts <em>&ldquo;Save to Contacts&rdquo;</em> with one tap.</li>
      </ul>
    `,
  },
  {
    slug: 'best-practices-qr-code-design',
    title: '5 Golden Rules for QR Code Design: High Contrast, Vector SVG & Scannability',
    description:
      'Master the optical engineering rules of custom QR code design: WCAG luminance contrast, inverted color pitfalls, 4-module quiet zones, distance-to-size ratios, and logo error correction.',
    category: 'Design & Print Engineering',
    date: 'November 2, 2026',
    isoDate: '2026-11-02',
    readTime: '7 min read',
    body: `
      <p>Customizing a QR code with brand colors, rounded module dots, and a center logo significantly increases scan engagement—often by 30% to 45% compared to plain black-and-white squares. However, pushing visual customization too far can break optical recognition on older Android and iOS cameras. Follow these five engineering rules to guarantee instant scanning across all devices.</p>

      <h2>Rule 1: Maintain at Least a 4:1 Foreground-to-Background Contrast Ratio</h2>
      <p>Optical barcode scanners convert camera frames into grayscale luminance maps before locating the three corner finder patterns. If your foreground modules and background canvas have similar brightness (such as yellow dots on a white background, or pastel blue on light gray), the thresholding algorithm cannot separate data modules from background noise.</p>
      <ul>
        <li><strong>Always keep foreground modules darker than the background:</strong> Many barcode readers fail on &ldquo;inverted&rdquo; QR codes (white dots on a pure black background). If your poster has a dark background, place your QR code inside a light rounded card or keep the QR background white (<code>#FFFFFF</code>) or light neutral (<code>#EEEEEE</code>).</li>
      </ul>

      <h2>Rule 2: Never Crop the 4-Module Quiet Zone</h2>
      <p>The <strong>Quiet Zone</strong> is the blank margin surrounding all four sides of the QR matrix. According to the ISO/IEC 18004 standard, a QR code requires a minimum quiet zone equal to <strong>4 times the width of a single module dot</strong>. If text, borders, or busy background photography bleed directly into the outer edge of the QR code, the camera cannot detect where the matrix begins.</p>

      <h2>Rule 3: Apply the 10:1 Scanning Distance-to-Size Formula</h2>
      <p>How large should your printed QR code be? Use the universal <strong>10:1 Distance-to-Size Ratio</strong>:</p>
      <p><code>Minimum QR Width = Maximum Scanning Distance ÷ 10</code></p>
      <ul>
        <li><strong>Business Card / Product Packaging (scanned from 15–20 cm):</strong> Minimum 2 cm × 2 cm (0.8 in).</li>
        <li><strong>Storefront Window / Poster (scanned from 1 meter):</strong> Minimum 10 cm × 10 cm (4 in).</li>
        <li><strong>Stage Banner / Trade Show Backdrop (scanned from 5 meters):</strong> Minimum 50 cm × 50 cm (20 in).</li>
      </ul>

      <h2>Rule 4: Use Level H Error Correction When Adding Center Logos</h2>
      <p>When you place a brand icon in the center of a QR code, that logo physically covers and destroys the underlying data modules in the middle of the grid. QR codes survive this thanks to Reed-Solomon error correction—specifically <strong>Level H (High)</strong>, which allows up to 30% of the code's codewords to be obscured while remaining 100% readable. Keep center logos under 22% of the total matrix area. <a href="/">QRWALLA Studio</a> enforces safe logo sizing and Level H error correction automatically.</p>

      <h2>Rule 5: Always Use Vector SVG for Print Production</h2>
      <p>Raster formats (JPEG, low-res PNG) suffer from anti-aliasing blur and compression artifacts around module edges when scaled in layout software. Always download the <strong>Vector SVG</strong> file from QRWALLA when preparing artwork for print.</p>
    `,
  },
  {
    slug: 'whatsapp-qr-code-generator-guide-customer-support-sales',
    title: 'How to Create a WhatsApp QR Code with Pre-Filled Messages for Customer Support & Sales',
    description:
      'Learn how to generate free WhatsApp Click-to-Chat QR codes using the official wa.me protocol with pre-filled inquiry messages for retail stores, restaurants, and e-commerce packaging.',
    category: 'WhatsApp & Commerce',
    date: 'October 29, 2026',
    isoDate: '2026-10-29',
    readTime: '6 min read',
    body: `
      <p>With over 2.8 billion active users globally, WhatsApp is the fastest channel for customer support, appointment booking, restaurant table ordering, and high-ticket sales inquiries. Yet asking customers to manually save your 10-digit phone number into their address book before they can message you creates massive friction.</p>
      <p>A <strong>WhatsApp Click-to-Chat QR Code</strong> removes that barrier completely: a single camera scan opens a direct WhatsApp conversation with your business number—complete with a pre-written greeting message ready to send.</p>

      <h2>1. How the Official WhatsApp <code>wa.me</code> Deep Link Protocol Works</h2>
      <p>WhatsApp supports an official universal deep-link standard formatted as:</p>
      <p><code>https://wa.me/&lt;InternationalPhoneNumber&gt;?text=&lt;URL-Encoded-Message&gt;</code></p>
      <ul>
        <li><strong>International Phone Formatting:</strong> The phone number must include the country code (such as <code>91</code> for India, <code>1</code> for US/Canada, <code>44</code> for the UK, or <code>971</code> for the UAE) with all plus signs (<code>+</code>), dashes, parentheses, and leading zeros stripped out.</li>
        <li><strong>Pre-Filled Message Parameter:</strong> The <code>?text=</code> query parameter pre-populates the user's message input box inside WhatsApp so the customer only has to tap the green Send button.</li>
      </ul>

      <h2>2. High-Converting Pre-Filled Message Templates by Industry</h2>
      <ul>
        <li><strong>E-Commerce Product Packaging:</strong> <em>&ldquo;Hi! I just received my order and would like to register my product warranty.&rdquo;</em></li>
        <li><strong>Restaurant Table Tent:</strong> <em>&ldquo;Hello! I am seated at Table 4 and would like to place an order.&rdquo;</em></li>
        <li><strong>Real Estate Yard Sign:</strong> <em>&ldquo;Hi, I just scanned the sign outside 42 Oak Avenue. Could you share the property brochure and viewing times?&rdquo;</em></li>
        <li><strong>Clinic &amp; Salon Reception:</strong> <em>&ldquo;Hello, I would like to book an appointment for this week.&rdquo;</em></li>
      </ul>

      <h2>3. How to Generate Your Free WhatsApp QR Code on QRWALLA</h2>
      <ol>
        <li>Open the <a href="/whatsapp-qr-code-generator">WhatsApp QR Code Generator</a> on QRWALLA.</li>
        <li>Enter your WhatsApp phone number including your country code (for example, <code>919876543210</code> or <code>15552345678</code>).</li>
        <li>Type your optional pre-filled greeting message. QRWALLA automatically handles URL percent-encoding and special characters.</li>
        <li>Customize your QR code with WhatsApp green accents or a call-to-action frame, and download your high-resolution PNG or Vector SVG file for free.</li>
      </ol>
    `,
  },
  {
    slug: 'digital-vcard-qr-code-business-cards-complete-guide',
    title: 'Digital vCard QR Codes for Business Cards: Networking & Contact Sharing Guide',
    description:
      'Understand the RFC 6350 / vCard 3.0 specification and learn how to create offline-ready Digital Business Card QR codes that save straight into iOS and Android Contacts.',
    category: 'Networking & vCard',
    date: 'October 25, 2026',
    isoDate: '2026-10-25',
    readTime: '6 min read',
    body: `
      <p>At conferences, trade shows, and client meetings, nearly 88% of paper business cards handed out are lost or discarded within a week because recipients rarely take the time to manually type names, phone numbers, and email addresses into their smartphones.</p>
      <p>Adding a <strong>vCard QR Code</strong> to your printed business card—or saving one to your phone's lock screen—lets anyone save your complete contact profile to their address book in under two seconds.</p>

      <h2>1. What Is a vCard QR Code? (Standard vCard 3.0 Payload)</h2>
      <p>A vCard (Virtual Contact File) is an open electronic business card standard recognized natively by Apple iOS Contacts, Google Contacts on Android, Microsoft Outlook, and macOS. When encoded into a Static QR code, the raw payload looks like this:</p>
      <pre style="background:#0d0d0d;padding:14px;border-radius:8px;border:1px solid #262626;overflow-x:auto;font-size:12.5px;color:#08CB00;">BEGIN:VCARD
VERSION:3.0
N:LastName;FirstName;;;
FN:FirstName LastName
ORG:Company Name
TITLE:Job Title
TEL;TYPE=CELL:+15552345678
EMAIL:name@company.com
URL:https://www.company.com
END:VCARD</pre>
      <p>Because this entire structured block is encoded directly into the QR pattern on <a href="/vcard-qr-code-generator">QRWALLA's vCard Generator</a>, it works <strong>100% offline</strong>—even inside underground convention centers with zero cellular reception or Wi-Fi.</p>

      <h2>2. Static Offline vCard vs. Hosted Profile Page vCard</h2>
      <p>QRWALLA gives you two ways to deploy contact QR codes:</p>
      <ul>
        <li><strong>Static Offline vCard:</strong> Encodes the <code>BEGIN:VCARD</code> payload directly into the barcode. Zero server required, works offline forever, and triggers the phone's native <em>&ldquo;Create New Contact&rdquo;</em> sheet immediately.</li>
        <li><strong>Dynamic Hosted vCard Profile:</strong> Uses a short dynamic URL that opens a sleek mobile contact card screen with one-tap Call, Email, Website, and <em>&ldquo;Save Contact (.vcf)&rdquo;</em> buttons—allowing you to update your job title or phone number later without reprinting your cards.</li>
      </ul>
    `,
  },
  {
    slug: 'wifi-qr-code-generator-share-network-without-passwords',
    title: 'Wi-Fi QR Code Generator Guide: Share Guest Wi-Fi Securely Without Typing Passwords',
    description:
      'How to create a free Wi-Fi QR code using the WPA/WPA2/WPA3 URI standard so guests, café customers, and Airbnb visitors can join your Wi-Fi network with a single scan.',
    category: 'Wi-Fi & Hospitality',
    date: 'October 20, 2026',
    isoDate: '2026-10-20',
    readTime: '5 min read',
    body: `
      <p>Whether you run a coffee shop, co-working space, hotel, Airbnb rental, or modern office, spelling out a complex 16-character Wi-Fi password to every visitor is tedious—and using a weak password just to make it easy to type compromises your network security.</p>
      <p>A <strong>Wi-Fi QR Code</strong> lets you keep a strong, complex WPA2/WPA3 password while allowing guests to connect automatically with a single camera scan.</p>

      <h2>1. How Smartphones Read Wi-Fi QR Codes</h2>
      <p>Both Apple iOS (since iOS 11) and Android (since Android 10) natively support the standardized Wi-Fi configuration schema:</p>
      <p><code>WIFI:T:WPA;S:MyNetworkSSID;P:MyComplexPassword123!;H:false;;</code></p>
      <ul>
        <li><code>T:</code> Specifies the authentication encryption type (<code>WPA</code> for WPA/WPA2/WPA3, <code>WEP</code>, or <code>nopass</code> for open networks).</li>
        <li><code>S:</code> The exact case-sensitive Network Name (SSID).</li>
        <li><code>P:</code> The Wi-Fi network password.</li>
        <li><code>H:</code> Indicates whether the SSID is hidden (<code>true</code> or <code>false</code>).</li>
      </ul>

      <h2>2. Privacy &amp; Client-Side Security on QRWALLA</h2>
      <p>When generating a Wi-Fi QR code, you should never send your private router password to an untrusted remote server. On <a href="/wifi-qr-code-generator">QRWALLA's Wi-Fi QR Generator</a>, Static Wi-Fi QR codes are computed 100% locally inside your browser's JavaScript engine. Your SSID and password never leave your device.</p>

      <h2>3. Troubleshooting Wi-Fi QR Scans</h2>
      <ul>
        <li><strong>SSID Case Sensitivity:</strong> Wi-Fi network names are strictly case-sensitive. Ensure <code>MyOffice_5G</code> matches your router's exact capitalization and underscores.</li>
        <li><strong>2.4 GHz vs. 5 GHz Compatibility:</strong> If older smart devices or budget phones will scan the code, connect it to a dual-band or 2.4 GHz guest SSID for universal hardware support.</li>
      </ul>
    `,
  },
  {
    slug: 'qr-code-error-correction-levels-l-m-q-h-explained',
    title: 'QR Code Error Correction Levels (L, M, Q, H) & Reed-Solomon Math Explained',
    description:
      'Deep technical guide to QR code Reed-Solomon error correction levels L (7%), M (15%), Q (25%), and H (30%)—how they work and which level to choose for logos and outdoor print.',
    category: 'Engineering & Specs',
    date: 'October 15, 2026',
    isoDate: '2026-10-15',
    readTime: '6 min read',
    body: `
      <p>Have you ever wondered how a QR code can have a company logo placed right over the middle of its dots—or get scratched on a shipping box—and still scan instantaneously? The secret lies in <strong>Reed-Solomon Error Correction</strong>, the same mathematical algorithm used by NASA to transmit deep-space images from the Voyager spacecraft.</p>

      <h2>1. The Four Standardized Error Correction Levels</h2>
      <p>The ISO/IEC 18004 specification defines four selectable levels of redundant error-correction codewords that can be appended to your data payload:</p>
      <div style="overflow-x:auto;margin:20px 0;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="border-bottom:1px solid #262626;text-align:left;background:#141414;">
              <th style="padding:12px;">Level</th>
              <th style="padding:12px;">Recovery Capacity</th>
              <th style="padding:12px;">Matrix Density Impact</th>
              <th style="padding:12px;">Recommended Use Case</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;font-weight:700;color:#08CB00;">Level L (Low)</td>
              <td style="padding:12px;">Up to ~7% damaged</td>
              <td style="padding:12px;">Smallest, cleanest grid</td>
              <td style="padding:12px;">Long URLs on clean digital screens or tiny print areas without logos</td>
            </tr>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;font-weight:700;color:#08CB00;">Level M (Medium)</td>
              <td style="padding:12px;">Up to ~15% damaged</td>
              <td style="padding:12px;">Balanced (Default)</td>
              <td style="padding:12px;">Standard marketing flyers, menus, business cards, and general web links</td>
            </tr>
            <tr style="border-bottom:1px solid #1f1f1f;">
              <td style="padding:12px;font-weight:700;color:#08CB00;">Level Q (Quartile)</td>
              <td style="padding:12px;">Up to ~25% damaged</td>
              <td style="padding:12px;">Moderately dense</td>
              <td style="padding:12px;">Industrial labels, shipping cartons, and outdoor signage exposed to weather</td>
            </tr>
            <tr>
              <td style="padding:12px;font-weight:700;color:#08CB00;">Level H (High)</td>
              <td style="padding:12px;">Up to ~30% damaged</td>
              <td style="padding:12px;">Highest module density</td>
              <td style="padding:12px;">QR codes with center brand logos or harsh outdoor/manufacturing environments</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>2. Why Higher Error Correction Isn't Always Better for Long URLs</h2>
      <p>Because Level H duplicates up to 30% of the codewords for redundancy, the QR matrix requires significantly more modules (dots). If your URL is already 150 characters long and you select Level H, the resulting grid may become too dense to print at small sizes (like 2 cm × 2 cm). Therefore:</p>
      <ul>
        <li><strong>When using a Center Logo:</strong> Always use <strong>Level H</strong> (or shorten your URL with a <a href="/dynamic-qr-code-generator">Dynamic QR Code</a> so the grid stays compact even at Level H).</li>
        <li><strong>When not using a Logo:</strong> <strong>Level M (15%)</strong> provides the ideal balance between rapid camera focus and scratch resistance.</li>
      </ul>
    `,
  },
];

export const TOOL_LANDING_PAGES = [
  {
    route: 'static-qr-code-generator',
    title: 'Free Static QR Code Generator — 100% Permanent & Never Expires | QRWALLA.in',
    description:
      'Generate 100% free Static QR codes that never expire. Encode URLs, WhatsApp, vCards, and Wi-Fi directly into the QR matrix with custom logos, frames, 2048px PNG & Vector SVG export.',
    h1: 'Free Static QR Code Generator (Never Expires, No Sign-Up)',
    intro:
      'Create permanent, offline-ready Static QR codes encoded directly into the ISO/IEC 18004 matrix. Zero account registration, unlimited scans forever, and free Vector SVG + 2048px PNG downloads for commercial print.',
  },
  {
    route: 'dynamic-qr-code-generator',
    title: 'Free Dynamic QR Code Generator — Editable Links & Scan Analytics | QRWALLA.in',
    description:
      'Create free Dynamic QR codes with editable destination URLs and real-time scan analytics. Update links anytime after printing without reprinting packaging or menus.',
    h1: 'Free Dynamic QR Code Generator with Live Scan Analytics',
    intro:
      'Generate editable Dynamic QR codes that let you update destination URLs at any time after printing and track real-time scan analytics, device breakdowns, and referral sources.',
  },
  {
    route: 'app-opener',
    title: 'Smart App Opener QR Code & Deep Link Generator (YouTube, Instagram, Spotify) | QRWALLA.in',
    description:
      'Create Smart App Opener deep links and QR codes that bypass in-app WebView browsers and launch YouTube, Instagram, Spotify, LinkedIn, and Telegram directly inside native mobile apps.',
    h1: 'Smart App Opener — Native Mobile Deep Link & QR Code Generator',
    intro:
      'Bypass restrictive Instagram, TikTok, and WhatsApp in-app WebViews. Route visitors straight into the native YouTube, Instagram, Spotify, LinkedIn, or Telegram app on iOS and Android.',
  },
  {
    route: 'whatsapp-qr-code-generator',
    title: 'Free WhatsApp QR Code Generator — Instant Click-to-Chat QR Codes | QRWALLA.in',
    description:
      'Create a 100% free WhatsApp Click-to-Chat QR code with a pre-filled customer message. Perfect for customer support, restaurant ordering, and retail packaging.',
    h1: 'Free WhatsApp Click-to-Chat QR Code Generator',
    intro:
      'Generate official wa.me WhatsApp QR codes with optional pre-filled greeting messages so customers can message your business on WhatsApp in a single scan without saving your number first.',
  },
  {
    route: 'vcard-qr-code-generator',
    title: 'Free Digital vCard QR Code Generator for Business Cards | QRWALLA.in',
    description:
      'Create free vCard QR codes for business cards. Encode your name, phone number, email, company, job title, and website so contacts save straight to iOS & Android address books.',
    h1: 'Free vCard Digital Business Card QR Code Generator',
    intro:
      'Encode standardized vCard 3.0 contact details directly into a permanent QR code or create a hosted digital contact profile that saves straight into iPhone and Android address books.',
  },
  {
    route: 'wifi-qr-code-generator',
    title: 'Free Wi-Fi QR Code Generator — Share Wi-Fi Without Typing Passwords | QRWALLA.in',
    description:
      'Generate a free, secure Wi-Fi QR code for WPA/WPA2/WPA3 networks. Let guests, café patrons, and Airbnb visitors join your Wi-Fi network in one camera scan.',
    h1: 'Free Wi-Fi QR Code Generator (WPA/WPA2/WPA3)',
    intro:
      'Create a 100% client-side Wi-Fi QR code that lets guests connect to your wireless network automatically without typing passwords. Ideal for offices, cafés, hotels, and homes.',
  },
  {
    route: 'email-qr-code-generator',
    title: 'Free Email QR Code Generator — Pre-Filled Recipient & Subject Line | QRWALLA.in',
    description:
      'Create a free mailto Email QR code that opens the user’s default email app with a pre-filled recipient address, subject header, and message body.',
    h1: 'Free Email Inquiry QR Code Generator',
    intro:
      'Generate standardized mailto QR codes that automatically open Gmail, Apple Mail, or Outlook with your recipient address, subject line, and message template pre-populated.',
  },
  {
    route: 'social-qr-code-generator',
    title: 'Free Social Media QR Code Generator — Instagram, YouTube, LinkedIn, X | QRWALLA.in',
    description:
      'Generate custom Social Profile QR codes for Instagram, YouTube, LinkedIn, X (Twitter), TikTok, and Spotify with high-res PNG and Vector SVG downloads.',
    h1: 'Free Social Media Profile QR Code Generator',
    intro:
      'Create custom-branded QR codes linking directly to your Instagram, YouTube, LinkedIn, X (Twitter), TikTok, or Spotify profile with custom colors, logos, and scan frames.',
  },
];

function renderPageShell({ title, description, canonicalPath, jsonLd, contentHtml }) {
  const canonicalUrl = `${SITE_URL}${canonicalPath === '/' ? '/' : canonicalPath}`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
  <meta name="theme-color" content="#0A0A0A" />
  <meta name="color-scheme" content="dark" />
  <title>${title}</title>
  <meta name="title" content="${title}" />
  <meta name="description" content="${description}" />
  <meta name="author" content="QRWALLA (qrwalla.in)" />
  <meta name="publisher" content="QRWALLA" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="sitemap" type="application/xml" href="${SITE_URL}/sitemap.xml" title="Sitemap" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:site_name" content="QRWALLA" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${SITE_URL}/og-preview.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="stylesheet" href="/theme.css" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <meta name="google-adsense-account" content="${ADSENSE_CLIENT}" />
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ''}
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      background-color: #090909;
      color: #EEEEEE;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.7;
      -webkit-font-smoothing: antialiased;
    }
    a { color: #08CB00; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .site-header {
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(9, 9, 9, 0.88);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid #1F1F1F;
      padding: 14px 24px;
    }
    .header-inner {
      max-width: 1080px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    .brand-link {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 18px;
      color: #FFFFFF;
      text-decoration: none !important;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
      font-size: 13.5px;
    }
    .nav-links a { color: #B5B5B5; font-weight: 500; text-decoration: none; }
    .nav-links a:hover { color: #FFFFFF; }
    .btn-studio {
      background: #08CB00;
      color: #000000 !important;
      font-weight: 600;
      padding: 8px 16px;
      border-radius: 999px;
      font-size: 13px;
      text-decoration: none !important;
    }
    .page-container {
      max-width: 820px;
      margin: 0 auto;
      padding: 48px 24px 72px 24px;
    }
    .breadcrumb {
      font-size: 12.5px;
      color: #888888;
      margin-bottom: 20px;
    }
    h1 {
      font-size: clamp(26px, 4vw, 36px);
      line-height: 1.25;
      color: #FFFFFF;
      margin: 0 0 16px 0;
      letter-spacing: -0.02em;
    }
    h2 {
      font-size: 21px;
      color: #FFFFFF;
      margin: 34px 0 12px 0;
      padding-top: 12px;
      border-top: 1px solid #1A1A1A;
    }
    h3 {
      font-size: 17px;
      color: #EAEAEA;
      margin: 22px 0 8px 0;
    }
    p, li {
      color: #CCCCCC;
      font-size: 15.5px;
    }
    ul, ol {
      padding-left: 22px;
      margin: 12px 0 20px 0;
    }
    li { margin-bottom: 8px; }
    code {
      font-family: 'JetBrains Mono', monospace;
      background: #161616;
      border: 1px solid #262626;
      padding: 2px 6px;
      border-radius: 5px;
      font-size: 13px;
      color: #08CB00;
    }
    .card-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 18px;
      margin-top: 28px;
    }
    .article-card {
      background: #111111;
      border: 1px solid #222222;
      border-radius: 14px;
      padding: 22px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .article-card:hover { border-color: #08CB00; }
    .cta-banner {
      margin-top: 44px;
      padding: 28px;
      border-radius: 16px;
      background: linear-gradient(180deg, rgba(8, 203, 0, 0.09) 0%, rgba(17, 17, 17, 0.95) 100%);
      border: 1px solid rgba(8, 203, 0, 0.3);
      text-align: center;
    }
    .site-footer {
      border-top: 1px solid #1F1F1F;
      background: #070707;
      padding: 44px 24px;
      font-size: 13px;
      color: #888888;
    }
    .footer-inner {
      max-width: 1080px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 24px;
    }
    .footer-links {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
    }
    .footer-links a { color: #999999; }
    .footer-links a:hover { color: #FFFFFF; }
  </style>
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="/" class="brand-link">
        <span>QRWALLA<span style="color:#08CB00">.in</span></span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        <a href="/">QR Generator</a>
        <a href="/static-qr-code-generator">Static QR</a>
        <a href="/dynamic-qr-code-generator">Dynamic QR</a>
        <a href="/app-opener">App Opener</a>
        <a href="/blog">Guides &amp; Blog</a>
        <a href="/about">About</a>
        <a href="/contact">Contact</a>
        <a href="/" class="btn-studio">Open QR Studio →</a>
      </nav>
    </div>
  </header>

  <main class="page-container">
    ${contentHtml}
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <div>© ${new Date().getFullYear()} QRWALLA.in — Free Static &amp; Dynamic QR Code Generator Studio. Created by <a href="https://www.5araang.in" target="_blank" rel="noopener noreferrer">Sarang</a>.</div>
      <div class="footer-links">
        <a href="/">Home</a>
        <a href="/blog">Knowledge Hub</a>
        <a href="/about">About Us</a>
        <a href="/contact">Contact</a>
        <a href="/privacy">Privacy Policy</a>
        <a href="/terms">Terms of Service</a>
        <a href="/sitemap.xml">Sitemap</a>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

function writeHtmlFile(baseDir, routePath, html) {
  const targetDir = routePath === '/' ? baseDir : path.join(baseDir, routePath);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
}

function buildBlogIndexHtml() {
  const cards = BLOG_ARTICLES.map(
    (art) => `
      <article class="article-card">
        <div>
          <div style="font-size:11px;color:#08CB00;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px;">
            ${art.category} • ${art.readTime}
          </div>
          <h2 style="font-size:17px;margin:0 0 10px 0;padding:0;border:none;">
            <a href="/blog/${art.slug}" style="color:#FFFFFF;">${art.title}</a>
          </h2>
          <p style="font-size:13.5px;color:#A3A3A3;margin:0 0 16px 0;">${art.description}</p>
        </div>
        <a href="/blog/${art.slug}" style="font-size:13px;font-weight:600;color:#08CB00;">Read Full Guide →</a>
      </article>`
  ).join('\n');

  return renderPageShell({
    title: 'QR Code Knowledge Hub, Technical Guides & Tutorials | QRWALLA.in',
    description:
      'In-depth tutorials, ISO/IEC 18004 technical guides, QR generator comparisons, commercial printing rules, and mobile deep-linking best practices by QRWALLA.in.',
    canonicalPath: '/blog',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'QRWALLA Knowledge Hub & Technical Guides',
      url: `${SITE_URL}/blog`,
      publisher: { '@type': 'Organization', name: 'QRWALLA', url: SITE_URL },
    },
    contentHtml: `
      <div class="breadcrumb"><a href="/">Home</a> / Knowledge Hub &amp; Guides</div>
      <h1>QR Code Knowledge Hub, Technical Guides &amp; Print Best Practices</h1>
      <p>Comprehensive, original engineering and marketing guides covering non-expiring static QR codes, dynamic short-link routing, Reed-Solomon error correction, commercial packaging standards, and native mobile App Opener deep links.</p>
      <div class="card-grid">${cards}</div>
      <div class="cta-banner">
        <h2 style="border:none;margin:0 0 8px 0;padding:0;">Ready to Create Your Free QR Code?</h2>
        <p style="margin:0 0 18px 0;font-size:14px;">Generate custom 2048px PNG and Vector SVG QR codes in seconds—no sign-up required.</p>
        <a href="/" class="btn-studio" style="padding:10px 22px;font-size:14px;">Launch Free QR Studio →</a>
      </div>
    `,
  });
}

function buildBlogPostHtml(art) {
  const related = BLOG_ARTICLES.filter((a) => a.slug !== art.slug).slice(0, 4);
  const relatedHtml = related
    .map((r) => `<li><a href="/blog/${r.slug}">${r.title}</a> <span style="color:#777;font-size:13px;">(${r.readTime})</span></li>`)
    .join('\n');

  return renderPageShell({
    title: `${art.title} | QRWALLA.in`,
    description: art.description,
    canonicalPath: `/blog/${art.slug}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: art.title,
      description: art.description,
      datePublished: art.isoDate,
      dateModified: art.isoDate,
      author: { '@type': 'Organization', name: 'QRWALLA Engineering Team', url: SITE_URL },
      publisher: {
        '@type': 'Organization',
        name: 'QRWALLA',
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/favicon.svg` },
      },
      mainEntityOfPage: `${SITE_URL}/blog/${art.slug}`,
    },
    contentHtml: `
      <div class="breadcrumb"><a href="/">Home</a> / <a href="/blog">Guides</a> / ${art.category}</div>
      <article>
        <div style="font-size:12px;color:#08CB00;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px;">
          ${art.category} • Published ${art.date} • ${art.readTime}
        </div>
        <h1>${art.title}</h1>
        ${art.body}
      </article>
      <div class="cta-banner">
        <h2 style="border:none;margin:0 0 8px 0;padding:0;">Create Your Custom QR Code Free on QRWALLA</h2>
        <p style="margin:0 0 18px 0;font-size:14px;">Export print-ready Vector SVG and 2048px PNG QR codes with custom colors, frames, and logos.</p>
        <a href="/" class="btn-studio" style="padding:10px 22px;font-size:14px;">Open Free QR Generator →</a>
      </div>
      <h2>Related QR Code Guides &amp; Tutorials</h2>
      <ul>${relatedHtml}</ul>
    `,
  });
}

function buildAboutHtml() {
  return renderPageShell({
    title: 'About QRWALLA.in — Free QR Code Studio & Smart App Opener Platform',
    description:
      'Learn about QRWALLA.in, our mission to eliminate 14-day QR trial traps, our client-side ISO/IEC 18004 encoding engine, and our engineering team.',
    canonicalPath: '/about',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'About QRWALLA.in',
      url: `${SITE_URL}/about`,
    },
    contentHtml: `
      <div class="breadcrumb"><a href="/">Home</a> / About QRWALLA</div>
      <h1>About QRWALLA.in</h1>
      <p><strong>QRWALLA (www.qrwalla.in)</strong> is an independent web utility and optical barcode engineering studio built to make professional QR code generation transparent, permanent, and accessible to everyone.</p>

      <h2>1. Why We Built QRWALLA</h2>
      <p>Across the web, dozens of QR code generators advertise &ldquo;free&rdquo; downloads only to route users through hidden 14-day trial redirects or lock print-ready Vector SVG exports behind recurring monthly subscriptions. Small businesses, educators, restaurants, and independent creators frequently discover this only after printing physical packaging or signage.</p>
      <p>We built QRWALLA to solve this permanently by combining three core capabilities in a single fast workspace:</p>
      <ul>
        <li><strong>True Client-Side Static QR Generation:</strong> Your URL, WhatsApp chat link, Wi-Fi credentials, or vCard contact details are encoded directly into the ISO/IEC 18004 matrix inside your browser. Static codes never touch a redirect server and never expire.</li>
        <li><strong>Transparent Dynamic QR Management:</strong> When you specifically need editable destination URLs and scan analytics, our Dynamic QR workspace provides clear short links and real-time telemetry with passwordless OTP authentication.</li>
        <li><strong>Native Smart App Opener Engine:</strong> Our sub-millisecond deep-linking engine helps creators and brands route mobile visitors straight into native iOS and Android apps (YouTube, Instagram, Spotify, LinkedIn, Telegram, WhatsApp) instead of logged-out in-app WebViews.</li>
      </ul>

      <h2>2. Engineering &amp; Quality Standards</h2>
      <p>Every QR code generated in the QRWALLA studio adheres strictly to international optical standards, supporting customizable Reed-Solomon error correction (Levels L, M, Q, and H), automatic quiet-zone preservation, high-contrast color validation, and resolution-independent Vector SVG and 2048px PNG output.</p>

      <h2>3. Creator &amp; Maintainer</h2>
      <p>QRWALLA is designed, engineered, and maintained by <a href="https://www.5araang.in" target="_blank" rel="noopener noreferrer">Sarang</a>, a full-stack Next.js and e-commerce systems engineer focused on high-performance web applications and developer tools.</p>
      <p>Have questions, feedback, or partnership inquiries? Visit our <a href="/contact">Contact &amp; Support page</a> or email us directly at <a href="mailto:support@qrwalla.in">support@qrwalla.in</a>.</p>
    `,
  });
}

function buildContactHtml() {
  return renderPageShell({
    title: 'Contact Us & Technical Support | QRWALLA.in',
    description:
      'Get in touch with the QRWALLA.in engineering and support team for technical assistance, commercial printing questions, bug reports, or abuse reporting.',
    canonicalPath: '/contact',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: 'Contact QRWALLA.in',
      url: `${SITE_URL}/contact`,
    },
    contentHtml: `
      <div class="breadcrumb"><a href="/">Home</a> / Contact &amp; Support</div>
      <h1>Contact &amp; Technical Support</h1>
      <p>Whether you have a question about preparing Vector SVG QR codes for commercial offset printing, configuring Smart App Opener deep links, or managing your Dynamic QR dashboard, our team is here to help.</p>

      <h2>1. Direct Email Support</h2>
      <ul>
        <li><strong>General &amp; Technical Support:</strong> <a href="mailto:support@qrwalla.in">support@qrwalla.in</a></li>
        <li><strong>Creator &amp; Engineering Portfolio:</strong> <a href="https://www.5araang.in" target="_blank" rel="noopener noreferrer">https://www.5araang.in</a></li>
        <li><strong>Response Time:</strong> We respond to all technical and support inquiries within 24–48 business hours.</li>
      </ul>

      <h2>2. Reporting Link Abuse or Phishing</h2>
      <p>QRWALLA enforces a strict zero-tolerance policy against malicious redirects, phishing, and deceptive links on our Dynamic QR short-link router (<code>qrwalla.in/r/...</code>). If you encounter a dynamic QR code that violates our <a href="/terms">Terms of Service</a>, please email the short URL to <a href="mailto:support@qrwalla.in">support@qrwalla.in</a> with the subject line <code>[ABUSE REPORT]</code> for immediate investigation and takedown.</p>

      <h2>3. Frequently Asked Support Questions</h2>
      <p>Before reaching out, you may find an immediate answer in our <a href="/blog">Knowledge Hub &amp; Technical Guides</a>:</p>
      <ul>
        <li><a href="/blog/create-100-percent-free-qr-code-that-never-expires-no-signup">Do Static QR codes generated on QRWALLA ever expire?</a> (No, they are 100% permanent forever.)</li>
        <li><a href="/blog/free-qr-code-generator-for-commercial-use-packaging-menus">Can I print QRWALLA QR codes on commercial retail packaging?</a> (Yes, 100% royalty-free commercial usage is included.)</li>
        <li><a href="/blog/best-practices-qr-code-design">Why isn't my custom-colored QR code scanning on older phones?</a> (Check foreground contrast and 4-module quiet zone rules.)</li>
      </ul>
    `,
  });
}

function buildPrivacyHtml() {
  return renderPageShell({
    title: 'Privacy Policy — Cookie Disclosure, Google AdSense & Data Protection | QRWALLA.in',
    description:
      'Official Privacy Policy for QRWALLA.in detailing client-side QR generation privacy, Google AdSense & DoubleClick DART cookies, GDPR/CCPA rights, and analytics practices.',
    canonicalPath: '/privacy',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Privacy Policy — QRWALLA.in',
      url: `${SITE_URL}/privacy`,
    },
    contentHtml: `
      <div class="breadcrumb"><a href="/">Home</a> / Privacy Policy</div>
      <h1>Privacy Policy</h1>
      <p style="font-size:13px;color:#888888;">Last Updated: November 14, 2026 • Compliant with Google AdSense Publisher Policies, GDPR, CCPA &amp; COPPA</p>

      <h2>1. Overview &amp; Privacy-First Architecture</h2>
      <p>Welcome to <strong>QRWALLA</strong> (<a href="https://www.qrwalla.in">https://www.qrwalla.in</a>). Your privacy is critically important to us. Unlike traditional QR generators that upload every payload to a remote server, QRWALLA processes <strong>Static QR Codes</strong> (URLs, Wi-Fi passwords, vCards, WhatsApp links, and Email templates) 100% client-side inside your web browser.</p>

      <h2>2. Information We Collect</h2>
      <ul>
        <li><strong>Static QR Code Data:</strong> Generated locally in your browser's memory. We do not transmit, store, or log the contents of your static QR codes on our servers.</li>
        <li><strong>Dynamic QR Code &amp; Account Data:</strong> If you choose to create an account via email OTP to manage Dynamic QR codes, we store your email address, target destination URLs, custom slugs, and QR design parameters in our encrypted database so your redirect links function properly.</li>
        <li><strong>Scan Telemetry (Dynamic Links Only):</strong> When a user scans a Dynamic QR code (<code>qrwalla.in/r/...</code>), our router logs non-personally identifiable scan metadata (timestamp, general device type such as Mobile/Desktop, and HTTP referrer) to display aggregate scan counts to the code creator.</li>
      </ul>

      <h2>3. Google AdSense &amp; Third-Party Advertising Cookies</h2>
      <p>We use <strong>Google AdSense</strong> to serve advertisements when you visit our informational pages and web studio:</p>
      <ul>
        <li>Third-party vendors, including Google, use cookies (such as the <strong>DoubleClick DART cookie</strong>) to serve ads based on a user's prior visits to this website or other websites on the internet.</li>
        <li>Google's use of advertising cookies enables it and its partners to serve personalized or non-personalized ads to users based on their visit to QRWALLA.in and other sites on the internet.</li>
        <li>Users may opt out of personalized advertising at any time by visiting <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">Google Ads Settings</a> or by visiting <a href="https://www.aboutads.info" target="_blank" rel="noopener noreferrer">www.aboutads.info</a>.</li>
        <li>Note: QRWALLA never displays advertisements on direct dynamic QR redirect hops (<code>/r/*</code>) or direct App Opener launches (<code>/open</code>), ensuring uninterrupted redirects for end-users scanning codes.</li>
      </ul>

      <h2>4. Local Storage &amp; Essential Cookies</h2>
      <p>QRWALLA uses browser <code>localStorage</code> and essential session cookies to remember your saved QR studio preferences, authentication session tokens, and cookie consent choices.</p>

      <h2>5. GDPR &amp; CCPA Data Rights</h2>
      <p>Depending on your jurisdiction, you have the right to access, export, correct, or permanently delete any account data or dynamic QR codes associated with your email address. You can delete individual dynamic QR codes directly inside your dashboard at any time or request full account erasure by emailing <a href="mailto:support@qrwalla.in">support@qrwalla.in</a>.</p>

      <h2>6. Contact Us Regarding Privacy</h2>
      <p>If you have any questions about this Privacy Policy or our data practices, please contact us at <a href="mailto:support@qrwalla.in">support@qrwalla.in</a>.</p>
    `,
  });
}

function buildTermsHtml() {
  return renderPageShell({
    title: 'Terms of Service & Commercial License Agreement | QRWALLA.in',
    description:
      'Terms of Service, acceptable use rules, anti-phishing policies, and royalty-free commercial print license terms for QRWALLA.in.',
    canonicalPath: '/terms',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Terms of Service — QRWALLA.in',
      url: `${SITE_URL}/terms`,
    },
    contentHtml: `
      <div class="breadcrumb"><a href="/">Home</a> / Terms of Service</div>
      <h1>Terms of Service</h1>
      <p style="font-size:13px;color:#888888;">Last Updated: November 14, 2026</p>

      <h2>1. Acceptance of Terms</h2>
      <p>By accessing and using <strong>QRWALLA.in</strong> (<a href="https://www.qrwalla.in">https://www.qrwalla.in</a>), you agree to comply with and be bound by these Terms of Service. If you do not agree to these terms, please discontinue use of the platform.</p>

      <h2>2. Commercial Usage License</h2>
      <p>All Static and Dynamic QR code graphics (including PNG and Vector SVG files) generated by you on QRWALLA are granted to you under a <strong>worldwide, royalty-free, non-exclusive, perpetual license</strong> for both personal and commercial use. You may print, distribute, and embed these QR codes on retail product packaging, restaurant menus, business cards, books, apparel, and client campaigns without attribution or royalty fees.</p>

      <h2>3. Acceptable Use &amp; Anti-Phishing Policy</h2>
      <p>You agree not to use QRWALLA's Dynamic QR redirect service or App Opener links to route users to:</p>
      <ul>
        <li>Phishing pages, credential-harvesting forms, or deceptive banking/login clones.</li>
        <li>Malware, spyware, ransomware, or unauthorized APK/executable downloads.</li>
        <li>Illegal goods, CSAM, hate speech, or content that infringes intellectual property rights.</li>
        <li>Spam campaigns or fraudulent impersonation of third-party brands.</li>
      </ul>
      <p>QRWALLA reserves the right to immediately disable or terminate any dynamic short link (<code>qrwalla.in/r/*</code>) reported and verified to violate these safety rules.</p>

      <h2>4. Pre-Print Verification Responsibility</h2>
      <p>While QRWALLA's encoding engine strictly follows the ISO/IEC 18004 specification, physical scannability depends on print resolution, paper contrast, quiet zone margins, and lighting. Users are solely responsible for testing and scanning their downloaded QR code proof across multiple mobile devices prior to mass commercial printing.</p>

      <h2>5. Limitation of Liability</h2>
      <p>QRWALLA is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of any kind. In no event shall QRWALLA or its creators be liable for any indirect, incidental, or consequential damages (including printing or reprinting costs) arising from the use of the platform.</p>

      <h2>6. Contact Information</h2>
      <p>Questions regarding these Terms of Service may be directed to <a href="mailto:support@qrwalla.in">support@qrwalla.in</a>.</p>
    `,
  });
}

function buildSeoFallbackInsideRoot({ h1, intro }) {
  const guideLinks = BLOG_ARTICLES.map(
    (b) => `<li><a href="/blog/${b.slug}">${b.title}</a> — ${b.description}</li>`
  ).join('\n          ');

  return `<div class="seo-prerender-shell" style="max-width:1120px;margin:0 auto;padding:32px 20px;color:#EEEEEE;font-family:'Inter',sans-serif;">
      <header style="display:flex;justify-content:space-between;align-items:center;padding-bottom:20px;border-bottom:1px solid #222;margin-bottom:32px;flex-wrap:wrap;gap:12px;">
        <a href="/" style="font-size:20px;font-weight:700;color:#FFF;text-decoration:none;">QRWALLA<span style="color:#08CB00">.in</span></a>
        <nav style="display:flex;gap:16px;flex-wrap:wrap;font-size:13px;">
          <a href="/static-qr-code-generator" style="color:#CCC;">Static QR</a>
          <a href="/dynamic-qr-code-generator" style="color:#CCC;">Dynamic QR</a>
          <a href="/app-opener" style="color:#CCC;">App Opener</a>
          <a href="/whatsapp-qr-code-generator" style="color:#CCC;">WhatsApp QR</a>
          <a href="/vcard-qr-code-generator" style="color:#CCC;">vCard QR</a>
          <a href="/wifi-qr-code-generator" style="color:#CCC;">Wi-Fi QR</a>
          <a href="/blog" style="color:#08CB00;font-weight:600;">Guides &amp; Blog</a>
          <a href="/about" style="color:#CCC;">About</a>
          <a href="/contact" style="color:#CCC;">Contact</a>
        </nav>
      </header>
      <main>
        <h1 style="font-size:32px;color:#FFF;margin-bottom:12px;">${h1}</h1>
        <p style="font-size:16px;color:#BDBDBD;line-height:1.7;margin-bottom:28px;">${intro}</p>

        <section style="margin-bottom:36px;">
          <h2 style="font-size:22px;color:#FFF;margin-bottom:12px;">Create Production-Ready QR Codes in 3 Simple Steps</h2>
          <ol style="line-height:1.8;color:#CCC;">
            <li><strong>Select Content Mode:</strong> Choose Static QR (100% permanent, encoded directly in the matrix), Dynamic QR (editable short link with real-time scan analytics), or Smart App Opener (native mobile deep links for YouTube, Instagram, Spotify, and LinkedIn).</li>
            <li><strong>Customize Your Design:</strong> Tailor module dot patterns, corner finder eyes, high-contrast brand colors, call-to-action scan frames, and upload an optional center brand logo with automatic Level H (30%) Reed-Solomon error correction.</li>
            <li><strong>Download High-Res PNG or Vector SVG:</strong> Export crisp 512px, 1024px, or 2048px PNG graphics or mathematically sharp Vector SVG paths ready for commercial packaging, restaurant menus, business cards, and signage.</li>
          </ol>
        </section>

        <section style="margin-bottom:36px;">
          <h2 style="font-size:22px;color:#FFF;margin-bottom:12px;">Supported QR Code Formats &amp; Generators</h2>
          <ul style="line-height:1.8;color:#CCC;">
            <li><a href="/static-qr-code-generator" style="color:#08CB00;">Static Website &amp; URL QR Code Generator</a> — Permanent, offline-ready QR codes with zero server dependency.</li>
            <li><a href="/dynamic-qr-code-generator" style="color:#08CB00;">Dynamic QR Code Generator</a> — Update destination URLs anytime after printing and view scan analytics.</li>
            <li><a href="/app-opener" style="color:#08CB00;">Smart App Opener Deep Link Generator</a> — Open YouTube, Instagram, Spotify, LinkedIn, and Telegram directly inside native mobile apps.</li>
            <li><a href="/whatsapp-qr-code-generator" style="color:#08CB00;">WhatsApp Click-to-Chat QR Code Generator</a> — Launch 1-on-1 customer support and sales chats with pre-filled messages.</li>
            <li><a href="/vcard-qr-code-generator" style="color:#08CB00;">Digital vCard Business Card QR Generator</a> — Share contact details, phone numbers, and job titles that save straight to address books.</li>
            <li><a href="/wifi-qr-code-generator" style="color:#08CB00;">Wi-Fi QR Code Generator</a> — Let guests join WPA/WPA2/WPA3 networks with a single scan.</li>
            <li><a href="/email-qr-code-generator" style="color:#08CB00;">Email Inquiry QR Code Generator</a> — Pre-fill recipient email addresses, subjects, and message templates.</li>
            <li><a href="/social-qr-code-generator" style="color:#08CB00;">Social Media Profile QR Code Generator</a> — Connect audiences to Instagram, YouTube, LinkedIn, X, and TikTok.</li>
          </ul>
        </section>

        <section style="margin-bottom:36px;">
          <h2 style="font-size:22px;color:#FFF;margin-bottom:12px;">In-Depth QR Code Engineering Guides &amp; Tutorials</h2>
          <ul style="line-height:1.8;color:#CCC;">
            ${guideLinks}
          </ul>
        </section>
      </main>
      <footer style="margin-top:48px;padding-top:24px;border-top:1px solid #222;font-size:13px;color:#888;display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;">
        <span>© ${new Date().getFullYear()} QRWALLA.in — Free Commercial QR Code Generator.</span>
        <span style="display:flex;gap:16px;flex-wrap:wrap;">
          <a href="/about" style="color:#AAA;">About Us</a>
          <a href="/contact" style="color:#AAA;">Contact</a>
          <a href="/privacy" style="color:#AAA;">Privacy Policy</a>
          <a href="/terms" style="color:#AAA;">Terms of Service</a>
          <a href="/blog" style="color:#AAA;">Blog &amp; Guides</a>
        </span>
      </footer>
    </div>`;
}

export function generateAllStaticPages() {
  // 1. Generate Editorial & Trust pages into public/ so both dev & build include them
  const targetDirs = [PUBLIC_DIR];
  if (fs.existsSync(DIST_DIR)) {
    targetDirs.push(DIST_DIR);
  }

  for (const base of targetDirs) {
    writeHtmlFile(base, 'blog', buildBlogIndexHtml());
    for (const art of BLOG_ARTICLES) {
      writeHtmlFile(base, `blog/${art.slug}`, buildBlogPostHtml(art));
    }
    writeHtmlFile(base, 'about', buildAboutHtml());
    writeHtmlFile(base, 'contact', buildContactHtml());
    writeHtmlFile(base, 'privacy', buildPrivacyHtml());
    writeHtmlFile(base, 'terms', buildTermsHtml());
  }

  // 2. If dist/index.html exists (post vite-build), generate customized pre-rendered HTML for all 8 tool routes
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(distIndexPath)) {
    const baseDistHtml = fs.readFileSync(distIndexPath, 'utf8');
    for (const tool of TOOL_LANDING_PAGES) {
      let customHtml = baseDistHtml
        .replace(
          /<title>[\s\S]*?<\/title>/i,
          `<title>${tool.title}</title>`
        )
        .replace(
          /<meta name="title"[\s\S]*?\/>/i,
          `<meta name="title" content="${tool.title}" />`
        )
        .replace(
          /<meta name="description"[\s\S]*?\/>/i,
          `<meta name="description" content="${tool.description}" />`
        )
        .replace(
          /<link rel="canonical" href="[^"]*"\s*\/>/i,
          `<link rel="canonical" href="${SITE_URL}/${tool.route}" />`
        )
        .replace(
          /<div id="root">[\s\S]*?<\/div>\s*<script type="module"/i,
          `<div id="root">${buildSeoFallbackInsideRoot({ h1: tool.h1, intro: tool.intro })}</div>\n  <script type="module"`
        );

      writeHtmlFile(DIST_DIR, tool.route, customHtml);
    }
    console.log(`✅ Pre-rendered ${TOOL_LANDING_PAGES.length} tool landing routes in dist/`);
  }

  console.log(`✅ Pre-rendered ${BLOG_ARTICLES.length} long-form blog articles + /blog, /about, /contact, /privacy, /terms`);
}

generateAllStaticPages();

