"use client";
import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  FiFileText,
  FiImage,
  FiDollarSign,
  FiShield,
  FiDownload,
  FiUpload,
  FiTrash2,
  FiPrinter,
  FiRefreshCw,
  FiChevronRight,
  FiPlus,
  FiCheck,
  FiLayers,
  FiEye,
  FiSliders
} from "react-icons/fi";

export default function PdfStudioView() {
  const [activeTab, setActiveTab] = useState("images-to-pdf");

  // --- IMAGES TO PDF STATE ---
  const [images, setImages] = useState([]);
  const [imgPageSize, setImgPageSize] = useState("a4"); // a4, letter, fit
  const [imgOrientation, setImgOrientation] = useState("portrait"); // portrait, landscape
  const [imgMargin, setImgMargin] = useState(10); // px
  const [isGeneratingImgPdf, setIsGeneratingImgPdf] = useState(false);

  // --- MARKDOWN / DOCUMENT STATE ---
  const [docTitle, setDocTitle] = useState("Project Specification & Proposal");
  const [docAuthor, setDocAuthor] = useState("Sarang — Creative Developer");
  const [docContent, setDocContent] = useState(
`# Project Specification & Scope

## 1. Overview
This document outlines the architecture, deliverables, and performance benchmarks for the upcoming Next.js & Shopify web application.

### Key Objectives
* **Sub-second initial page load** via Server-Side Rendering and Edge Caching.
* **Bespoke 3D & GSAP motion graphics** designed for maximum engagement.
* **100% Mobile responsiveness** with fluid typography and dark mode.

---

## 2. Deliverables & Milestones
1. **Design System & Wireframes**: High-fidelity Figma prototype.
2. **Core Frontend Architecture**: Next.js 15, TailwindCSS, Framer Motion.
3. **E-Commerce / API Integration**: Custom webhooks, checkout optimization.
4. **SEO & Performance Audit**: 95+ Google Lighthouse score across all metrics.

---

## 3. Terms & Support
* 30 days post-launch warranty and bug fixes.
* Comprehensive handover documentation and video walkthroughs.`
  );
  const [docTheme, setDocTheme] = useState("dark"); // dark, light, editorial

  // --- INVOICE GENERATOR STATE ---
  const [invoiceNumber, setInvoiceNumber] = useState(`INV-${new Date().getFullYear()}-001`);
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split("T")[0]);
  const [invoiceDueDate, setInvoiceDueDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0]
  );
  const [fromInfo, setFromInfo] = useState({
    name: "Sarang Space",
    title: "Freelance Creative Dev",
    email: "sarangwalle@gmail.com",
    phone: "+91 9447725644",
    address: "Kerala, India",
  });
  const [toInfo, setToInfo] = useState({
    name: "Acme Studios Inc.",
    contact: "Client Lead",
    email: "client@example.com",
    address: "San Francisco, CA",
  });
  const [invoiceItems, setInvoiceItems] = useState([
    { desc: "Custom Next.js & Shopify Storefront Development", qty: 1, rate: 1500 },
    { desc: "GSAP Interactive 3D Motion & Micro-interactions", qty: 1, rate: 600 },
    { desc: "Technical SEO Optimization & Edge Deployment", qty: 1, rate: 350 },
  ]);
  const [taxRate, setTaxRate] = useState(5); // %
  const [discountAmount, setDiscountAmount] = useState(0);
  const [currencySymbol, setCurrencySymbol] = useState("$");

  // Subtotal calculations
  const invoiceSubtotal = invoiceItems.reduce((acc, item) => acc + (Number(item.qty) || 0) * (Number(item.rate) || 0), 0);
  const invoiceTax = (invoiceSubtotal * taxRate) / 100;
  const invoiceTotal = Math.max(0, invoiceSubtotal + invoiceTax - discountAmount);

  // --- WATERMARK STATE ---
  const [watermarkText, setWatermarkText] = useState("SARANG SPACE • CONFIDENTIAL");
  const [watermarkOpacity, setWatermarkOpacity] = useState(15);
  const [watermarkAngle, setWatermarkAngle] = useState(-30);

  // Image Upload Handler
  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImages((prev) => [
          ...prev,
          { id: Math.random().toString(36).substring(7), name: file.name, url: event.target.result },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (id) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  // Convert Images to Print / PDF View
  const handleExportImagesPdf = () => {
    if (!images.length) return;
    setIsGeneratingImgPdf(true);

    const win = window.open("", "_blank");
    if (!win) return;

    const imgTags = images
      .map(
        (img) => `
        <div class="page">
          <img src="${img.url}" />
        </div>
      `
      )
      .join("");

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Images to PDF — Sarang Studio</title>
          <style>
            @page {
              size: ${imgPageSize === "letter" ? "letter" : "A4"} ${imgOrientation};
              margin: 0;
            }
            body {
              margin: 0;
              padding: 0;
              background: #fff;
            }
            .page {
              page-break-after: always;
              width: 100vw;
              height: 100vh;
              display: flex;
              align-items: center;
              justify-content: center;
              box-sizing: border-box;
              padding: ${imgMargin}px;
            }
            .page img {
              max-width: 100%;
              max-height: 100%;
              object-fit: contain;
            }
          </style>
        </head>
        <body>
          ${imgTags}
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    win.document.close();
    setIsGeneratingImgPdf(false);
  };

  // Export Markdown / Document
  const handleExportDocPdf = () => {
    const win = window.open("", "_blank");
    if (!win) return;

    const themeStyles =
      docTheme === "dark"
        ? "background:#0c0c0e; color:#eee; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"
        : docTheme === "editorial"
        ? "background:#faf8f5; color:#1a1a1a; font-family:Georgia,serif;"
        : "background:#ffffff; color:#111; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;";

    const headingColor = docTheme === "dark" ? "#ff6b1a" : "#111";

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${docTitle}</title>
          <style>
            @page { size: A4 portrait; margin: 20mm; }
            body {
              ${themeStyles}
              padding: 30px 40px;
              line-height: 1.6;
              font-size: 14px;
            }
            .header {
              border-bottom: 2px solid ${docTheme === "dark" ? "rgba(255,255,255,0.15)" : "#ddd"};
              padding-bottom: 20px;
              margin-bottom: 30px;
            }
            h1 { font-size: 26px; margin: 0 0 8px 0; color:${headingColor}; }
            .meta { font-size: 12px; opacity: 0.7; }
            h2 { font-size: 18px; margin-top: 24px; margin-bottom: 12px; color:${headingColor}; }
            h3 { font-size: 15px; margin-top: 18px; }
            ul, ol { padding-left: 20px; }
            li { margin-bottom: 6px; }
            hr { border: 0; border-top: 1px solid rgba(128,128,128,0.2); margin: 24px 0; }
            .watermark {
              position: fixed;
              top: 50%;
              left: 50%;
              transform: translate(-50%, -50%) rotate(${watermarkAngle}deg);
              font-size: 48px;
              font-weight: 900;
              opacity: ${watermarkOpacity / 100};
              pointer-events: none;
              text-transform: uppercase;
              letter-spacing: 6px;
              color: #888;
              white-space: nowrap;
              z-index: 999;
            }
          </style>
        </head>
        <body>
          <div class="watermark">${watermarkText}</div>
          <div class="header">
            <h1>${docTitle}</h1>
            <div class="meta">${docAuthor} • Generated: ${new Date().toLocaleDateString()}</div>
          </div>
          <div class="content">
            ${docContent
              .replace(/^# (.*$)/gim, "<h1>$1</h1>")
              .replace(/^## (.*$)/gim, "<h2>$1</h2>")
              .replace(/^### (.*$)/gim, "<h3>$1</h3>")
              .replace(/\*\*(.*?)\*\*/gim, "<strong>$1</strong>")
              .replace(/\*(.*?)\*/gim, "<em>$1</em>")
              .replace(/\n\n/g, "<p></p>")
              .replace(/\n/g, "<br>")}
          </div>
          <script>
            window.onload = function() { window.print(); };
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  // Export Invoice to PDF
  const handleExportInvoicePdf = () => {
    const win = window.open("", "_blank");
    if (!win) return;

    const rowsHtml = invoiceItems
      .map(
        (it, idx) => `
        <tr>
          <td style="padding:12px; border-bottom:1px solid #e5e7eb;">${idx + 1}</td>
          <td style="padding:12px; border-bottom:1px solid #e5e7eb; font-weight:600;">${it.desc}</td>
          <td style="padding:12px; border-bottom:1px solid #e5e7eb; text-align:center;">${it.qty}</td>
          <td style="padding:12px; border-bottom:1px solid #e5e7eb; text-align:right;">${currencySymbol}${Number(it.rate).toFixed(2)}</td>
          <td style="padding:12px; border-bottom:1px solid #e5e7eb; text-align:right; font-weight:700;">${currencySymbol}${(Number(it.qty) * Number(it.rate)).toFixed(2)}</td>
        </tr>
      `
      )
      .join("");

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Invoice #${invoiceNumber} — ${toInfo.name}</title>
          <style>
            @page { size: A4 portrait; margin: 15mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; margin:0; padding:20px; line-height:1.5; }
            .inv-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:30px; }
            .inv-badge { background:#fff7ed; border:1px solid #ffedd5; color:#c2410c; padding:4px 12px; border-radius:99px; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:1px; display:inline-block; }
            .inv-title { font-size:32px; font-weight:900; margin:8px 0 0 0; color:#111; }
            .details-grid { display:grid; grid-template-columns:1fr 1fr; gap:30px; margin-bottom:30px; }
            .card { background:#f9fafb; padding:16px 20px; border-radius:12px; border:1px solid #f3f4f6; }
            .card-title { font-size:11px; text-transform:uppercase; color:#6b7280; font-weight:700; margin-bottom:6px; letter-spacing:1px; }
            table { width:100%; border-collapse:collapse; margin-bottom:30px; }
            th { background:#f3f4f6; padding:10px 12px; font-size:12px; text-transform:uppercase; letter-spacing:0.5px; color:#4b5563; }
            .summary { margin-left:auto; width:300px; }
            .summary-row { display:flex; justify-content:space-between; padding:6px 0; font-size:14px; color:#4b5563; }
            .summary-total { border-top:2px solid #111; padding-top:10px; margin-top:6px; font-size:18px; font-weight:900; color:#111; }
            .footer-note { border-top:1px solid #e5e7eb; padding-top:20px; margin-top:40px; font-size:12px; color:#9ca3af; text-align:center; }
          </style>
        </head>
        <body>
          <div class="inv-header">
            <div>
              <span class="inv-badge">Official Invoice</span>
              <h1 class="inv-title">INVOICE</h1>
              <p style="color:#6b7280; margin:4px 0 0 0; font-size:13px;">#${invoiceNumber}</p>
            </div>
            <div style="text-align:right;">
              <p style="font-size:13px; margin:2px 0;"><strong>Date:</strong> ${invoiceDate}</p>
              <p style="font-size:13px; margin:2px 0; color:#c2410c;"><strong>Due Date:</strong> ${invoiceDueDate}</p>
            </div>
          </div>

          <div class="details-grid">
            <div class="card">
              <div class="card-title">From</div>
              <p style="margin:0; font-weight:700; font-size:15px;">${fromInfo.name}</p>
              <p style="margin:2px 0; font-size:13px; color:#4b5563;">${fromInfo.title}</p>
              <p style="margin:2px 0; font-size:13px; color:#4b5563;">${fromInfo.email} • ${fromInfo.phone}</p>
              <p style="margin:2px 0; font-size:13px; color:#4b5563;">${fromInfo.address}</p>
            </div>

            <div class="card">
              <div class="card-title">Billed To</div>
              <p style="margin:0; font-weight:700; font-size:15px;">${toInfo.name}</p>
              <p style="margin:2px 0; font-size:13px; color:#4b5563;">${toInfo.contact}</p>
              <p style="margin:2px 0; font-size:13px; color:#4b5563;">${toInfo.email}</p>
              <p style="margin:2px 0; font-size:13px; color:#4b5563;">${toInfo.address}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width:40px; text-align:left;">#</th>
                <th style="text-align:left;">Description</th>
                <th style="width:80px; text-align:center;">Qty</th>
                <th style="width:120px; text-align:right;">Rate</th>
                <th style="width:120px; text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="summary">
            <div class="summary-row">
              <span>Subtotal:</span>
              <span>${currencySymbol}${invoiceSubtotal.toFixed(2)}</span>
            </div>
            <div class="summary-row">
              <span>Tax (${taxRate}%):</span>
              <span>+${currencySymbol}${invoiceTax.toFixed(2)}</span>
            </div>
            ${
              discountAmount > 0
                ? `<div class="summary-row" style="color:#16a34a;"><span>Discount:</span><span>-${currencySymbol}${Number(discountAmount).toFixed(2)}</span></div>`
                : ""
            }
            <div class="summary-row summary-total">
              <span>Total Due:</span>
              <span>${currencySymbol}${invoiceTotal.toFixed(2)}</span>
            </div>
          </div>

          <div class="footer-note">
            Thank you for your business! Payment is requested via wire transfer or UPI.
          </div>

          <script>
            window.onload = function() { window.print(); };
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const addInvoiceItem = () => {
    setInvoiceItems([...invoiceItems, { desc: "New Service Item", qty: 1, rate: 100 }]);
  };

  const updateInvoiceItem = (index, field, value) => {
    const updated = [...invoiceItems];
    updated[index][field] = value;
    setInvoiceItems(updated);
  };

  const removeInvoiceItem = (index) => {
    setInvoiceItems(invoiceItems.filter((_, i) => i !== index));
  };

  return (
    <div className="relative min-h-screen pt-28 pb-32 px-4 md:px-12 lg:px-20 text-white selection:bg-[#ff6b1a] selection:text-black">
      {/* Ambient background glow */}
      <div className="fixed top-1/3 right-1/4 w-[600px] h-[500px] bg-[#ff6b1a]/5 blur-[160px] pointer-events-none rounded-full" />

      {/* Header Bar */}
      <div className="max-w-7xl mx-auto mb-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Link
                href="/services"
                className="text-xs uppercase tracking-[0.3em] text-white/40 hover:text-[#ff6b1a] transition-colors flex items-center gap-1"
              >
                Services <FiChevronRight size={12} />
              </Link>
              <span className="text-xs uppercase tracking-[0.3em] text-white/70">Free Utilities</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-white/10 border border-white/20 text-white">
                CLIENT-SIDE
              </span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight uppercase flex items-center gap-3">
              PDF Studio <span className="text-[#ff6b1a]">.</span>
            </h1>
            <p className="text-xs md:text-sm text-white/50 mt-1 max-w-2xl font-light">
              Browser-based private PDF suite: Convert images to PDF, generate branded client invoices, format Markdown documents, and apply security watermarks.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/services/qr-code"
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-[#ff6b1a]/10 hover:border-[#ff6b1a]/40 border border-white/10 text-xs font-medium tracking-wider text-white/80 hover:text-[#ff6b1a] transition-all flex items-center gap-2"
            >
              QR Code Studio <FiChevronRight size={13} />
            </Link>
          </div>
        </div>

        {/* Studio Tool Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-4 mt-2">
          {[
            { id: "images-to-pdf", label: "Images to PDF", icon: FiImage },
            { id: "invoice", label: "Invoice & Receipt Maker", icon: FiDollarSign },
            { id: "markdown-doc", label: "Markdown Document to PDF", icon: FiFileText },
            { id: "watermark", label: "Watermark Stamp", icon: FiShield },
          ].map((t) => {
            const active = activeTab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-medium uppercase tracking-wider whitespace-nowrap transition-all duration-300 ${
                  active
                    ? "bg-[#ff6b1a] text-black font-bold shadow-lg shadow-[#ff6b1a]/20"
                    : "bg-white/[0.03] text-white/60 hover:text-white hover:bg-white/[0.08] border border-white/5"
                }`}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto">
        {/* --- TOOL 1: IMAGES TO PDF --- */}
        {activeTab === "images-to-pdf" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 flex flex-col gap-6">
              <div className="p-6 md:p-8 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-xl shadow-2xl">
                <div className="flex items-center justify-between mb-6 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight uppercase">Upload & Arrange Images</h2>
                    <p className="text-xs text-white/40 mt-0.5">
                      Drag, drop, or select JPG, PNG, and WebP images. Each image compiles into a crisp PDF page.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#ff6b1a]">{images.length} images loaded</span>
                </div>

                {/* Upload Zone */}
                <label className="border-2 border-dashed border-white/20 hover:border-[#ff6b1a] rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 bg-white/[0.01] hover:bg-[#ff6b1a]/5 text-center group">
                  <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 group-hover:border-[#ff6b1a] flex items-center justify-center text-white/70 group-hover:text-[#ff6b1a] mb-3 transition-colors">
                    <FiUpload size={20} />
                  </div>
                  <p className="text-sm font-semibold text-white">Click or drag images here to upload</p>
                  <p className="text-xs text-white/40 mt-1">Supports PNG, JPG, JPEG, WEBP</p>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>

                {/* Image Grid / Thumbnails */}
                {images.length > 0 && (
                  <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {images.map((img, idx) => (
                      <div
                        key={img.id}
                        className="group relative rounded-xl overflow-hidden bg-black/40 border border-white/10 aspect-[3/4] flex flex-col justify-between p-2"
                      >
                        <div className="absolute top-2 left-2 z-10 w-5 h-5 rounded-full bg-black/80 text-[10px] font-mono font-bold flex items-center justify-center border border-white/20">
                          {idx + 1}
                        </div>
                        <button
                          onClick={() => removeImage(img.id)}
                          className="absolute top-2 right-2 z-10 w-6 h-6 rounded-lg bg-red-500/80 hover:bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <FiTrash2 size={12} />
                        </button>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.url}
                          alt={img.name}
                          className="w-full h-full object-contain rounded-lg"
                        />
                        <p className="text-[10px] font-mono text-white/40 truncate mt-1 text-center">
                          {img.name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Settings & Export Sidebar */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-2xl flex flex-col gap-5">
                <h3 className="text-sm font-bold uppercase tracking-wider border-b border-white/10 pb-3 flex items-center gap-2">
                  <FiSliders size={14} className="text-[#ff6b1a]" /> Page & Layout Config
                </h3>

                <div>
                  <label className="text-xs font-mono uppercase text-white/60">Page Size</label>
                  <select
                    value={imgPageSize}
                    onChange={(e) => setImgPageSize(e.target.value)}
                    className="w-full mt-1.5 bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-xs outline-none text-white"
                  >
                    <option value="a4">A4 Standard (210 x 297 mm)</option>
                    <option value="letter">US Letter (8.5 x 11 in)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-mono uppercase text-white/60">Orientation</label>
                  <div className="grid grid-cols-2 gap-2 mt-1.5">
                    {["portrait", "landscape"].map((ori) => (
                      <button
                        key={ori}
                        onClick={() => setImgOrientation(ori)}
                        className={`py-2 rounded-xl text-xs font-mono uppercase border transition-all ${
                          imgOrientation === ori
                            ? "bg-[#ff6b1a] text-black font-bold border-[#ff6b1a]"
                            : "bg-black/30 text-white/60 border-white/10"
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-mono text-white/60 mb-1">
                    <span>Margin</span>
                    <span className="text-[#ff6b1a]">{imgMargin}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    value={imgMargin}
                    onChange={(e) => setImgMargin(Number(e.target.value))}
                    className="w-full accent-[#ff6b1a]"
                  />
                </div>

                <button
                  disabled={!images.length || isGeneratingImgPdf}
                  onClick={handleExportImagesPdf}
                  className={`w-full py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                    images.length
                      ? "bg-[#ff6b1a] hover:bg-white text-black shadow-lg shadow-[#ff6b1a]/20 cursor-pointer"
                      : "bg-white/10 text-white/30 cursor-not-allowed"
                  }`}
                >
                  <FiPrinter size={16} />
                  {isGeneratingImgPdf ? "Compiling PDF..." : "Export Images as PDF"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- TOOL 2: INVOICE GENERATOR --- */}
        {activeTab === "invoice" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 flex flex-col gap-6">
              <div className="p-6 md:p-8 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-xl shadow-2xl">
                <div className="flex items-center justify-between mb-6 border-b border-white/10 pb-4">
                  <h2 className="text-lg font-bold tracking-tight uppercase">Invoice Details</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-white/50">Currency:</span>
                    {["$", "₹", "€", "£"].map((c) => (
                      <button
                        key={c}
                        onClick={() => setCurrencySymbol(c)}
                        className={`w-7 h-7 rounded-lg text-xs font-bold font-mono border transition-all ${
                          currencySymbol === c
                            ? "bg-[#ff6b1a] text-black border-[#ff6b1a]"
                            : "bg-black/40 border-white/10 text-white/70"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Top Meta Details */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  <div>
                    <label className="text-xs font-mono uppercase text-white/60">Invoice No.</label>
                    <input
                      type="text"
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      className="w-full mt-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono uppercase text-white/60">Invoice Date</label>
                    <input
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className="w-full mt-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono uppercase text-white/60">Due Date</label>
                    <input
                      type="date"
                      value={invoiceDueDate}
                      onChange={(e) => setInvoiceDueDate(e.target.value)}
                      className="w-full mt-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                {/* From & Bill To */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                  {/* From */}
                  <div className="p-4 rounded-xl bg-black/30 border border-white/10 flex flex-col gap-2">
                    <p className="text-xs font-mono uppercase tracking-widest text-[#ff6b1a]">From (Your Agency)</p>
                    <input
                      type="text"
                      placeholder="Your Name / Studio"
                      value={fromInfo.name}
                      onChange={(e) => setFromInfo({ ...fromInfo, name: e.target.value })}
                      className="bg-transparent border-b border-white/10 pb-1 text-xs text-white font-bold outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Title / Service"
                      value={fromInfo.title}
                      onChange={(e) => setFromInfo({ ...fromInfo, title: e.target.value })}
                      className="bg-transparent border-b border-white/10 pb-1 text-xs text-white/70 outline-none"
                    />
                    <input
                      type="email"
                      placeholder="Email"
                      value={fromInfo.email}
                      onChange={(e) => setFromInfo({ ...fromInfo, email: e.target.value })}
                      className="bg-transparent border-b border-white/10 pb-1 text-xs text-white/70 outline-none"
                    />
                  </div>

                  {/* To */}
                  <div className="p-4 rounded-xl bg-black/30 border border-white/10 flex flex-col gap-2">
                    <p className="text-xs font-mono uppercase tracking-widest text-[#ff6b1a]">Billed To (Client)</p>
                    <input
                      type="text"
                      placeholder="Client Company Name"
                      value={toInfo.name}
                      onChange={(e) => setToInfo({ ...toInfo, name: e.target.value })}
                      className="bg-transparent border-b border-white/10 pb-1 text-xs text-white font-bold outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Contact Person"
                      value={toInfo.contact}
                      onChange={(e) => setToInfo({ ...toInfo, contact: e.target.value })}
                      className="bg-transparent border-b border-white/10 pb-1 text-xs text-white/70 outline-none"
                    />
                    <input
                      type="email"
                      placeholder="Client Email"
                      value={toInfo.email}
                      onChange={(e) => setToInfo({ ...toInfo, email: e.target.value })}
                      className="bg-transparent border-b border-white/10 pb-1 text-xs text-white/70 outline-none"
                    />
                  </div>
                </div>

                {/* Line Items */}
                <div className="border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-[#ff6b1a]">Itemized Services</h3>
                    <button
                      onClick={addInvoiceItem}
                      className="px-3 py-1 rounded-lg bg-[#ff6b1a]/20 border border-[#ff6b1a]/40 text-[#ff6b1a] text-xs font-mono flex items-center gap-1 hover:bg-[#ff6b1a] hover:text-black transition-colors"
                    >
                      <FiPlus size={12} /> Add Item
                    </button>
                  </div>

                  <div className="flex flex-col gap-3">
                    {invoiceItems.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-3 rounded-xl bg-black/40 border border-white/10">
                        <input
                          type="text"
                          value={item.desc}
                          onChange={(e) => updateInvoiceItem(idx, "desc", e.target.value)}
                          placeholder="Service description..."
                          className="flex-1 bg-transparent border-0 text-xs text-white outline-none"
                        />
                        <div className="w-16">
                          <input
                            type="number"
                            value={item.qty}
                            onChange={(e) => updateInvoiceItem(idx, "qty", e.target.value)}
                            placeholder="Qty"
                            className="w-full bg-black/60 border border-white/10 rounded-lg px-2 py-1 text-xs font-mono text-center outline-none"
                          />
                        </div>
                        <div className="w-24">
                          <input
                            type="number"
                            value={item.rate}
                            onChange={(e) => updateInvoiceItem(idx, "rate", e.target.value)}
                            placeholder="Rate"
                            className="w-full bg-black/60 border border-white/10 rounded-lg px-2 py-1 text-xs font-mono text-right outline-none"
                          />
                        </div>
                        <div className="w-20 text-right text-xs font-mono font-bold text-[#ff6b1a]">
                          {currencySymbol}
                          {(Number(item.qty) * Number(item.rate)).toFixed(2)}
                        </div>
                        <button
                          onClick={() => removeInvoiceItem(idx)}
                          className="text-white/30 hover:text-red-400 p-1"
                        >
                          <FiTrash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Total Summary & Download */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-2xl flex flex-col gap-4">
                <h3 className="text-sm font-bold uppercase tracking-wider border-b border-white/10 pb-3">
                  Summary & Export
                </h3>

                <div className="flex justify-between text-xs font-mono text-white/60">
                  <span>Subtotal:</span>
                  <span>
                    {currencySymbol}
                    {invoiceSubtotal.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-white/60">Tax Rate (%):</span>
                  <input
                    type="number"
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                    className="w-16 bg-black/60 border border-white/10 rounded-lg px-2 py-1 text-right text-xs"
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-white/60">Discount:</span>
                  <input
                    type="number"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(Number(e.target.value))}
                    className="w-20 bg-black/60 border border-white/10 rounded-lg px-2 py-1 text-right text-xs"
                  />
                </div>

                <div className="border-t border-white/15 pt-3 flex justify-between text-base font-mono font-black text-white">
                  <span>Total Due:</span>
                  <span className="text-[#ff6b1a]">
                    {currencySymbol}
                    {invoiceTotal.toFixed(2)}
                  </span>
                </div>

                <button
                  onClick={handleExportInvoicePdf}
                  className="w-full mt-4 py-3.5 rounded-xl bg-[#ff6b1a] hover:bg-white text-black font-black text-xs uppercase tracking-wider transition-all duration-300 shadow-xl shadow-[#ff6b1a]/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FiPrinter size={16} /> Export PDF Invoice
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- TOOL 3: MARKDOWN TO PDF --- */}
        {activeTab === "markdown-doc" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 flex flex-col gap-6">
              <div className="p-6 md:p-8 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-xl shadow-2xl">
                <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
                  <h2 className="text-lg font-bold tracking-tight uppercase">Markdown Document Editor</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-white/40">Theme:</span>
                    {[
                      { id: "dark", label: "Dark" },
                      { id: "light", label: "Clean Light" },
                      { id: "editorial", label: "Editorial Serif" },
                    ].map((th) => (
                      <button
                        key={th.id}
                        onClick={() => setDocTheme(th.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-mono border ${
                          docTheme === th.id
                            ? "bg-[#ff6b1a] text-black border-[#ff6b1a] font-bold"
                            : "bg-black/30 border-white/10 text-white/60"
                        }`}
                      >
                        {th.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="text-xs font-mono uppercase text-white/60">Document Title</label>
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="w-full mt-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono uppercase text-white/60">Author / Organization</label>
                    <input
                      type="text"
                      value={docAuthor}
                      onChange={(e) => setDocAuthor(e.target.value)}
                      className="w-full mt-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-mono uppercase text-white/60">Markdown Content</label>
                  <textarea
                    rows={14}
                    value={docContent}
                    onChange={(e) => setDocContent(e.target.value)}
                    className="w-full mt-1.5 bg-black/40 border border-white/15 focus:border-[#ff6b1a] rounded-xl p-4 text-xs font-mono text-white outline-none resize-y"
                  />
                </div>
              </div>
            </div>

            {/* Export & Actions */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-2xl flex flex-col gap-4">
                <h3 className="text-sm font-bold uppercase tracking-wider border-b border-white/10 pb-3">
                  Document Settings
                </h3>

                <div>
                  <label className="text-xs font-mono uppercase text-white/60">Watermark Text</label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full mt-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-mono text-white/60 mb-1">
                    <span>Watermark Opacity</span>
                    <span className="text-[#ff6b1a]">{watermarkOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="60"
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-full accent-[#ff6b1a]"
                  />
                </div>

                <button
                  onClick={handleExportDocPdf}
                  className="w-full mt-3 py-3.5 rounded-xl bg-[#ff6b1a] hover:bg-white text-black font-black text-xs uppercase tracking-wider transition-all duration-300 shadow-xl shadow-[#ff6b1a]/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FiPrinter size={16} /> Compile & Print PDF
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- TOOL 4: WATERMARK STAMP --- */}
        {activeTab === "watermark" && (
          <div className="max-w-3xl mx-auto p-8 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-xl shadow-2xl">
            <h2 className="text-lg font-bold tracking-tight uppercase mb-2">Watermark & Stamp Suite</h2>
            <p className="text-xs text-white/50 mb-6 font-light">
              Add transparent security stamps across proposal documents, invoices, or specifications.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="text-xs font-mono uppercase text-white/60">Stamp Text</label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full mt-1 bg-black/40 border border-white/15 focus:border-[#ff6b1a] rounded-xl px-4 py-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-xs font-mono uppercase text-white/60">Rotation Angle</label>
                <input
                  type="number"
                  value={watermarkAngle}
                  onChange={(e) => setWatermarkAngle(Number(e.target.value))}
                  className="w-full mt-1 bg-black/40 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex justify-between text-xs font-mono text-white/60 mb-1">
                  <span>Stamp Opacity</span>
                  <span className="text-[#ff6b1a]">{watermarkOpacity}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-[#ff6b1a]"
                />
              </div>
            </div>

            {/* Live Preview of Stamp */}
            <div className="mt-8 relative h-48 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center overflow-hidden">
              <span
                style={{
                  transform: `rotate(${watermarkAngle}deg)`,
                  opacity: watermarkOpacity / 100,
                }}
                className="text-2xl md:text-3xl font-black uppercase tracking-widest text-white select-none pointer-events-none"
              >
                {watermarkText || "WATERMARK SAMPLE"}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
