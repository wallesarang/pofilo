"use client";
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import RewardedAdModal from "@/components/RewardedAdModal";
import GoogleAd from "@/components/GoogleAd";
import { generateQRMatrix } from "@/lib/qr-generator";
import {
  FiGlobe,
  FiFileText,
  FiWifi,
  FiUser,
  FiShare2,
  FiMail,
  FiPhone,
  FiDownload,
  FiCopy,
  FiPrinter,
  FiRefreshCw,
  FiCheck,
  FiUpload,
  FiZap,
  FiEye,
  FiExternalLink,
  FiSearch
} from "react-icons/fi";
import {
  FaWhatsapp,
  FaInstagram,
  FaLinkedin,
  FaGithub,
  FaYoutube,
  FaXTwitter,
  FaTelegram,
  FaSpotify
} from "react-icons/fa6";

const PRESET_LOGOS = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    icon: FaWhatsapp,
    color: "#25D366",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="%2325D366" d="M256 32C132.3 32 32 132.3 32 256c0 39.4 10.3 77.8 29.8 111.7L32 480l115.6-30.3c32.7 17.8 69.4 27.2 108.4 27.2 123.7 0 224-100.3 224-224C480 132.3 379.7 32 256 32zm130.4 316.5c-5.5 15.5-27.2 28.5-44.5 32.2-12 2.5-27.7 4.5-80.4-17.3-67.4-27.9-111-96.2-114.4-100.7-3.3-4.5-27.4-36.5-27.4-69.6 0-33.1 17.3-49.4 23.4-56.1 6.1-6.7 13.4-8.4 17.9-8.4 4.5 0 8.9.1 12.8.2 4.1.2 9.6-1.5 15 11.5 5.5 13.3 18.8 45.8 20.4 49.2 1.7 3.3 2.8 7.2.6 11.6-2.2 4.4-3.3 7.2-6.7 11.1-3.3 3.9-7.1 8.7-10.1 11.7-3.3 3.3-6.8 6.9-2.9 13.6 3.9 6.7 17.3 28.6 37.1 46.2 25.5 22.7 47 29.8 53.7 33.1 6.7 3.3 10.6 2.8 14.5-1.7 3.9-4.5 16.7-19.4 21.1-26.1 4.4-6.7 8.9-5.5 15-3.3 6.1 2.2 38.9 18.3 45.6 21.6 6.7 3.3 11.1 5 12.8 7.8 1.6 2.7 1.6 15.8-3.9 31.3z"/></svg>`,
  },
  {
    id: "telegram",
    label: "Telegram",
    icon: FaTelegram,
    color: "#229ED9",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="256" r="240" fill="%23229ED9"/><path fill="%23ffffff" d="M380 152L116 253c-18 7-18 17-3 22l68 21 157-99c7-5 14-2 9 3L220 316v45c0 7 6 11 12 7l34-33 71 52c13 7 22 4 25-12l46-218c5-20-7-29-28-7z"/></svg>`,
  },
  {
    id: "instagram",
    label: "Instagram",
    icon: FaInstagram,
    color: "#E4405F",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="ig" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="%23fdf497"/><stop offset="0.05" stop-color="%23fdf497"/><stop offset="0.45" stop-color="%23fd5949"/><stop offset="0.6" stop-color="%23d6249f"/><stop offset="0.9" stop-color="%23285AEB"/></radialGradient></defs><rect width="448" height="448" x="32" y="32" rx="100" fill="url(%23ig)"/><path fill="%23fff" d="M256 144c-61.9 0-112 50.1-112 112s50.1 112 112 112 112-50.1 112-112-50.1-112-112-112zm0 184c-39.7 0-72-32.3-72-72s32.3-72 72-72 72 32.3 72 72-32.3 72-72 72zm142.4-190.4c0 14.1-11.5 25.6-25.6 25.6-14.1 0-25.6-11.5-25.6-25.6 0-14.1 11.5-25.6 25.6-25.6 14.1 0 25.6 11.5 25.6 25.6z"/></svg>`,
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    icon: FaLinkedin,
    color: "#0A66C2",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="448" height="448" x="32" y="32" rx="80" fill="%230A66C2"/><path fill="%23fff" d="M132 190h60v190h-60zM162 98c-19 0-34 15-34 34s15 34 34 34 34-15 34-34-15-34-34-34zm90 92h56v26h1c8-15 27-31 56-31 60 0 71 39 71 90v105h-60V294c0-20-1-46-28-46-28 0-33 22-33 45v87h-57V190z"/></svg>`,
  },
  {
    id: "github",
    label: "GitHub",
    icon: FaGithub,
    color: "#0f172a",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="%230f172a"><path d="M256 32C132.3 32 32 134.9 32 261.7c0 101.5 64.5 187.6 154 218 11.2 2.1 15.3-4.9 15.3-10.8 0-5.3-.2-23.1-.3-41.9-62.4 13.9-75.6-27.1-75.6-27.1-10.2-26.6-24.9-33.7-24.9-33.7-20.4-14.3 1.5-14 1.5-14 22.5 1.6 34.4 23.7 34.4 23.7 20 35.1 52.4 25 65.2 19.1 2-14.8 7.8-25 14.2-30.7-49.8-5.8-102.2-25.5-102.2-113.8 0-25.2 8.8-45.7 23.2-61.9-2.3-5.8-10.1-29.3 2.2-61.1 0 0 18.9-6.2 62 23.7 18-5.1 37.3-7.7 56.5-7.8 19.2.1 38.5 2.7 56.5 7.8 43-29.9 61.9-23.7 61.9-23.7 12.3 31.8 4.5 55.3 2.2 61.1 14.5 16.2 23.2 36.7 23.2 61.9 0 88.6-52.5 107.9-102.6 113.6 8.1 7.1 15.3 21.1 15.3 42.6 0 30.8-.3 55.6-.3 63.2 0 6 4 13 15.4 10.8 89.4-30.5 153.8-116.5 153.8-218C480 134.9 379.7 32 256 32z"/></svg>`,
  },
  {
    id: "twitter",
    label: "X / Twitter",
    icon: FaXTwitter,
    color: "#0f172a",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="%230f172a"><path d="M389.2 48h70.6L305.6 224.2 487 464H345L233.7 318.6 106.5 464H35.8L200.7 275.5 26.8 48H172.4L272.9 180.9 389.2 48zM364.4 421.8h39.1L151.1 88h-42L364.4 421.8z"/></svg>`,
  },
  {
    id: "youtube",
    label: "YouTube",
    icon: FaYoutube,
    color: "#FF0000",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="%23FF0000" d="M490.2 144.1c-5.6-21.1-22.1-37.7-43.1-43.4C408.8 90.7 256 90.7 256 90.7s-152.8 0-191.1 10c-21 5.7-37.5 22.3-43.1 43.4C11.8 182.4 11.8 256 11.8 256s0 73.6 10 111.9c5.6 21.1 22.1 37.7 43.1 43.4 38.3 10 191.1 10 191.1 10s152.8 0 191.1-10c21-5.7 37.5-22.3 43.1-43.4 10-38.3 10-111.9 10-111.9s0-73.6-10-111.9z"/><polygon fill="%23FFFFFF" points="204.8,328.6 332.8,256 204.8,183.4"/></svg>`,
  },
  {
    id: "spotify",
    label: "Spotify",
    icon: FaSpotify,
    color: "#1DB954",
    svg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="256" r="240" fill="%231DB954"/><path fill="%23ffffff" d="M373 233c-73-43-193-47-263-26-11 3-23-3-26-14-3-11 3-23 14-26 80-24 213-20 297 30 10 6 13 19 7 29-6 10-19 13-29 7zm-5 62c-6 9-17 12-26 6-60-37-152-48-223-26-10 3-21-3-24-13-3-10 3-21 13-24 81-25 183-12 254 31 9 6 12 17 6 26zm-26 59c-5 7-14 10-21 5-52-32-118-39-195-21-8 2-17-3-19-11-2-8 3-17 11-19 85-19 157-12 216 24 7 4 9 14 3 22z"/></svg>`,
  },
];

const COLOR_PRESETS = [
  { name: "Classic Print", fg1: "#000000", fg2: "#18181b", bg: "#ffffff", eye: "#000000" },
  { name: "Cyber Orange", fg1: "#ff6b1a", fg2: "#ff9344", bg: "#ffffff", eye: "#ff6b1a" },
  { name: "WhatsApp Green", fg1: "#25D366", fg2: "#128C7E", bg: "#ffffff", eye: "#128C7E" },
  { name: "Deep Navy", fg1: "#0f172a", fg2: "#1e293b", bg: "#ffffff", eye: "#0f172a" },
  { name: "Neon Amber", fg1: "#d97706", fg2: "#f59e0b", bg: "#ffffff", eye: "#d97706" },
  { name: "Hyper Violet", fg1: "#7c3aed", fg2: "#a855f7", bg: "#ffffff", eye: "#7c3aed" },
  { name: "Matrix Emerald", fg1: "#059669", fg2: "#10b981", bg: "#ffffff", eye: "#059669" },
  { name: "Sunset Blaze", fg1: "#e11d48", fg2: "#f97316", bg: "#ffffff", eye: "#e11d48" },
];

const BODY_DOT_STYLES = [
  {
    id: "square",
    label: "Square",
    renderIcon: (
      <div className="w-6 h-6 bg-[#0f172a] rounded-none mx-auto" />
    ),
  },
  {
    id: "rounded",
    label: "Rounded",
    renderIcon: (
      <div className="w-6 h-6 bg-[#0f172a] rounded-md mx-auto" />
    ),
  },
  {
    id: "dots",
    label: "Dots",
    renderIcon: (
      <div className="w-6 h-6 bg-[#0f172a] rounded-full mx-auto" />
    ),
  },
  {
    id: "classy",
    label: "Classy",
    renderIcon: (
      <div className="w-6 h-6 bg-[#0f172a] rounded-tl-xl rounded-br-xl rounded-tr-none rounded-bl-none mx-auto" />
    ),
  },
  {
    id: "smooth",
    label: "Smooth",
    renderIcon: (
      <div className="w-6 h-6 bg-[#0f172a] rounded-tl-xl rounded-br-none rounded-tr-xl rounded-bl-xl mx-auto" />
    ),
  },
  {
    id: "pill",
    label: "Pill",
    renderIcon: (
      <div className="w-6 h-4 bg-[#0f172a] rounded-full mx-auto my-1" />
    ),
  },
];

const CORNER_SQUARE_STYLES = [
  {
    id: "square",
    label: "Square",
    renderIcon: (
      <div className="w-6 h-6 border-[3px] border-[#0f172a] bg-transparent mx-auto rounded-none flex items-center justify-center">
        <div className="w-2 h-2 bg-[#0f172a] rounded-none" />
      </div>
    ),
  },
  {
    id: "rounded",
    label: "Rounded",
    renderIcon: (
      <div className="w-6 h-6 border-[3px] border-[#0f172a] bg-transparent mx-auto rounded-lg flex items-center justify-center">
        <div className="w-2 h-2 bg-[#0f172a] rounded-sm" />
      </div>
    ),
  },
  {
    id: "circle",
    label: "Circle",
    renderIcon: (
      <div className="w-6 h-6 border-[3px] border-[#0f172a] bg-transparent mx-auto rounded-full flex items-center justify-center">
        <div className="w-2 h-2 bg-[#0f172a] rounded-full" />
      </div>
    ),
  },
];

const CORNER_DOT_STYLES = [
  {
    id: "square",
    label: "Square",
    renderIcon: (
      <div className="w-6 h-6 bg-[#0f172a] rounded-none mx-auto" />
    ),
  },
  {
    id: "dot",
    label: "Dot",
    renderIcon: (
      <div className="w-6 h-6 bg-[#0f172a] rounded-full mx-auto" />
    ),
  },
];

const LOGO_SHIELD_OPTIONS = [
  { id: "square", label: "Square (90°)" },
  { id: "rounded", label: "Rounded" },
  { id: "circle", label: "Circle" },
  { id: "none", label: "None" },
];

const FRAME_STYLES = [
  { id: "none", label: "None" },
  { id: "banner_bottom", label: "Bottom Banner" },
  { id: "banner_top", label: "Top Banner" },
  { id: "speech_bubble", label: "Speech Bubble" },
  { id: "polaroid", label: "Polaroid Card" },
  { id: "minimal_border", label: "Minimal Border" },
  { id: "thick_border", label: "Bold Frame" },
  { id: "glow_card", label: "Cyber Frame" },
];

export default function QrStudioView() {
  // Content Type Tab
  const [contentType, setContentType] = useState("website");

  // WhatsApp specific states
  const [whatsappPhone, setWhatsappPhone] = useState("919447725644");
  const [whatsappMessage, setWhatsappMessage] = useState("Hi Sarang, I loved your portfolio!");

  // Other Content Inputs
  const [urlInput, setUrlInput] = useState(
    "https://api.whatsapp.com/send/?phone=919447725644&text&type=phone_number&app_absent=0"
  );
  const [textInput, setTextInput] = useState("Hello from Sarang Space!");
  const [wifiData, setWifiData] = useState({ ssid: "Sarang-5G", pass: "", enc: "WPA", hidden: false });
  const [vcardData, setVcardData] = useState({
    fn: "Sarang",
    ln: "",
    org: "Freelance Creative Dev",
    title: "Shopify & Next.js Developer",
    phone: "+91 9447725644",
    email: "sarangwalle@gmail.com",
    url: "https://5araang.in",
  });
  const [socialData, setSocialData] = useState({ platform: "whatsapp", username: "919447725644" });
  const [emailData, setEmailData] = useState({
    email: "sarangwalle@gmail.com",
    subject: "Project Inquiry",
    body: "Hi Sarang, I loved your portfolio..."
  });
  const [phoneData, setPhoneData] = useState({ phone: "+919447725644", sms: "" });

  // Design Tab Navigation (Logo -> Shape & Dots -> Colors -> 50 Frames)
  const [designTab, setDesignTab] = useState("logo");

  // Style Customization States
  const [bodyShape, setBodyShape] = useState("square");
  const [cornerSquareStyle, setCornerSquareStyle] = useState("square");
  const [cornerDotStyle, setCornerDotStyle] = useState("square");

  // Colors
  const [colorMode, setColorMode] = useState("solid");
  const [fgColor1, setFgColor1] = useState("#000000");
  const [fgColor2, setFgColor2] = useState("#18181b");
  const [gradientAngle, setGradientAngle] = useState(45);
  const [bgColor, setBgColor] = useState("#ffffff");
  const [transparentBg, setTransparentBg] = useState(false);
  const [customEyeColor, setCustomEyeColor] = useState(false);
  const [eyeColor, setEyeColor] = useState("#000000");

  // Logo Customization
  const [selectedLogoPreset, setSelectedLogoPreset] = useState(null);
  const [customLogoUrl, setCustomLogoUrl] = useState(null);
  const [logoSize, setLogoSize] = useState(22);
  const [logoMargin, setLogoMargin] = useState(true);
  const [logoShieldShape, setLogoShieldShape] = useState("square");
  const [logoShieldRadius, setLogoShieldRadius] = useState(0);
  const [logoShieldPadding, setLogoShieldPadding] = useState(14);

  // Frames State
  const [frameStyle, setFrameStyle] = useState("none");
  const [frameText, setFrameText] = useState("SCAN ME");
  const [frameColor, setFrameColor] = useState("#0f172a");
  const [frameTextColor, setFrameTextColor] = useState("#ffffff");

  // Status & Feedback
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showSimulateScan, setShowSimulateScan] = useState(false);
  const [showRewardedAd, setShowRewardedAd] = useState(false);
  const [adFormat, setAdFormat] = useState("PNG");

  const canvasRef = useRef(null);
  const ecLevel = "H";
  const exportSize = 1024;

  // Compute final payload string based on content type
  const payloadString = useMemo(() => {
    switch (contentType) {
      case "whatsapp": {
        const cleanPhone = whatsappPhone.replace(/[^0-9]/g, "");
        const msg = encodeURIComponent(whatsappMessage.trim());
        return msg
          ? `https://api.whatsapp.com/send/?phone=${cleanPhone}&text=${msg}&type=phone_number&app_absent=0`
          : `https://api.whatsapp.com/send/?phone=${cleanPhone}&text&type=phone_number&app_absent=0`;
      }
      case "website":
        return urlInput.trim() || "https://5araang.in";
      case "text":
        return textInput || "Text";
      case "wifi":
        return `WIFI:S:${wifiData.ssid};T:${wifiData.enc};P:${wifiData.pass};H:${wifiData.hidden ? "true" : "false"};;`;
      case "vcard":
        return `BEGIN:VCARD\nVERSION:3.0\nN:${vcardData.ln};${vcardData.fn};;;\nFN:${vcardData.fn} ${vcardData.ln}\nORG:${vcardData.org}\nTITLE:${vcardData.title}\nTEL:${vcardData.phone}\nEMAIL:${vcardData.email}\nURL:${vcardData.url}\nEND:VCARD`;
      case "social": {
        const u = socialData.username.trim().replace(/^@/, "");
        if (socialData.platform === "whatsapp") return `https://wa.me/${u}`;
        if (socialData.platform === "instagram") return `https://instagram.com/${u}`;
        if (socialData.platform === "linkedin") return `https://linkedin.com/in/${u}`;
        if (socialData.platform === "github") return `https://github.com/${u}`;
        if (socialData.platform === "twitter") return `https://x.com/${u}`;
        if (socialData.platform === "youtube") return `https://youtube.com/@${u}`;
        if (socialData.platform === "telegram") return `https://t.me/${u}`;
        return `https://${u}`;
      }
      case "email":
        return `mailto:${emailData.email}?subject=${encodeURIComponent(emailData.subject)}&body=${encodeURIComponent(emailData.body)}`;
      case "phone":
        return phoneData.sms ? `SMSTO:${phoneData.phone}:${phoneData.sms}` : `tel:${phoneData.phone}`;
      default:
        return urlInput;
    }
  }, [contentType, whatsappPhone, whatsappMessage, urlInput, textInput, wifiData, vcardData, socialData, emailData, phoneData]);

  // Reset to default
  const handleReset = () => {
    setContentType("website");
    setWhatsappPhone("919447725644");
    setWhatsappMessage("Hi Sarang, I loved your portfolio!");
    setUrlInput("https://api.whatsapp.com/send/?phone=919447725644&text&type=phone_number&app_absent=0");
    setBodyShape("square");
    setCornerSquareStyle("square");
    setCornerDotStyle("square");
    setColorMode("solid");
    setFgColor1("#000000");
    setFgColor2("#18181b");
    setBgColor("#ffffff");
    setTransparentBg(false);
    setCustomEyeColor(false);
    setSelectedLogoPreset(null);
    setCustomLogoUrl(null);
    setLogoShieldShape("square");
    setLogoShieldRadius(0);
    setLogoShieldPadding(14);
    setFrameStyle("none");
    setFrameText("SCAN ME");
  };

  const applyColorPreset = (p) => {
    setFgColor1(p.fg1);
    setFgColor2(p.fg2);
    setBgColor(p.bg);
    setEyeColor(p.eye || p.fg1);
    setColorMode(p.fg1 === p.fg2 ? "solid" : "linear");
    setTransparentBg(false);
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCustomLogoUrl(event.target.result);
        setSelectedLogoPreset(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrlInput(text);
    } catch {
      // Ignore
    }
  };

  // Draw QR code onto canvas with 50-frame support
  const drawQRCode = useCallback(
    async (targetCanvas, targetSize = 512) => {
      if (!targetCanvas) return;
      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return;

      const qrData = generateQRMatrix(payloadString, ecLevel);
      const moduleCount = qrData.size;

      // Layout sizing & frame margins
      let frameTop = 0;
      let frameBottom = 0;
      let frameLeft = 0;
      let frameRight = 0;

      const hasTopBanner = ["banner_top", "speech_bubble_top", "two_sided_banner", "phone_mockup", "storefront_sign"].includes(frameStyle);
      const hasBottomBanner = [
        "banner_bottom", "polaroid", "speech_bubble", "two_sided_banner", "pill_capsule",
        "ticket_stub", "coupon_cut", "shop_tag", "ribbon_badge", "phone_mockup", "storefront_sign",
        "table_tent", "menu_card", "vip_pass", "badge_shield", "insta_story", "social_badge",
        "postage_stamp", "film_strip", "sticker_peel", "newspaper_cut", "music_player", "heart_card",
        "starburst_sale", "floating_card", "glass_panel"
      ].includes(frameStyle);

      if (hasTopBanner) frameTop = Math.round(targetSize * 0.16);
      if (hasBottomBanner) frameBottom = Math.round(targetSize * 0.18);

      if (["hud_tech", "bracket_corners", "crosshair_focus", "terminal_box", "circuit_board", "diagonal_slice", "hex_frame", "glitch_box", "holo_card", "retro_arcade", "sketch_box", "hazard_tape", "nature_leaf", "coffee_cup", "golden_luxury", "diamond_cut", "double_border", "dashed_border", "minimal_border", "thick_border", "glow_card"].includes(frameStyle)) {
        frameTop = Math.max(frameTop, Math.round(targetSize * 0.06));
        frameBottom = Math.max(frameBottom, Math.round(targetSize * 0.06));
        frameLeft = Math.round(targetSize * 0.06);
        frameRight = Math.round(targetSize * 0.06);
      }

      if (["shop_tag", "vip_pass"].includes(frameStyle)) {
        frameTop = Math.round(targetSize * 0.12);
      }

      const totalCanvasWidth = targetSize + frameLeft + frameRight;
      const totalCanvasHeight = targetSize + frameTop + frameBottom;

      targetCanvas.width = totalCanvasWidth;
      targetCanvas.height = totalCanvasHeight;

      ctx.clearRect(0, 0, totalCanvasWidth, totalCanvasHeight);

      if (!transparentBg || frameStyle !== "none") {
        ctx.fillStyle = transparentBg ? "#ffffff" : bgColor;
        ctx.fillRect(0, 0, totalCanvasWidth, totalCanvasHeight);
      }

      // Base Card & Custom Outline Graphics for 50 Frames
      if (frameStyle === "polaroid" || frameStyle === "floating_card" || frameStyle === "glass_panel") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16, 16);
        ctx.fill();
        ctx.strokeStyle = frameStyle === "floating_card" ? "rgba(0,0,0,0.08)" : "#e2e8f0";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (frameStyle === "glow_card") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16, 16);
        ctx.fill();
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 4;
        ctx.shadowColor = frameColor;
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (frameStyle === "holo_card") {
        const holoGrad = ctx.createLinearGradient(0, 0, totalCanvasWidth, totalCanvasHeight);
        holoGrad.addColorStop(0, "#ff007f");
        holoGrad.addColorStop(0.33, "#00f0ff");
        holoGrad.addColorStop(0.66, "#ffe600");
        holoGrad.addColorStop(1, "#7b00ff");
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16, 16);
        ctx.fill();
        ctx.strokeStyle = holoGrad;
        ctx.lineWidth = 5;
        ctx.stroke();
      } else if (frameStyle === "minimal_border") {
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16, 12);
        ctx.stroke();
      } else if (frameStyle === "thick_border") {
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, totalCanvasWidth - 8, totalCanvasHeight - 8);
      } else if (frameStyle === "double_border") {
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(6, 6, totalCanvasWidth - 12, totalCanvasHeight - 12);
        ctx.strokeRect(12, 12, totalCanvasWidth - 24, totalCanvasHeight - 24);
      } else if (frameStyle === "dashed_border") {
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16);
        ctx.setLineDash([]);
      } else if (frameStyle === "ticket_stub") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, totalCanvasWidth, totalCanvasHeight);
        ctx.fillStyle = bgColor === "transparent" ? "#0f172a" : bgColor;
        const notchR = totalCanvasWidth * 0.055;
        ctx.beginPath();
        ctx.arc(0, totalCanvasHeight / 2, notchR, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(totalCanvasWidth, totalCanvasHeight / 2, notchR, Math.PI / 2, (3 * Math.PI) / 2);
        ctx.fill();
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(notchR * 1.5, totalCanvasHeight / 2);
        ctx.lineTo(totalCanvasWidth - notchR * 1.5, totalCanvasHeight / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (frameStyle === "coupon_cut") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, totalCanvasWidth, totalCanvasHeight);
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.strokeRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16);
        ctx.setLineDash([]);
        ctx.fillStyle = frameColor;
        ctx.font = "bold 12px sans-serif";
        ctx.fillText("✂ CUT HERE", 16, 20);
      } else if (frameStyle === "shop_tag") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        const tagHoleY = totalCanvasHeight * 0.05;
        ctx.roundRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16, 16);
        ctx.fill();
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Tag punch hole
        ctx.fillStyle = bgColor === "transparent" ? "#0f172a" : bgColor;
        ctx.beginPath();
        ctx.arc(totalCanvasWidth / 2, tagHoleY + 12, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (frameStyle === "phone_mockup") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16, 28);
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 6;
        ctx.stroke();
        // Dynamic Island / Speaker Pill
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.roundRect(totalCanvasWidth / 2 - 32, 14, 64, 12, 6);
        ctx.fill();
        // Home bar
        ctx.beginPath();
        ctx.roundRect(totalCanvasWidth / 2 - 36, totalCanvasHeight - 16, 72, 4, 2);
        ctx.fill();
      } else if (frameStyle === "terminal_box") {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, totalCanvasWidth, totalCanvasHeight);
        // Header bar
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(0, 0, totalCanvasWidth, 26);
        // 3 Traffic lights
        ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(14, 13, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(26, 13, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(38, 13, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#94a3b8";
        ctx.font = "bold 10px monospace";
        ctx.fillText("bash ~ qrcode.sh", 54, 16);
      } else if (frameStyle === "bracket_corners" || frameStyle === "hud_tech" || frameStyle === "crosshair_focus") {
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 3.5;
        const bLen = targetSize * 0.14;
        const pad = 12;
        ctx.beginPath();
        ctx.moveTo(pad, pad + bLen); ctx.lineTo(pad, pad); ctx.lineTo(pad + bLen, pad);
        ctx.moveTo(totalCanvasWidth - pad - bLen, pad); ctx.lineTo(totalCanvasWidth - pad, pad); ctx.lineTo(totalCanvasWidth - pad, pad + bLen);
        ctx.moveTo(pad, totalCanvasHeight - pad - bLen); ctx.lineTo(pad, totalCanvasHeight - pad); ctx.lineTo(pad + bLen, totalCanvasHeight - pad);
        ctx.moveTo(totalCanvasWidth - pad - bLen, totalCanvasHeight - pad); ctx.lineTo(totalCanvasWidth - pad, totalCanvasHeight - pad); ctx.lineTo(totalCanvasWidth - pad, totalCanvasHeight - pad - bLen);
        ctx.stroke();

        if (frameStyle === "hud_tech") {
          ctx.fillStyle = frameColor;
          ctx.font = "bold 9px monospace";
          ctx.fillText("[ TARGET LOCK: 100% ]", pad + 4, totalCanvasHeight - pad - 6);
        }
      } else if (frameStyle === "film_strip") {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, totalCanvasWidth, totalCanvasHeight);
        ctx.fillStyle = "#ffffff";
        const spSize = totalCanvasWidth * 0.04;
        for (let i = 10; i < totalCanvasWidth - 10; i += spSize * 2) {
          ctx.fillRect(i, 4, spSize, spSize);
          ctx.fillRect(i, totalCanvasHeight - spSize - 4, spSize, spSize);
        }
      } else if (frameStyle === "golden_luxury") {
        const goldGrad = ctx.createLinearGradient(0, 0, totalCanvasWidth, totalCanvasHeight);
        goldGrad.addColorStop(0, "#bf953f");
        goldGrad.addColorStop(0.25, "#fcf6ba");
        goldGrad.addColorStop(0.5, "#b38728");
        goldGrad.addColorStop(0.75, "#fbf5b7");
        goldGrad.addColorStop(1, "#aa771c");
        ctx.strokeStyle = goldGrad;
        ctx.lineWidth = 4;
        ctx.strokeRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(14, 14, totalCanvasWidth - 28, totalCanvasHeight - 28);
      } else if (frameStyle === "hazard_tape") {
        const stripeW = 12;
        ctx.fillStyle = "#facc15";
        ctx.fillRect(0, 0, totalCanvasWidth, totalCanvasHeight);
        ctx.fillStyle = "#000000";
        for (let x = -totalCanvasHeight; x < totalCanvasWidth + totalCanvasHeight; x += stripeW * 2) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + stripeW, 0);
          ctx.lineTo(x + stripeW + totalCanvasHeight, totalCanvasHeight);
          ctx.lineTo(x + totalCanvasHeight, totalCanvasHeight);
          ctx.fill();
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(frameLeft - 4, frameTop - 4, targetSize + 8, targetSize + 8);
      } else if (frameStyle === "insta_story") {
        const igGrad = ctx.createLinearGradient(0, 0, totalCanvasWidth, totalCanvasHeight);
        igGrad.addColorStop(0, "#fdf497");
        igGrad.addColorStop(0.3, "#fd5949");
        igGrad.addColorStop(0.7, "#d6249f");
        igGrad.addColorStop(1, "#285AEB");
        ctx.strokeStyle = igGrad;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(6, 6, totalCanvasWidth - 12, totalCanvasHeight - 12, 20);
        ctx.stroke();
      } else if (frameStyle === "glitch_box") {
        ctx.strokeStyle = "#00ffff";
        ctx.lineWidth = 3;
        ctx.strokeRect(4, 8, totalCanvasWidth - 12, totalCanvasHeight - 12);
        ctx.strokeStyle = "#ff00ff";
        ctx.strokeRect(8, 4, totalCanvasWidth - 12, totalCanvasHeight - 12);
      } else if (frameStyle === "music_player") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(8, 8, totalCanvasWidth - 16, totalCanvasHeight - 16, 16);
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const qrOriginX = frameLeft;
      const qrOriginY = frameTop;
      const marginModules = 3;
      const totalModulesWithMargin = moduleCount + marginModules * 2;
      const moduleSize = targetSize / totalModulesWithMargin;

      // Fill style for QR dots
      let bodyFill = fgColor1;
      if (colorMode === "linear") {
        const rad = (gradientAngle * Math.PI) / 180;
        const x1 = qrOriginX + (targetSize / 2) * (1 - Math.cos(rad));
        const y1 = qrOriginY + (targetSize / 2) * (1 - Math.sin(rad));
        const x2 = qrOriginX + (targetSize / 2) * (1 + Math.cos(rad));
        const y2 = qrOriginY + (targetSize / 2) * (1 + Math.sin(rad));
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, fgColor1);
        grad.addColorStop(1, fgColor2);
        bodyFill = grad;
      } else if (colorMode === "radial") {
        const cx = qrOriginX + targetSize / 2;
        const cy = qrOriginY + targetSize / 2;
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, targetSize / 1.4);
        grad.addColorStop(0, fgColor1);
        grad.addColorStop(1, fgColor2);
        bodyFill = grad;
      }

      const activeEyeColor = customEyeColor ? eyeColor : fgColor1;

      // Draw standard modules
      for (let r = 0; r < moduleCount; r++) {
        for (let c = 0; c < moduleCount; c++) {
          const isDark = qrData.modules[r][c];
          if (!isDark) continue;

          if (qrData.isFinder(r, c)) continue;

          if ((selectedLogoPreset || customLogoUrl) && logoMargin && logoShieldShape !== "none") {
            const centerM = moduleCount / 2;
            const logoSpan = Math.ceil((moduleCount * (Math.min(logoSize, 24) / 100)) / 2);
            if (
              r >= centerM - logoSpan &&
              r <= centerM + logoSpan - 1 &&
              c >= centerM - logoSpan &&
              c <= centerM + logoSpan - 1
            ) {
              continue;
            }
          }

          const x = qrOriginX + (c + marginModules) * moduleSize;
          const y = qrOriginY + (r + marginModules) * moduleSize;

          ctx.fillStyle = bodyFill;

          if (bodyShape === "square") {
            ctx.fillRect(x - 0.05, y - 0.05, moduleSize + 0.1, moduleSize + 0.1);
          } else if (bodyShape === "rounded") {
            ctx.beginPath();
            ctx.roundRect(x + 0.2, y + 0.2, moduleSize - 0.4, moduleSize - 0.4, moduleSize * 0.3);
            ctx.fill();
          } else if (bodyShape === "dots") {
            ctx.beginPath();
            ctx.arc(x + moduleSize / 2, y + moduleSize / 2, (moduleSize * 0.46), 0, Math.PI * 2);
            ctx.fill();
          } else if (bodyShape === "classy") {
            ctx.beginPath();
            ctx.roundRect(x + 0.1, y + 0.1, moduleSize - 0.2, moduleSize - 0.2, [moduleSize * 0.45, 0, moduleSize * 0.45, 0]);
            ctx.fill();
          } else if (bodyShape === "smooth") {
            ctx.beginPath();
            ctx.roundRect(x + 0.1, y + 0.1, moduleSize - 0.2, moduleSize - 0.2, [moduleSize * 0.45, moduleSize * 0.45, 0, moduleSize * 0.45]);
            ctx.fill();
          } else if (bodyShape === "pill") {
            const isHoriz = (r + c) % 2 === 0;
            ctx.beginPath();
            if (isHoriz) {
              ctx.roundRect(x + 0.3, y + moduleSize * 0.12, moduleSize - 0.6, moduleSize * 0.76, moduleSize * 0.35);
            } else {
              ctx.roundRect(x + moduleSize * 0.12, y + 0.3, moduleSize * 0.76, moduleSize - 0.6, moduleSize * 0.35);
            }
            ctx.fill();
          }
        }
      }

      // Draw 3 Finder Patterns
      const finders = [
        { r: 0, c: 0 },
        { r: 0, c: moduleCount - 7 },
        { r: moduleCount - 7, c: 0 },
      ];

      finders.forEach(({ r, c }) => {
        const eyeX = qrOriginX + (c + marginModules) * moduleSize;
        const eyeY = qrOriginY + (r + marginModules) * moduleSize;
        const eyeOuterSize = 7 * moduleSize;

        ctx.fillStyle = activeEyeColor;

        if (cornerSquareStyle === "square") {
          ctx.fillRect(eyeX, eyeY, eyeOuterSize, eyeOuterSize);
          ctx.fillStyle = transparentBg ? "#ffffff" : bgColor;
          ctx.fillRect(eyeX + moduleSize, eyeY + moduleSize, 5 * moduleSize, 5 * moduleSize);
          ctx.fillStyle = activeEyeColor;
        } else if (cornerSquareStyle === "rounded") {
          ctx.beginPath();
          ctx.roundRect(eyeX, eyeY, eyeOuterSize, eyeOuterSize, moduleSize * 1.6);
          ctx.fill();

          ctx.fillStyle = transparentBg ? "#ffffff" : bgColor;
          ctx.beginPath();
          ctx.roundRect(eyeX + moduleSize, eyeY + moduleSize, 5 * moduleSize, 5 * moduleSize, moduleSize * 1.1);
          ctx.fill();
          ctx.fillStyle = activeEyeColor;
        } else if (cornerSquareStyle === "circle") {
          const cx = eyeX + eyeOuterSize / 2;
          const cy = eyeY + eyeOuterSize / 2;
          ctx.beginPath();
          ctx.arc(cx, cy, eyeOuterSize / 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = transparentBg ? "#ffffff" : bgColor;
          ctx.beginPath();
          ctx.arc(cx, cy, (5 * moduleSize) / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = activeEyeColor;
        }

        const innerX = eyeX + 2 * moduleSize;
        const innerY = eyeY + 2 * moduleSize;
        const innerSize = 3 * moduleSize;

        if (cornerDotStyle === "square") {
          ctx.fillRect(innerX, innerY, innerSize, innerSize);
        } else if (cornerDotStyle === "dot") {
          ctx.beginPath();
          ctx.arc(innerX + innerSize / 2, innerY + innerSize / 2, innerSize / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw Center Logo
      if (selectedLogoPreset || customLogoUrl) {
        const logoPixelSize = (targetSize * logoSize) / 100;
        const logoX = qrOriginX + targetSize / 2 - logoPixelSize / 2;
        const logoY = qrOriginY + targetSize / 2 - logoPixelSize / 2;

        if (logoShieldShape !== "none") {
          const pad = (logoPixelSize * (logoShieldPadding / 100));
          const badgeSize = logoPixelSize + pad * 2;
          const badgeX = qrOriginX + targetSize / 2 - badgeSize / 2;
          const badgeY = qrOriginY + targetSize / 2 - badgeSize / 2;

          ctx.fillStyle = transparentBg ? "#ffffff" : bgColor;
          ctx.beginPath();

          if (logoShieldShape === "square") {
            ctx.rect(badgeX, badgeY, badgeSize, badgeSize);
          } else if (logoShieldShape === "circle") {
            ctx.arc(qrOriginX + targetSize / 2, qrOriginY + targetSize / 2, badgeSize / 2, 0, Math.PI * 2);
          } else if (logoShieldShape === "rounded") {
            const rad = Math.min(badgeSize / 2, (badgeSize * (logoShieldRadius / 100)));
            ctx.roundRect(badgeX, badgeY, badgeSize, badgeSize, rad);
          }
          ctx.fill();
        }

        const logoSrc = customLogoUrl || PRESET_LOGOS.find((p) => p.id === selectedLogoPreset)?.svg;
        if (logoSrc) {
          try {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = logoSrc;
            await new Promise((resolve) => {
              img.onload = () => {
                const natW = img.naturalWidth || img.width || 1;
                const natH = img.naturalHeight || img.height || 1;
                const aspect = natW / natH;

                let drawW = logoPixelSize;
                let drawH = logoPixelSize;

                if (aspect > 1) {
                  drawH = logoPixelSize / aspect;
                } else if (aspect < 1) {
                  drawW = logoPixelSize * aspect;
                }

                const drawX = qrOriginX + targetSize / 2 - drawW / 2;
                const drawY = qrOriginY + targetSize / 2 - drawH / 2;

                ctx.drawImage(img, drawX, drawY, drawW, drawH);
                resolve(true);
              };
              img.onerror = () => resolve(false);
            });
          } catch {
            // Ignore
          }
        }
      }

      // Draw Callout Banners & Badges for 50 Frames
      if (hasBottomBanner) {
        const bannerH = frameBottom * 0.72;
        const bannerW = targetSize * 0.88;
        const bannerX = qrOriginX + (targetSize - bannerW) / 2;
        const bannerY = qrOriginY + targetSize + (frameBottom - bannerH) / 2;

        if (frameStyle === "music_player") {
          // Spotify / Apple Music player UI
          const trackBarY = bannerY + 6;
          ctx.fillStyle = "#e2e8f0";
          ctx.beginPath();
          ctx.roundRect(bannerX + 10, trackBarY, bannerW - 20, 3, 1.5);
          ctx.fill();
          // Progress
          ctx.fillStyle = "#ff6b1a";
          ctx.beginPath();
          ctx.roundRect(bannerX + 10, trackBarY, (bannerW - 20) * 0.45, 3, 1.5);
          ctx.fill();
          // Scrubber head
          ctx.beginPath();
          ctx.arc(bannerX + 10 + (bannerW - 20) * 0.45, trackBarY + 1.5, 4, 0, Math.PI * 2);
          ctx.fill();
          // Song title & controls
          ctx.fillStyle = "#0f172a";
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(frameText || "PLAY TRACK", bannerX + bannerW / 2, bannerY + bannerH - 8);
        } else if (frameStyle === "social_badge") {
          // Verified profile pill
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.roundRect(bannerX, bannerY, bannerW, bannerH, bannerH / 2);
          ctx.fill();
          // Blue checkmark badge
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath();
          ctx.arc(bannerX + 22, bannerY + bannerH / 2, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("✓", bannerX + 22, bannerY + bannerH / 2 + 3);
          // Label
          ctx.fillStyle = "#ffffff";
          ctx.font = `bold ${Math.round(bannerH * 0.38)}px sans-serif`;
          ctx.fillText(frameText.toUpperCase(), bannerX + bannerW / 2 + 10, bannerY + bannerH / 2 + 4);
        } else if (frameStyle === "ribbon_badge") {
          // Ribbon dovetail banner
          ctx.fillStyle = frameColor;
          ctx.beginPath();
          ctx.moveTo(bannerX, bannerY);
          ctx.lineTo(bannerX + bannerW, bannerY);
          ctx.lineTo(bannerX + bannerW - 12, bannerY + bannerH / 2);
          ctx.lineTo(bannerX + bannerW, bannerY + bannerH);
          ctx.lineTo(bannerX, bannerY + bannerH);
          ctx.lineTo(bannerX + 12, bannerY + bannerH / 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = frameTextColor;
          ctx.font = `bold ${Math.round(bannerH * 0.38)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`★ ${frameText.toUpperCase()} ★`, bannerX + bannerW / 2, bannerY + bannerH / 2);
        } else if (frameStyle === "heart_card") {
          ctx.fillStyle = "#ffe4e6";
          ctx.beginPath();
          ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 12);
          ctx.fill();
          ctx.fillStyle = "#e11d48";
          ctx.font = `bold ${Math.round(bannerH * 0.4)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`♥ ${frameText.toUpperCase()} ♥`, bannerX + bannerW / 2, bannerY + bannerH / 2);
        } else if (frameStyle === "starburst_sale") {
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 8);
          ctx.fill();
          ctx.fillStyle = "#fef08a";
          ctx.font = `bold ${Math.round(bannerH * 0.42)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`⚡ ${frameText.toUpperCase()} ⚡`, bannerX + bannerW / 2, bannerY + bannerH / 2);
        } else {
          if (frameStyle === "banner_bottom" || frameStyle === "two_sided_banner" || frameStyle === "pill_capsule") {
            ctx.fillStyle = frameColor;
            ctx.beginPath();
            ctx.roundRect(bannerX, bannerY, bannerW, bannerH, frameStyle === "pill_capsule" ? bannerH / 2 : 10);
            ctx.fill();
          } else if (frameStyle === "speech_bubble") {
            ctx.fillStyle = frameColor;
            ctx.beginPath();
            ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 10);
            ctx.fill();
            // Speech pointer
            ctx.beginPath();
            ctx.moveTo(totalCanvasWidth / 2 - 8, bannerY);
            ctx.lineTo(totalCanvasWidth / 2, bannerY - 8);
            ctx.lineTo(totalCanvasWidth / 2 + 8, bannerY);
            ctx.fill();
          }

          ctx.fillStyle = (frameStyle === "polaroid" || frameStyle === "floating_card" || frameStyle === "glass_panel") ? "#0f172a" : frameTextColor;
          ctx.font = `bold ${Math.round(bannerH * 0.42)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.letterSpacing = "2px";
          ctx.fillText(frameText.toUpperCase(), bannerX + bannerW / 2, bannerY + bannerH / 2);
        }
      }

      if (hasTopBanner) {
        const bannerH = frameTop * 0.72;
        const bannerW = targetSize * 0.88;
        const bannerX = qrOriginX + (targetSize - bannerW) / 2;
        const bannerY = (frameTop - bannerH) / 2;

        ctx.fillStyle = frameColor;
        ctx.beginPath();
        ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 10);
        ctx.fill();

        if (frameStyle === "speech_bubble_top") {
          ctx.beginPath();
          ctx.moveTo(totalCanvasWidth / 2 - 8, bannerY + bannerH);
          ctx.lineTo(totalCanvasWidth / 2, bannerY + bannerH + 8);
          ctx.lineTo(totalCanvasWidth / 2 + 8, bannerY + bannerH);
          ctx.fill();
        }

        ctx.fillStyle = frameTextColor;
        ctx.font = `bold ${Math.round(bannerH * 0.42)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.letterSpacing = "2px";
        ctx.fillText(frameText.toUpperCase(), bannerX + bannerW / 2, bannerY + bannerH / 2);
      }
    },
    [
      payloadString,
      ecLevel,
      bodyShape,
      cornerSquareStyle,
      cornerDotStyle,
      colorMode,
      fgColor1,
      fgColor2,
      gradientAngle,
      bgColor,
      transparentBg,
      customEyeColor,
      eyeColor,
      selectedLogoPreset,
      customLogoUrl,
      logoSize,
      logoMargin,
      logoShieldShape,
      logoShieldRadius,
      logoShieldPadding,
      frameStyle,
      frameText,
      frameColor,
      frameTextColor,
    ]
  );

  useEffect(() => {
    drawQRCode(canvasRef.current, 460);
  }, [drawQRCode]);

  const startRewardedDownload = (format = "png") => {
    setAdFormat(format.toUpperCase());
    setShowRewardedAd(true);
  };

  const handleRewardComplete = () => {
    if (adFormat === "SVG") {
      handleDownloadSVG();
    } else {
      handleDownloadRaster(adFormat.toLowerCase());
    }
  };

  const handleDownloadRaster = async (format = "png") => {
    setDownloading(true);
    try {
      const exportCanvas = document.createElement("canvas");
      await drawQRCode(exportCanvas, exportSize);

      const mime = format === "webp" ? "image/webp" : "image/png";
      const dataUrl = exportCanvas.toDataURL(mime, 1.0);

      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `sarang-qr-code-${Date.now()}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error("Export error:", e);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSVG = () => {
    const qrData = generateQRMatrix(payloadString, ecLevel);
    const size = qrData.size;
    const margin = 3;
    const totalSize = (size + margin * 2) * 10;

    let svgPaths = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (qrData.modules[r][c]) {
          const x = (c + margin) * 10;
          const y = (r + margin) * 10;
          svgPaths += `<rect x="${x}" y="${y}" width="10" height="10" fill="${fgColor1}" />`;
        }
      }
    }

    const svgContent = `<?xml version="1.0" encoding="utf-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" width="${totalSize}" height="${totalSize}">
  <rect width="100%" height="100%" fill="${transparentBg ? "none" : bgColor}"/>
  ${svgPaths}
</svg>`;

    const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sarang-qr-code-${Date.now()}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyClipboard = async () => {
    try {
      const exportCanvas = document.createElement("canvas");
      await drawQRCode(exportCanvas, 1024);
      exportCanvas.toBlob(async (blob) => {
        if (blob) {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        }
      });
    } catch (e) {
      console.error("Clipboard error:", e);
    }
  };

  const handlePrint = () => {
    const w = window.open("");
    if (!w || !canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL("image/png");
    w.document.write(`
      <html>
        <head>
          <title>Print QR Code — Sarang Studio</title>
          <style>
            body { margin:0; display:flex; flex-direction:column; justify-content:center; align-items:center; min-height:100vh; font-family:sans-serif; background:#fff; color:#000; }
            img { max-width:400px; height:auto; box-shadow:0 10px 30px rgba(0,0,0,0.1); border-radius:12px; }
            h2 { margin-bottom: 4px; font-weight: 800; }
            p { color: #666; font-size: 13px; margin-top: 4px; margin-bottom: 24px; }
          </style>
        </head>
        <body>
          <h2>QR Code Print</h2>
          <p>${payloadString}</p>
          <img src="${dataUrl}" onload="window.print();window.close()" />
        </body>
      </html>
    `);
    w.document.close();
  };

  return (
    <div className="relative min-h-screen pt-20 sm:pt-28 pb-20 sm:pb-32 px-3 sm:px-6 md:px-12 lg:px-20 text-slate-900 selection:bg-[#ff6b1a] selection:text-white">
      {/* Background glow */}
      <div className="fixed top-1/4 left-1/2 -translate-x-1/2 w-[350px] sm:w-[600px] md:w-[800px] h-[350px] sm:h-[500px] bg-[#ff6b1a]/5 blur-[120px] sm:blur-[160px] pointer-events-none rounded-full" />

      {/* Header Bar */}
      <div className="max-w-7xl mx-auto mb-4 sm:mb-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/services"
              className="text-[11px] sm:text-xs font-mono uppercase tracking-wider text-white/50 hover:text-[#ff6b1a] transition-colors flex items-center gap-1"
            >
              ← Services
            </Link>
            <span className="text-white/20">/</span>
            <h1 className="text-lg sm:text-2xl font-black uppercase text-white tracking-tight flex items-center gap-1.5">
              QR Code Studio <span className="text-[#ff6b1a]">.</span>
            </h1>
          </div>

          <button
            onClick={handleReset}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] sm:text-xs font-mono text-white/80 hover:text-white transition-all flex items-center gap-1.5"
          >
            <FiRefreshCw size={11} /> Reset
          </button>
        </div>

        {/* Content Type Tabs */}
        <div className="-mx-3 px-3 sm:mx-0 sm:px-0 flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-hide py-3 sm:py-4 mt-1">
          {[
            { id: "website", label: "Website", icon: FiGlobe },
            { id: "whatsapp", label: "WhatsApp Direct", icon: FaWhatsapp, isHighlight: true },
            { id: "text", label: "Text", icon: FiFileText },
            { id: "wifi", label: "Wi-Fi", icon: FiWifi },
            { id: "vcard", label: "vCard Contact", icon: FiUser },
            { id: "social", label: "Social", icon: FiShare2 },
            { id: "email", label: "Email", icon: FiMail },
            { id: "phone", label: "Phone", icon: FiPhone },
          ].map((tab) => {
            const active = contentType === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setContentType(tab.id)}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-all duration-200 flex-shrink-0 ${
                  active
                    ? "bg-[#ff6b1a] text-black font-bold shadow-md shadow-[#ff6b1a]/20"
                    : tab.isHighlight
                    ? "bg-[#25D366]/20 text-[#25D366] hover:bg-[#25D366]/30 border border-[#25D366]/40"
                    : "bg-white/10 text-white/70 hover:text-white hover:bg-white/20 border border-white/10"
                }`}
              >
                <Icon size={13} className={tab.isHighlight && !active ? "text-[#25D366]" : ""} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left Column: Step 1 & Step 2 */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* STEP 1: Content Card */}
          <div className="p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-xl text-slate-900 relative">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-[#0f172a] text-white font-black text-sm flex items-center justify-center font-mono">
                  1
                </span>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">Complete the content</h2>
              </div>
            </div>

            {/* Type: WhatsApp */}
            {contentType === "whatsapp" && (
              <div className="flex flex-col gap-4">
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase tracking-wider block mb-1.5">
                    WhatsApp Phone Number (with Country Code)
                  </label>
                  <input
                    type="tel"
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="e.g. 919447725644"
                    className="w-full bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] focus:ring-1 focus:ring-[#ff6b1a] rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all font-mono"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Format: Country code + phone number (No spaces or symbols).
                  </p>
                </div>

                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase tracking-wider block mb-1.5">
                    Pre-filled Message (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={whatsappMessage}
                    onChange={(e) => setWhatsappMessage(e.target.value)}
                    placeholder="Hi Sarang, I loved your portfolio..."
                    className="w-full bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] focus:ring-1 focus:ring-[#ff6b1a] rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all resize-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLogoPreset("whatsapp");
                      setLogoShieldShape("square");
                    }}
                    className="text-xs font-semibold text-slate-700 hover:text-[#ff6b1a] flex items-center gap-1.5 transition-colors"
                  >
                    <FaWhatsapp size={14} /> Add WhatsApp Logo to QR
                  </button>
                  <a
                    href={payloadString}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[#ff6b1a] hover:underline flex items-center gap-1"
                  >
                    Test Link <FiExternalLink size={12} />
                  </a>
                </div>
              </div>
            )}

            {/* Type: Website */}
            {contentType === "website" && (
              <div className="flex flex-col gap-3">
                <label className="text-xs text-slate-700 font-semibold uppercase tracking-wider flex items-center justify-between">
                  <span>Enter your Website or Link</span>
                  <button
                    onClick={handlePasteUrl}
                    className="text-[#ff6b1a] hover:underline flex items-center gap-1 normal-case font-sans text-xs font-bold"
                  >
                    <FiCopy size={12} /> Paste
                  </button>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://yourwebsite.com or WhatsApp link..."
                    className="w-full bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] focus:ring-2 focus:ring-[#ff6b1a]/20 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all"
                  />
                </div>
              </div>
            )}

            {/* Type: Text */}
            {contentType === "text" && (
              <div className="flex flex-col gap-3">
                <label className="text-xs text-slate-700 font-semibold uppercase tracking-wider">
                  Enter Plain Text or Note
                </label>
                <textarea
                  rows={4}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Enter message, code snippet, or formatted text..."
                  className="w-full bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] focus:ring-2 focus:ring-[#ff6b1a]/20 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none resize-none transition-all"
                />
              </div>
            )}

            {/* Type: Wi-Fi */}
            {contentType === "wifi" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-slate-700 font-semibold uppercase">Network Name (SSID)</label>
                  <input
                    type="text"
                    value={wifiData.ssid}
                    onChange={(e) => setWifiData({ ...wifiData, ssid: e.target.value })}
                    placeholder="e.g. MyHome-WiFi"
                    className="bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-slate-700 font-semibold uppercase">Password</label>
                  <input
                    type="text"
                    value={wifiData.pass}
                    onChange={(e) => setWifiData({ ...wifiData, pass: e.target.value })}
                    placeholder="WPA/WPA2 password"
                    className="bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-slate-700 font-semibold uppercase">Encryption</label>
                  <select
                    value={wifiData.enc}
                    onChange={(e) => setWifiData({ ...wifiData, enc: e.target.value })}
                    className="bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  >
                    <option value="WPA">WPA / WPA2 (Recommended)</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">None (Open Network)</option>
                  </select>
                </div>
                <div className="flex items-center gap-3 pt-6">
                  <input
                    type="checkbox"
                    id="wifi-hidden"
                    checked={wifiData.hidden}
                    onChange={(e) => setWifiData({ ...wifiData, hidden: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#ff6b1a]"
                  />
                  <label htmlFor="wifi-hidden" className="text-xs text-slate-700 font-medium">
                    Hidden SSID Network
                  </label>
                </div>
              </div>
            )}

            {/* Type: vCard */}
            {contentType === "vcard" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">Full Name</label>
                  <input
                    type="text"
                    value={vcardData.fn}
                    onChange={(e) => setVcardData({ ...vcardData, fn: e.target.value })}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">Phone Number</label>
                  <input
                    type="text"
                    value={vcardData.phone}
                    onChange={(e) => setVcardData({ ...vcardData, phone: e.target.value })}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">Email</label>
                  <input
                    type="email"
                    value={vcardData.email}
                    onChange={(e) => setVcardData({ ...vcardData, email: e.target.value })}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">Company / Org</label>
                  <input
                    type="text"
                    value={vcardData.org}
                    onChange={(e) => setVcardData({ ...vcardData, org: e.target.value })}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-slate-700 font-semibold uppercase">Website / Portfolio</label>
                  <input
                    type="url"
                    value={vcardData.url}
                    onChange={(e) => setVcardData({ ...vcardData, url: e.target.value })}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
              </div>
            )}

            {/* Type: Social */}
            {contentType === "social" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">Platform</label>
                  <select
                    value={socialData.platform}
                    onChange={(e) => setSocialData({ ...socialData, platform: e.target.value })}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  >
                    <option value="whatsapp">WhatsApp (Phone Number)</option>
                    <option value="instagram">Instagram</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="github">GitHub</option>
                    <option value="twitter">X / Twitter</option>
                    <option value="youtube">YouTube Channel</option>
                    <option value="telegram">Telegram</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">
                    {socialData.platform === "whatsapp" ? "Phone with Country Code" : "Username / Handle"}
                  </label>
                  <input
                    type="text"
                    value={socialData.username}
                    onChange={(e) => setSocialData({ ...socialData, username: e.target.value })}
                    placeholder={socialData.platform === "whatsapp" ? "919447725644" : "username"}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
              </div>
            )}

            {/* Type: Email */}
            {contentType === "email" && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-700 font-semibold uppercase">Recipient Email</label>
                    <input
                      type="email"
                      value={emailData.email}
                      onChange={(e) => setEmailData({ ...emailData, email: e.target.value })}
                      className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-sm outline-none text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-700 font-semibold uppercase">Subject</label>
                    <input
                      type="text"
                      value={emailData.subject}
                      onChange={(e) => setEmailData({ ...emailData, subject: e.target.value })}
                      className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-sm outline-none text-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">Pre-filled Message Body</label>
                  <textarea
                    rows={2}
                    value={emailData.body}
                    onChange={(e) => setEmailData({ ...emailData, body: e.target.value })}
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-sm outline-none resize-none text-slate-900"
                  />
                </div>
              </div>
            )}

            {/* Type: Phone */}
            {contentType === "phone" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">Phone Number</label>
                  <input
                    type="tel"
                    value={phoneData.phone}
                    onChange={(e) => setPhoneData({ ...phoneData, phone: e.target.value })}
                    placeholder="+91 9447725644"
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-700 font-semibold uppercase">SMS Text (Optional)</label>
                  <input
                    type="text"
                    value={phoneData.sms}
                    onChange={(e) => setPhoneData({ ...phoneData, sms: e.target.value })}
                    placeholder="Prefilled SMS text..."
                    className="w-full mt-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none text-slate-900"
                  />
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: Design your QR Card */}
          <div className="p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-xl text-slate-900 relative">
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-[#0f172a] text-white font-black text-sm flex items-center justify-center font-mono">
                  2
                </span>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">Design your QR</h2>
              </div>
            </div>

            {/* Design Sub-Tabs */}
            <div className="-mx-2 px-2 sm:mx-0 sm:px-0 flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-hide mb-6 sm:mb-8 border-b border-slate-100 pb-3 sm:pb-4">
              {[
                { id: "logo", label: "Logo" },
                { id: "shape", label: "Shape & Dots" },
                { id: "colors", label: "Colors" },
                { id: "frame", label: "Frame" },
              ].map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => setDesignTab(sub.id)}
                  className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold tracking-wide transition-all whitespace-nowrap flex-shrink-0 ${
                    designTab === sub.id
                      ? "bg-blue-50 text-blue-600 font-bold"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {/* TAB: SHAPE & DOTS */}
            {designTab === "shape" && (
              <div className="flex flex-col gap-6 sm:gap-7">
                {/* Body Dot Pattern */}
                <div>
                  <h3 className="text-xs font-bold text-slate-800 tracking-wide mb-2.5 sm:mb-3">
                    Body Dot Pattern
                  </h3>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
                    {BODY_DOT_STYLES.map((st) => {
                      const active = bodyShape === st.id;
                      return (
                        <button
                          key={st.id}
                          onClick={() => setBodyShape(st.id)}
                          className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border text-center flex flex-col items-center justify-center gap-2 transition-all ${
                            active
                              ? "border-blue-500 bg-blue-50/60 ring-1 ring-blue-500"
                              : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="h-6 flex items-center justify-center">
                            {st.renderIcon}
                          </div>
                          <span className={`text-[11px] sm:text-xs font-medium ${active ? "text-blue-700 font-bold" : "text-slate-700"}`}>
                            {st.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Corner Square Style */}
                <div>
                  <h3 className="text-xs font-bold text-slate-800 tracking-wide mb-2.5 sm:mb-3">
                    Corner Square Style
                  </h3>
                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    {CORNER_SQUARE_STYLES.map((cs) => {
                      const active = cornerSquareStyle === cs.id;
                      return (
                        <button
                          key={cs.id}
                          onClick={() => setCornerSquareStyle(cs.id)}
                          className={`p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border text-center flex flex-col items-center justify-center gap-2 transition-all ${
                            active
                              ? "border-blue-500 bg-blue-50/60 ring-1 ring-blue-500"
                              : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="h-6 flex items-center justify-center">
                            {cs.renderIcon}
                          </div>
                          <span className={`text-[11px] sm:text-xs font-medium ${active ? "text-blue-700 font-bold" : "text-slate-700"}`}>
                            {cs.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Corner Dot Style */}
                <div>
                  <h3 className="text-xs font-bold text-slate-800 tracking-wide mb-2.5 sm:mb-3">
                    Corner Dot Style (Eye)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                    {CORNER_DOT_STYLES.map((cd) => {
                      const active = cornerDotStyle === cd.id;
                      return (
                        <button
                          key={cd.id}
                          onClick={() => setCornerDotStyle(cd.id)}
                          className={`p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border text-center flex flex-col items-center justify-center gap-2 transition-all ${
                            active
                              ? "border-blue-500 bg-blue-50/60 ring-1 ring-blue-500"
                              : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="h-6 flex items-center justify-center">
                            {cd.renderIcon}
                          </div>
                          <span className={`text-[11px] sm:text-xs font-medium ${active ? "text-blue-700 font-bold" : "text-slate-700"}`}>
                            {cd.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: FRAME */}
            {designTab === "frame" && (
              <div className="flex flex-col gap-5 sm:gap-6">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 tracking-wide mb-2.5 sm:mb-3">
                    Frame Style
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                    {FRAME_STYLES.map((fr) => {
                      const active = frameStyle === fr.id;
                      return (
                        <button
                          key={fr.id}
                          onClick={() => setFrameStyle(fr.id)}
                          className={`p-3 sm:p-3.5 rounded-xl border text-center transition-all ${
                            active
                              ? "border-blue-500 bg-blue-50/60 ring-1 ring-blue-500 text-blue-700 font-bold"
                              : "border-slate-200 bg-slate-50/50 hover:bg-slate-100 text-slate-700 font-medium"
                          }`}
                        >
                          <p className="text-xs sm:text-sm">{fr.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Callout Text & Colors */}
                {frameStyle !== "none" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 border-t border-slate-100 pt-4">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-700">Call-to-Action Text</label>
                      <input
                        type="text"
                        value={frameText}
                        onChange={(e) => setFrameText(e.target.value)}
                        placeholder="e.g. SCAN ME, VISIT US, CONNECT"
                        className="w-full mt-1 bg-slate-50 border border-slate-300 focus:border-[#ff6b1a] rounded-xl px-4 py-2 text-sm outline-none font-bold uppercase text-slate-900"
                      />
                    </div>

                    <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-slate-700">Frame Color</p>
                        <p className="text-xs sm:text-sm font-mono font-bold text-slate-900">{frameColor}</p>
                      </div>
                      <input
                        type="color"
                        value={frameColor}
                        onChange={(e) => setFrameColor(e.target.value)}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg cursor-pointer bg-transparent border-0"
                      />
                    </div>

                    <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-slate-700">Text Color</p>
                        <p className="text-xs sm:text-sm font-mono font-bold text-slate-900">{frameTextColor}</p>
                      </div>
                      <input
                        type="color"
                        value={frameTextColor}
                        onChange={(e) => setFrameTextColor(e.target.value)}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg cursor-pointer bg-transparent border-0"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: LOGO */}
            {designTab === "logo" && (
              <div className="flex flex-col gap-5 sm:gap-6">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 tracking-wide mb-2.5 sm:mb-3">
                    Brand Logo Presets
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                    {PRESET_LOGOS.map((p) => {
                      const Icon = p.icon;
                      const active = selectedLogoPreset === p.id && !customLogoUrl;
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            setSelectedLogoPreset(active ? null : p.id);
                            setCustomLogoUrl(null);
                          }}
                          className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border flex items-center gap-2 sm:gap-2.5 text-left transition-all ${
                            active
                              ? "border-blue-500 bg-blue-50/60 ring-1 ring-blue-500"
                              : "border-slate-200 bg-slate-50/50 hover:bg-slate-100 text-slate-700"
                          }`}
                        >
                          <Icon size={16} style={{ color: p.color }} />
                          <span className="text-[11px] sm:text-xs font-semibold truncate">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-bold text-slate-800 tracking-wide mb-2.5 sm:mb-3">
                    Upload Custom Logo / Icon
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    <label className="cursor-pointer px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[11px] sm:text-xs font-semibold tracking-wide flex items-center gap-2 transition-all text-slate-800">
                      <FiUpload size={14} className="text-[#ff6b1a]" />
                      <span>Choose Image (PNG, SVG, JPG)</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="sr-only"
                      />
                    </label>

                    {(customLogoUrl || selectedLogoPreset) && (
                      <button
                        onClick={() => {
                          setCustomLogoUrl(null);
                          setSelectedLogoPreset(null);
                        }}
                        className="text-xs text-red-600 hover:text-red-700 font-semibold"
                      >
                        Remove Logo
                      </button>
                    )}
                  </div>
                </div>

                {/* LOGO BACKGROUND SHAPE & ADJUSTMENT */}
                {(customLogoUrl || selectedLogoPreset) && (
                  <div className="flex flex-col gap-4 border-t border-slate-100 pt-4">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 tracking-wide mb-2">
                        Logo Background Shield Shape
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {LOGO_SHIELD_OPTIONS.map((sh) => {
                          const active = logoShieldShape === sh.id;
                          return (
                            <button
                              key={sh.id}
                              onClick={() => {
                                setLogoShieldShape(sh.id);
                                if (sh.id === "square") setLogoShieldRadius(0);
                                if (sh.id === "rounded" && logoShieldRadius === 0) setLogoShieldRadius(20);
                              }}
                              className={`py-2 px-2.5 rounded-xl border text-center text-[11px] sm:text-xs font-semibold transition-all ${
                                active
                                  ? "border-blue-500 bg-blue-50 text-blue-700 font-bold ring-1 ring-blue-500"
                                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              {sh.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      {/* Logo Size */}
                      <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                        <div className="flex justify-between text-xs font-semibold text-slate-700">
                          <span>Logo Size</span>
                          <span className="text-[#ff6b1a]">{logoSize}%</span>
                        </div>
                        <input
                          type="range"
                          min="15"
                          max="26"
                          value={logoSize}
                          onChange={(e) => setLogoSize(Number(e.target.value))}
                          className="w-full accent-[#ff6b1a]"
                        />
                      </div>

                      {/* Shield Padding */}
                      {logoShieldShape !== "none" && (
                        <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                          <div className="flex justify-between text-xs font-semibold text-slate-700">
                            <span>Shield Margin / Padding</span>
                            <span className="text-[#ff6b1a]">{logoShieldPadding}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="35"
                            value={logoShieldPadding}
                            onChange={(e) => setLogoShieldPadding(Number(e.target.value))}
                            className="w-full accent-[#ff6b1a]"
                          />
                        </div>
                      )}

                      {/* Corner Rounding Slider */}
                      {logoShieldShape === "rounded" && (
                        <div className="sm:col-span-2 p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                          <div className="flex justify-between text-xs font-semibold text-slate-700">
                            <span>Corner Rounding (Curvature)</span>
                            <span className="text-[#ff6b1a]">{logoShieldRadius}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="45"
                            value={logoShieldRadius}
                            onChange={(e) => setLogoShieldRadius(Number(e.target.value))}
                            className="w-full accent-[#ff6b1a]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: COLORS */}
            {designTab === "colors" && (
              <div className="flex flex-col gap-5 sm:gap-6">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 tracking-wide mb-2.5 sm:mb-3">
                    Color Presets
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                    {COLOR_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        onClick={() => applyColorPreset(p)}
                        className="p-2 sm:p-2.5 rounded-xl border border-slate-200 hover:border-slate-400 bg-slate-50/50 text-left flex items-center gap-2 transition-all group"
                      >
                        <div
                          className="w-4 h-4 sm:w-5 sm:h-5 rounded-full border border-slate-300 flex-shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${p.fg1}, ${p.fg2})`,
                          }}
                        />
                        <span className="text-[11px] sm:text-xs font-medium text-slate-800 truncate">
                          {p.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Mode Selector */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "solid", label: "Solid" },
                    { id: "linear", label: "Linear Grad" },
                    { id: "radial", label: "Radial Grad" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setColorMode(m.id)}
                      className={`py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border transition-all text-center ${
                        colorMode === m.id
                          ? "bg-[#0f172a] text-white border-[#0f172a]"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Color Pickers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-600">Foreground Color 1</p>
                      <p className="text-xs sm:text-sm font-mono font-bold text-slate-900">{fgColor1}</p>
                    </div>
                    <input
                      type="color"
                      value={fgColor1}
                      onChange={(e) => setFgColor1(e.target.value)}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                  </div>

                  {colorMode !== "solid" && (
                    <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-slate-600">Foreground Color 2</p>
                        <p className="text-xs sm:text-sm font-mono font-bold text-slate-900">{fgColor2}</p>
                      </div>
                      <input
                        type="color"
                        value={fgColor2}
                        onChange={(e) => setFgColor2(e.target.value)}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg cursor-pointer bg-transparent border-0"
                      />
                    </div>
                  )}

                  <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-600">Background</p>
                      <p className="text-xs sm:text-sm font-mono font-bold text-slate-900">
                        {transparentBg ? "Transparent" : bgColor}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setTransparentBg(!transparentBg)}
                        className={`text-[10px] px-2 py-1 rounded font-semibold border ${
                          transparentBg
                            ? "bg-blue-100 border-blue-400 text-blue-700"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        Alpha
                      </button>
                      {!transparentBg && (
                        <input
                          type="color"
                          value={bgColor}
                          onChange={(e) => setBgColor(e.target.value)}
                          className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg cursor-pointer bg-transparent border-0"
                        />
                      )}
                    </div>
                  </div>

                  <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-600">Custom Eye Color</p>
                      <p className="text-xs sm:text-sm font-mono font-bold text-slate-900">
                        {customEyeColor ? eyeColor : "Matched"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCustomEyeColor(!customEyeColor)}
                        className={`text-[10px] px-2 py-1 rounded font-semibold border ${
                          customEyeColor
                            ? "bg-blue-100 border-blue-400 text-blue-700"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {customEyeColor ? "Custom" : "Auto"}
                      </button>
                      {customEyeColor && (
                        <input
                          type="color"
                          value={eyeColor}
                          onChange={(e) => setEyeColor(e.target.value)}
                          className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg cursor-pointer bg-transparent border-0"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Step 3 Download & Live Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 flex flex-col gap-6">
          <div className="p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-xl text-slate-900 relative overflow-hidden flex flex-col items-center">
            {/* Step 3 Header */}
            <div className="w-full flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <span className="w-7 h-7 rounded-full bg-[#0f172a] text-white font-black text-sm flex items-center justify-center font-mono">
                  3
                </span>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">Download your QR</h2>
              </div>
              <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 sm:px-2.5 py-1 rounded-full border border-emerald-200">
                Ready to scan
              </span>
            </div>

            {/* Live Canvas Preview Frame */}
            <div className="w-full max-w-[260px] sm:max-w-[280px] mx-auto relative group p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200 shadow-inner flex flex-col items-center justify-center">
              <canvas
                ref={canvasRef}
                className="max-w-full h-auto rounded-lg shadow-md transition-transform duration-300 group-hover:scale-[1.02]"
                style={{ width: "240px", height: "auto" }}
              />

              {/* Live Scan Simulator Overlay */}
              {showSimulateScan && (
                <div className="absolute inset-0 bg-slate-900/95 backdrop-blur-md rounded-xl sm:rounded-2xl p-4 sm:p-6 flex flex-col justify-center items-center text-center animate-fadeIn z-20 text-white">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#ff6b1a]/20 border border-[#ff6b1a] text-[#ff6b1a] flex items-center justify-center mb-2.5 sm:mb-3">
                    <FiEye size={20} />
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider">Scanner Decoded!</h4>
                  <p className="text-[11px] sm:text-xs text-white/70 mt-2 font-mono break-all line-clamp-3 bg-white/10 p-2 sm:p-2.5 rounded-lg border border-white/10 w-full text-left">
                    {payloadString}
                  </p>
                  <div className="flex items-center gap-2 mt-3 sm:mt-4">
                    <a
                      href={payloadString}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#ff6b1a] text-black text-[11px] sm:text-xs font-bold flex items-center gap-1.5"
                    >
                      Open Action <FiExternalLink size={11} />
                    </a>
                    <button
                      onClick={() => setShowSimulateScan(false)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 text-white text-[11px] sm:text-xs font-mono"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Preview Action Bar */}
            <div className="w-full flex items-center justify-between text-xs text-slate-500 mt-3 sm:mt-4 px-1 sm:px-2">
              <button
                onClick={() => setShowSimulateScan(!showSimulateScan)}
                className="hover:text-[#ff6b1a] transition-colors flex items-center gap-1.5 font-semibold text-[11px] sm:text-xs text-slate-700"
              >
                <FiZap size={13} className="text-[#ff6b1a]" /> Simulate Scan
              </button>
              <span className="font-mono text-[10px] sm:text-[11px] text-emerald-700 font-semibold">100% Readable</span>
            </div>

            {/* Big Action Buttons */}
            <div className="w-full flex flex-col gap-2.5 sm:gap-3 mt-4 sm:mt-6">
              {/* Primary Download Button with Rewarded Sponsor Flow */}
              <button
                disabled={downloading}
                onClick={() => startRewardedDownload("png")}
                className="w-full py-3.5 sm:py-4 px-4 sm:px-6 rounded-xl sm:rounded-2xl bg-[#0f172a] hover:bg-[#ff6b1a] text-white hover:text-black font-black text-xs sm:text-sm uppercase tracking-wider transition-all duration-300 shadow-xl flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                <FiDownload size={16} />
                {downloading ? "Generating Image..." : "Download QR (PNG)"}
              </button>

              {/* Multi-format export grid */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                <button
                  onClick={() => startRewardedDownload("svg")}
                  className="py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] sm:text-xs font-semibold text-slate-800 transition-all flex items-center justify-center gap-1"
                  title="Scalable Vector Graphics"
                >
                  <FiDownload size={12} className="text-[#ff6b1a]" /> SVG
                </button>
                <button
                  onClick={() => startRewardedDownload("webp")}
                  className="py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] sm:text-xs font-semibold text-slate-800 transition-all flex items-center justify-center gap-1"
                >
                  <FiDownload size={12} className="text-[#ff6b1a]" /> WEBP
                </button>
                <button
                  onClick={handleCopyClipboard}
                  className="py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] sm:text-xs font-semibold text-slate-800 transition-all flex items-center justify-center gap-1"
                >
                  {copied ? <FiCheck size={13} className="text-emerald-600" /> : <FiCopy size={12} className="text-[#ff6b1a]" />}
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>

              {/* Print Button */}
              <button
                onClick={handlePrint}
                className="w-full py-2 sm:py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] sm:text-xs font-medium text-slate-600 hover:text-slate-900 transition-all flex items-center justify-center gap-1.5"
              >
                <FiPrinter size={13} /> Print QR Code Sheet
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Google AdSense Unit (QR Studio Banner: 6203517049) */}
      <div className="max-w-5xl mx-auto px-4 mt-6">
        <GoogleAd adSlot="6203517049" adFormat="auto" />
      </div>

      {/* Rewarded Ad Modal */}
      <RewardedAdModal
        isOpen={showRewardedAd}
        onClose={() => setShowRewardedAd(false)}
        onRewardComplete={handleRewardComplete}
        serviceName="QR Code Studio"
        formatName={adFormat}
      />
    </div>
  );
}
