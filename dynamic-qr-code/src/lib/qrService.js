import { supabase, isSupabaseConfigured } from "./supabase";
import { getSlugCache, setSlugCache, invalidateSlugCache } from "./redisCache";

const LOCAL_STORAGE_KEY = "DICODE_QR_CODES_STORE";
const DELETED_SLUGS_KEY = "DICODE_DELETED_SLUGS";

// Helper for permanent deleted items blacklist
export const getDeletedSlugs = () => {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(DELETED_SLUGS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
};

export const addDeletedSlug = (slug, id) => {
  if (typeof window === "undefined") return;
  try {
    const set = getDeletedSlugs();
    if (slug) set.add(slug.toLowerCase().trim());
    if (id) set.add(String(id));
    localStorage.setItem(DELETED_SLUGS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {
    console.error("Failed to add deleted slug:", e);
  }
};

// Helper for user-scoped local storage keys
export const getUserStorageKey = (user = null) => {
  const uid = user?.id || user?.userCode;
  if (!uid) return null;
  return `DICODE_QR_CODES_${uid}`;
};

// Get all raw local records for public slug resolution & redirects
export const getAllLocalQRRecords = () => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

// Helper to strip any localhost / local network test records from store
function sanitizeLocalhostItems(items) {
  if (!Array.isArray(items)) return items;
  return items.map((item) => {
    if (!item) return item;
    let modified = false;
    let cleanedRecentScans = item.analytics?.recentScans;
    if (Array.isArray(cleanedRecentScans)) {
      const origLen = cleanedRecentScans.length;
      cleanedRecentScans = cleanedRecentScans.filter((s) => {
        const loc = (s.location || '').toLowerCase();
        const ref = (s.referrer || s.referer || '').toLowerCase();
        return !loc.includes('local network') && !loc.includes('localhost') && !ref.includes('localhost') && !ref.includes('127.0.0.1');
      });
      if (cleanedRecentScans.length !== origLen) {
        modified = true;
      }
    }
    if (modified && cleanedRecentScans.length === 0 && (item.scan_count || 0) > 0) {
      return {
        ...item,
        scan_count: 0,
        today_scans: 0,
        analytics: {
          ...item.analytics,
          referrers: {},
          locations: {},
          devices: {},
          recentScans: [],
        },
      };
    }
    if (modified) {
      return {
        ...item,
        analytics: {
          ...item.analytics,
          recentScans: cleanedRecentScans,
        },
      };
    }
    return item;
  });
}

// Helper for local store - Strictly User-Scoped
export const getLocalStore = (user = null) => {
  if (typeof window === "undefined") return [];
  try {
    const userKey = getUserStorageKey(user);
    if (userKey) {
      const raw = localStorage.getItem(userKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return sanitizeLocalhostItems(parsed);
      }
    }

    // If user provided, check legacy storage and migrate ONLY items belonging to this user
    if (user) {
      const legacyRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (legacyRaw) {
        const legacyItems = JSON.parse(legacyRaw);
        if (Array.isArray(legacyItems)) {
          const uid = user.id;
          const ucode = user.userCode || user.id;
          const uemail = user.email ? user.email.toLowerCase() : null;
          const filtered = legacyItems.filter((item) => {
            if (!item) return false;
            if (item.user_id && item.user_id === uid) return true;
            if (item.user_code && item.user_code === ucode) return true;
            if (uemail && item.user_email && item.user_email.toLowerCase() === uemail) return true;
            return false;
          });
          const sanitized = sanitizeLocalhostItems(filtered);
          if (sanitized.length > 0 && userKey) {
            localStorage.setItem(userKey, JSON.stringify(sanitized));
          }
          return sanitized;
        }
      }
    }

    // Guest users have no persistent user library
    return [];
  } catch {
    return [];
  }
};

export const saveLocalStore = (items, user = null) => {
  if (typeof window === "undefined") return;
  try {
    const userKey = getUserStorageKey(user);
    if (userKey) {
      localStorage.setItem(userKey, JSON.stringify(items));
    }

    // Also update global store for public resolution
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : [];
      const itemSlugs = new Set((items || []).map((i) => i.slug));
      const filteredExisting = existing.filter((item) => !itemSlugs.has(item.slug));
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify([...items, ...filteredExisting]));
    } catch {}
  } catch (e) {
    console.error("Local storage error:", e);
  }
};

/**
 * Generate a random URL-friendly short slug (e.g. "a9f2z")
 */
export function generateRandomSlug(length = 6) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Real-time check if a slug is available or taken (Instagram style).
 * Checks reserved routes, local storage, and Supabase dynamic_qr_codes table.
 * If taken, suggests 3 alternatives using `-`.
 */
export async function checkSlugAvailability(rawSlug) {
  const clean = (rawSlug || '').toLowerCase().trim().replace(/[^a-z0-9-_]/g, '');
  if (!clean) {
    return { status: 'idle', available: true, cleanSlug: '' };
  }

  if (clean.length < 2) {
    return { status: 'invalid', available: false, message: 'Slug must be at least 2 characters', cleanSlug: clean };
  }

  const reserved = [
    'open', 'dashboard', 'dasbord', 'admin', 'auth', 'api', 'login', 'signup',
    'r', 'qr', 'wa', 'yt', 'em', 'ph', 'wi', 'vc', 'tx', 'soc', 'preview', 'static'
  ];

  if (reserved.includes(clean)) {
    const suggestions = [`${clean}-1`, `${clean}-qr`, `${clean}-go`];
    return {
      status: 'taken',
      available: false,
      message: `"${clean}" is a reserved system path.`,
      cleanSlug: clean,
      suggestions,
    };
  }

  // 1. Direct Server-Side check against Supabase database
  let existsOnServer = false;
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase
        .from('dynamic_qr_codes')
        .select('id, slug')
        .eq('slug', clean)
        .limit(1);

      if (!error && data && data.length > 0) {
        existsOnServer = true;
      }
    } catch (err) {
      console.warn('Server slug check error:', err);
    }
  }

  // 2. Safe local store fallback check
  let existsInLocal = false;
  try {
    const localList = getLocalStore();
    existsInLocal = Array.isArray(localList) && localList.some((item) => item?.slug && item.slug.toLowerCase().trim() === clean);
  } catch {}

  if (existsOnServer || existsInLocal) {
    const rand2 = Math.random().toString(36).substring(2, 5);
    const suggestions = [
      `${clean}-1`,
      `${clean}-qr`,
      `${clean}-${rand2}`,
    ];
    return {
      status: 'taken',
      available: false,
      message: `"${clean}" is already taken.`,
      cleanSlug: clean,
      suggestions,
    };
  }

  return {
    status: 'available',
    available: true,
    message: `"${clean}" is available!`,
    cleanSlug: clean,
  };
}

/**
 * Generate a unique user identification code
 */
export function generateUserCode() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `usr_${suffix}`;
}

/**
 * Get unique user dashboard code if authenticated
 */
export function getUserDashboardCode(user = null) {
  if (user?.userCode) return user.userCode;
  if (user?.id) return user.id;

  if (typeof window === "undefined") return null;

  try {
    const session = localStorage.getItem("DICODE_USER_SESSION");
    if (session) {
      const parsed = JSON.parse(session);
      if (parsed.userCode) return parsed.userCode;
      if (parsed.id) return parsed.id;
    }
  } catch {}

  const code = localStorage.getItem("DICODE_USER_CODE");
  if (code && code !== "66666" && !code.startsWith("usr_default")) {
    return code;
  }
  return null;
}

/**
 * Hash password securely in browser using SHA-256
 */
export async function hashPassword(password) {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const msgUint8 = new TextEncoder().encode(password);
      const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch {}
  }
  return btoa(password);
}

/**
 * Find user record directly from Supabase public.qr_users table
 */
export async function findUserInDB(emailOrCode) {
  if (!isSupabaseConfigured() || !supabase) return null;
  try {
    const val = String(emailOrCode).trim().toLowerCase();
    const isEmail = val.includes("@");
    const query = supabase.from("qr_users").select("*");
    const { data, error } = isEmail
      ? await query.eq("email", val).maybeSingle()
      : await query.eq("user_code", val).maybeSingle();
    if (!error && data) return data;
  } catch (err) {
    console.warn("Error finding user in DB:", err);
  }
  return null;
}

/**
 * Register or update user in Supabase public.qr_users table
 */
export async function saveUserToDB({ email, passwordHash, name, userCode, authUserId = null }) {
  if (!isSupabaseConfigured() || !supabase) return null;
  try {
    const record = {
      email: email.trim().toLowerCase(),
      name: name || email.split("@")[0],
      user_code: userCode,
      password_hash: passwordHash,
      auth_user_id: authUserId,
      last_login: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("qr_users")
      .upsert(record, { onConflict: "email" })
      .select()
      .maybeSingle();

    if (!error && data) return data;
  } catch (err) {
    console.warn("Error saving user to DB:", err);
  }
  return null;
}

/**
 * Update user last login in public.qr_users
 */
export async function updateUserLastLogin(userCodeOrEmail) {
  if (!isSupabaseConfigured() || !supabase) return;
  try {
    const isEmail = String(userCodeOrEmail).includes("@");
    const query = supabase
      .from("qr_users")
      .update({ last_login: new Date().toISOString() });

    if (isEmail) {
      await query.eq("email", userCodeOrEmail.toLowerCase());
    } else {
      await query.eq("user_code", userCodeOrEmail);
    }
  } catch {}
}

/**
 * Ensure URL has http/https protocol if it is a web address
 */
export function sanitizeUrl(url) {
  if (!url) return "";
  let trimmed = url.trim();
  if (
    trimmed.startsWith("WIFI:") ||
    trimmed.startsWith("BEGIN:VCARD") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:")
  ) {
    return trimmed;
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = "https://" + trimmed;
  }
  return trimmed;
}

/**
 * Get dedicated route prefix by QR content type:
 * - /r/em for email
 * - /r/yt for appopener / youtube
 * - /r/wa for whatsapp
 * - /r/ph for phone call
 * - /r/wi for wifi
 * - /r/vc for vcard
 * - /r/tx for text
 * - /r/qr for standard website url
 */
export function getDedicatedPrefix(contentType = 'url') {
  const type = (contentType || 'url').toLowerCase();
  switch (type) {
    case 'email':
      return 'em';
    case 'appopener':
      return 'yt';
    case 'whatsapp':
      return 'wa';
    case 'social':
      return 'soc';
    case 'phone':
      return 'ph';
    case 'wifi':
      return 'wi';
    case 'vcard':
      return 'vc';
    case 'text':
      return 'tx';
    case 'url':
    default:
      return 'qr';
  }
}

export function getDedicatedRedirectPath(contentType, slug) {
  const p = getDedicatedPrefix(contentType);
  const cleanSlug = (slug || '').trim();
  return cleanSlug ? `/r/${p}/${cleanSlug}` : `/r/${p}`;
}

export function getDedicatedRedirectUrl(arg1, arg2, arg3) {
  let contentType = 'url';
  let slug = '';
  let baseUrl = '';

  // Handle both signatures:
  // 1) (contentType, slug, baseUrl)
  // 2) (baseUrl, slug, contentType)
  if (typeof arg1 === 'string' && (arg1.startsWith('http://') || arg1.startsWith('https://') || arg1.includes('localhost') || arg1.includes('qrwalla.in'))) {
    baseUrl = arg1;
    slug = typeof arg2 === 'string' ? arg2 : '';
    contentType = typeof arg3 === 'string' ? arg3 : 'url';
  } else {
    contentType = typeof arg1 === 'string' ? arg1 : 'url';
    slug = typeof arg2 === 'string' ? arg2 : '';
    baseUrl = typeof arg3 === 'string' ? arg3 : '';
  }

  let host = baseUrl || (typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://qrwalla.in');
  if (!host || host === 'url' || (!host.includes('://') && !host.includes('.'))) {
    host = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://qrwalla.in';
  }
  host = host.replace(/\/+$/, '');

  return `${host}${getDedicatedRedirectPath(contentType, slug)}`;
}

/**
 * Identify referring platform from URL query params, HTTP Referrer, and In-App User-Agent
 */
export function parseReferrer(rawReferrer = "") {
  const ref = (rawReferrer || "").toLowerCase();
  const ua = typeof navigator !== "undefined" ? (navigator.userAgent || "").toLowerCase() : "";
  const search = typeof window !== "undefined" ? (window.location.search || "").toLowerCase() : "";

  let srcParam = "";
  if (typeof window !== "undefined" && window.location.search) {
    try {
      const params = new URLSearchParams(window.location.search);
      srcParam = (
        params.get("utm_source") ||
        params.get("ref") ||
        params.get("source") ||
        params.get("from") ||
        ""
      ).toLowerCase();
      if (!srcParam) {
        if (params.has("igshid")) srcParam = "instagram";
        else if (params.has("fbclid")) srcParam = "facebook";
        else if (params.has("gclid")) srcParam = "google";
        else if (params.has("twclid")) srcParam = "twitter";
        else if (params.has("ttclid")) srcParam = "tiktok";
      }
    } catch {}
  }

  const combined = `${srcParam} ${ref} ${ua} ${search}`;

  if (combined.includes("instagram") || combined.includes("ig_")) return "Instagram";
  if (combined.includes("whatsapp") || combined.includes("wa.me")) return "WhatsApp";
  if (combined.includes("youtube") || combined.includes("youtu.be") || srcParam === "yt") return "YouTube";
  if (combined.includes("t.co") || combined.includes("twitter") || combined.includes("x.com") || srcParam === "x") return "Twitter / X";
  if (combined.includes("telegram") || combined.includes("t.me") || combined.includes("tg:")) return "Telegram";
  if (combined.includes("linkedin") || combined.includes("lnkd.in")) return "LinkedIn";
  if (combined.includes("tiktok") || combined.includes("bytedance") || combined.includes("musical_ly")) return "TikTok";
  if (combined.includes("snapchat") || combined.includes("sc-")) return "Snapchat";
  if (combined.includes("facebook") || combined.includes("fb.com") || combined.includes("fban") || combined.includes("fbav") || combined.includes("meta.com")) return "Facebook / Meta";
  if (combined.includes("chatgpt") || combined.includes("openai")) return "ChatGPT";
  if (combined.includes("reddit") || combined.includes("redd.it")) return "Reddit";
  if (combined.includes("google") || combined.includes("gsa/")) return "Google";

  if (!ref) return "Direct / Camera Scan";

  try {
    const urlObj = new URL(rawReferrer);
    if (typeof window !== "undefined" && urlObj.hostname === window.location.hostname) {
      return "Direct / Camera Scan";
    }
    return urlObj.hostname.replace(/^www\./, "") || "Web Browser";
  } catch {
    return "Web Browser";
  }
}

/**
 * Approximate Country from TimeZone or Client Environment
 */
export function detectLocation() {
  if (typeof window === "undefined") return "Global";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz.includes("Kolkata") || tz.includes("Calcutta") || tz.includes("India")) return "India";
    if (tz.includes("New_York") || tz.includes("Chicago") || tz.includes("Los_Angeles") || tz.includes("America")) return "United States";
    if (tz.includes("London") || tz.includes("Europe/London")) return "United Kingdom";
    if (tz.includes("Dubai")) return "United Arab Emirates";
    if (tz.includes("Berlin") || tz.includes("Frankfurt")) return "Germany";
    if (tz.includes("Paris")) return "France";
    if (tz.includes("Tokyo")) return "Japan";
    if (tz.includes("Singapore")) return "Singapore";
    if (tz.includes("Sydney") || tz.includes("Melbourne")) return "Australia";
    if (tz.includes("Toronto") || tz.includes("Vancouver")) return "Canada";
    return tz.split("/")[0] || "Global";
  } catch {
    return "Global";
  }
}

/**
 * Classify a raw User-Agent string into Mobile / Tablet / Desktop
 */
export function parseDeviceFromUA(ua = "") {
  const s = String(ua || "");
  if (!s) return null;
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(s) || (/Android/i.test(s) && !/Mobile/i.test(s))) return "Tablet";
  if (/Mobi|iPhone|iPod|Android|BlackBerry|IEMobile|Opera Mini/i.test(s)) return "Mobile";
  if (/Windows|Macintosh|X11|Linux|CrOS/i.test(s)) return "Desktop";
  return null;
}

/**
 * Detect Device Type
 */
export function detectDevice() {
  if (typeof window === "undefined") return "Desktop";
  return parseDeviceFromUA(navigator.userAgent || "") || "Desktop";
}

/**
 * Privacy-safe public-IP geolocation.
 * The raw IP is NEVER stored or returned — only city / region / country
 * plus a one-way SHA-256 hash (used to count unique people).
 * Result is cached in localStorage for 6 hours so repeat scans are instant.
 */
const GEO_CACHE_KEY = "QRWALLA_SCAN_GEO_V1";
const GEO_TTL_MS = 6 * 60 * 60 * 1000;

async function hashIp(ip) {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`qrwalla:${ip}`));
      return Array.from(new Uint8Array(buf)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {}
  let h = 5381;
  const str = `qrwalla:${ip}`;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return `h${h.toString(16)}`;
}

export function getCachedScanGeo() {
  try {
    const raw = localStorage.getItem(GEO_CACHE_KEY);
    if (!raw) return null;
    const geo = JSON.parse(raw);
    if (geo && geo.ts && Date.now() - geo.ts < GEO_TTL_MS) return geo;
  } catch {}
  return null;
}

export async function getScanGeo(timeoutMs = 1500) {
  if (typeof window === "undefined") return null;
  const cached = getCachedScanGeo();
  if (cached) return cached;

  const withTimeout = (url) =>
    fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined }).then((r) => r.json());

  let city = "", region = "", country = "", ip = "";
  try {
    const d = await withTimeout("https://ipwho.is/?fields=ip,success,city,region,country");
    if (d && d.success !== false) {
      city = d.city || ""; region = d.region || ""; country = d.country || ""; ip = d.ip || "";
    }
  } catch {}
  if (!city && !country) {
    try {
      const d = await withTimeout("https://ipapi.co/json/");
      if (d && !d.error) {
        city = d.city || ""; region = d.region || ""; country = d.country_name || ""; ip = d.ip || "";
      }
    } catch {}
  }
  if (!city && !country) return null;

  const geo = {
    city,
    region,
    country,
    label: [city, region && region !== city ? region : country].filter(Boolean).join(", "),
    ipHash: ip ? await hashIp(ip) : null,
    ts: Date.now(),
  };
  // raw IP intentionally discarded here
  try { localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(geo)); } catch {}
  return geo;
}

/**
 * Detect content type from target url string
 */
export function detectContentTypeFromUrl(url = "") {
  if (!url) return "url";
  if (url.startsWith("WIFI:")) return "wifi";
  if (url.startsWith("BEGIN:VCARD")) return "vcard";
  if (url.includes("wa.me") || url.startsWith("https://wa.me")) return "whatsapp";
  if (url.startsWith("mailto:")) return "email";
  if (url.startsWith("tel:")) return "phone";
  if (url.startsWith("sms:")) return "sms";
  if (url.startsWith("dicode:text:")) return "text";
  if (!/^https?:\/\//i.test(url)) return "text";
  return "url";
}

/**
 * Robust vCard string parser handling both multi-line (\r\n) and single-line space-separated payloads
 */
export function parseVCardString(input = '') {
  if (!input) return {};
  const normalized = String(input).replace(
    /\s+(VERSION|N|FN|TITLE|ORG|TEL|EMAIL|URL|NOTE|ADR|PHOTO|END)([:;])/gi,
    (m, p1, p2) => '\n' + p1 + p2
  );
  const getField = (field) => {
    const re = new RegExp('^' + field + '(?:;[^:]*)?:(.*)$', 'im');
    const m = normalized.match(re);
    return m ? m[1].trim() : '';
  };
  const fn = getField('FN');
  const n = getField('N');
  let first = '';
  let last = '';
  if (n) {
    const parts = n.split(';');
    last = parts[0] ? parts[0].trim() : '';
    first = parts[1] ? parts[1].trim() : '';
  }
  return {
    fullName: fn || [first, last].filter(Boolean).join(' '),
    first,
    last,
    title: getField('TITLE'),
    org: getField('ORG'),
    phone: getField('TEL'),
    email: getField('EMAIL'),
    url: getField('URL'),
    note: getField('NOTE'),
    photo: getField('PHOTO'),
  };
}

/**
 * Parse metadata from target url string
 */
export function parseMetaDataFromUrl(url = "", type = "url") {
  if (type === "wifi") {
    const ssidMatch = url.match(/S:([^;]*)/);
    const passMatch = url.match(/P:([^;]*)/);
    const encMatch = url.match(/T:([^;]*)/);
    return {
      wifi: {
        ssid: ssidMatch ? ssidMatch[1] : "",
        password: passMatch ? passMatch[1] : "",
        encryption: encMatch ? encMatch[1] : "WPA",
      },
    };
  }

  if (type === "vcard" || url.startsWith("BEGIN:VCARD")) {
    return {
      vcard: parseVCardString(url),
    };
  }
  if (type === "email" || url.startsWith("mailto:")) {
    const withoutPrefix = url.replace(/^mailto:/i, "");
    const parts = withoutPrefix.split("?");
    const to = parts[0] || "";
    const params = new URLSearchParams(parts[1] || "");
    return {
      email: {
        to: decodeURIComponent(to),
        subject: decodeURIComponent(params.get("subject") || ""),
        body: decodeURIComponent(params.get("body") || ""),
      },
    };
  }
  if (type === "phone" || url.startsWith("tel:")) {
    return {
      phone: {
        phone: url.replace(/^tel:/i, ""),
      },
    };
  }
  if (type === "sms" || url.startsWith("sms:")) {
    const withoutPrefix = url.replace(/^sms:/i, "");
    const parts = withoutPrefix.split("?");
    const phone = parts[0] || "";
    const params = new URLSearchParams(parts[1] || "");
    return {
      sms: {
        phone: decodeURIComponent(phone),
        message: decodeURIComponent(params.get("body") || ""),
      },
    };
  }
  if (type === "whatsapp") {
    const phoneMatch = url.match(/wa\.me\/([0-9+]+)/);
    const msgMatch = url.match(/text=([^&]*)/);
    return {
      whatsapp: {
        phone: phoneMatch ? phoneMatch[1] : "",
        message: msgMatch ? decodeURIComponent(msgMatch[1]) : "",
      },
    };
  }
  if (type === "text") {
    return {
      text: { text: url.replace(/^dicode:text:/, "") },
    };
  }
  return {};
}

const isUUID = (str) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str || "");

// Rate limit tracker for QR creation (prevent bot spam & rapid accidental clicks)
let lastQrCreationTime = 0;
const qrCreationTimestamps = [];

/**
 * Create a new Dynamic or Static QR Code
 */
export async function createQRCode({
  title,
  targetUrl,
  slug,
  qrType = "dynamic",
  contentType = "url",
  metaData = {},
  fgColor = "#0f172a",
  bgColor = "#ffffff",
  eccLevel = "M",
  allowAnalytics = true,
  user = null,
  // Custom styling properties
  shapeStyle = "square",
  eyeBorderStyle = "square",
  eyeBorderColor = null,
  eyeCenterStyle = "square",
  eyeCenterColor = null,
  frameStyle = "none",
  frameText = "SCAN ME",
  frameColor = "#2563eb",
  logoType = "none",
  customLogoUrl = null,
}) {
  // Rate limiting check
  const nowMs = Date.now();
  if (nowMs - lastQrCreationTime < 1000) {
    throw new Error("Please wait a moment before creating another QR code.");
  }
  lastQrCreationTime = nowMs;

  // Max 30 creations per 5 minutes per session
  while (qrCreationTimestamps.length > 0 && qrCreationTimestamps[0] < nowMs - 300000) {
    qrCreationTimestamps.shift();
  }
  if (qrCreationTimestamps.length >= 30) {
    throw new Error("Rate limit reached: Maximum 30 QR codes per 5 minutes. Please wait a bit.");
  }
  qrCreationTimestamps.push(nowMs);

  const sanitizedTarget = sanitizeUrl(targetUrl);
  const cleanSlug = qrType === "dynamic"
    ? (slug || generateRandomSlug()).toLowerCase().replace(/[^a-z0-9-_]/g, "")
    : null;

  const isAuthed = Boolean(user && (user.id || user.userCode));
  const effectiveUserId = isAuthed ? (user.id || user.userCode) : null;
  const effectiveUserCode = isAuthed ? (user.userCode || user.id) : null;
  const effectiveUserEmail = isAuthed ? (user.email || null) : null;
  // Strictly prevent foreign key violations: dynamic_qr_codes.user_id references auth.users(id).
  // If user only exists in public.qr_users, user_id must be null while user_code & user_email identify the user.
  const supabaseUserId = isAuthed && user?.auth_user_id ? user.auth_user_id : null;

  const newRecord = {
    id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `qr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    user_id: effectiveUserId,
    user_code: effectiveUserCode,
    user_email: effectiveUserEmail,
    title: title?.trim() || (qrType === "dynamic" ? "Dynamic QR Code" : "Static QR Code"),
    slug: cleanSlug,
    target_url: sanitizedTarget,
    qr_type: qrType,
    content_type: contentType || detectContentTypeFromUrl(sanitizedTarget),
    meta_data: metaData || parseMetaDataFromUrl(sanitizedTarget, contentType),
    fg_color: fgColor,
    bg_color: bgColor,
    ecc_level: eccLevel,
    is_active: true,
    allow_analytics: allowAnalytics,
    scan_count: 0,
    // Custom styling options
    shape_style: shapeStyle,
    eye_border_style: eyeBorderStyle,
    eye_border_color: eyeBorderColor || fgColor,
    eye_center_style: eyeCenterStyle,
    eye_center_color: eyeCenterColor || fgColor,
    frame_style: frameStyle,
    frame_text: frameText,
    frame_color: frameColor,
    logo_type: logoType,
    custom_logo_url: customLogoUrl,
    analytics: {
      referrers: {
        "Direct / Camera Scan": 0,
        "Instagram": 0,
        "WhatsApp": 0,
        "Twitter / X": 0,
        "Facebook / Meta": 0,
        "ChatGPT": 0,
        "Google": 0,
        "LinkedIn": 0,
        "Other": 0,
      },
      locations: {},
      devices: {
        "Mobile": 0,
        "Desktop": 0,
        "Tablet": 0,
      },
      recentScans: [],
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // Prime cache immediately only for dynamic QR
  const isAppOpener = newRecord.content_type === "appopener" || Boolean(newRecord.meta_data?.isAppOpener);
  if (qrType === "dynamic" && cleanSlug) {
    await setSlugCache(cleanSlug, sanitizedTarget, isAppOpener);
  }

  // Save to Supabase DB for dynamic, static, and appopener QR codes
  if (isSupabaseConfigured() && supabase) {
    try {
      const isDynamic = qrType === "dynamic";
      const recordSlug = isDynamic
        ? cleanSlug
        : `st_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;

      const dbPayload = {
        title: newRecord.title,
        slug: recordSlug,
        target_url: newRecord.target_url || 'https://qrwalla.in',
        qr_type: newRecord.qr_type,
        content_type: newRecord.content_type || "url",
        meta_data: newRecord.meta_data || {},
        user_code: effectiveUserCode,
        user_email: effectiveUserEmail,
        fg_color: newRecord.fg_color,
        bg_color: newRecord.bg_color,
        ecc_level: newRecord.ecc_level,
        shape_style: newRecord.shape_style || "square",
        eye_border_style: newRecord.eye_border_style || "square",
        eye_border_color: newRecord.eye_border_color || null,
        eye_center_style: newRecord.eye_center_style || "square",
        eye_center_color: newRecord.eye_center_color || null,
        frame_style: newRecord.frame_style || "none",
        frame_text: newRecord.frame_text || "SCAN ME",
        frame_color: newRecord.frame_color || "#2563eb",
        logo_type: newRecord.logo_type || "none",
        custom_logo_url: newRecord.custom_logo_url || null,
        allow_analytics: isDynamic ? (newRecord.allow_analytics !== false) : false,
        user_id: supabaseUserId,
        is_active: true,
        scan_count: 0,
      };

      const { data, error } = await supabase
        .from("dynamic_qr_codes")
        .upsert(dbPayload, { onConflict: "slug" })
        .select()
        .single();

      if (!error && data) {
        newRecord.id = data.id;
        if (!isDynamic) newRecord.slug = data.slug;
      } else if (error) {
        console.warn("Supabase upsert note:", error.message);
        // Fallback: If conflict on slug by another user, generate a unique suffix and insert
        if (error.message && error.message.includes("slug")) {
          const uniqueSlug = `${recordSlug}-${Math.random().toString(36).substring(2, 6)}`;
          if (isDynamic) newRecord.slug = uniqueSlug;
          dbPayload.slug = uniqueSlug;
          const retry = await supabase.from("dynamic_qr_codes").insert([dbPayload]).select().single();
          if (!retry.error && retry.data) {
            newRecord.id = retry.data.id;
          }
        }
      }
    } catch (err) {
      console.warn("Supabase insert exception:", err);
    }
  }

  // Keep in user store if authenticated, or guest store for preview
  if (isAuthed) {
    const localList = getLocalStore(user);
    saveLocalStore([newRecord, ...localList.filter((item) => (cleanSlug ? item.slug !== cleanSlug : item.id !== newRecord.id))], user);
  } else {
    // For fresher/guest users: save only to preview storage and global store for resolution if dynamic
    try {
      localStorage.setItem("DICODE_GUEST_LAST_QR", JSON.stringify(newRecord));
      if (cleanSlug) {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify([newRecord, ...existing.filter((item) => item.slug !== cleanSlug)]));
      }
    } catch {}
  }

  // If this slug was previously deleted, un-blacklist it
  if (cleanSlug && typeof window !== "undefined") {
    try {
      const set = getDeletedSlugs();
      if (set.has(cleanSlug)) {
        set.delete(cleanSlug);
        localStorage.setItem(DELETED_SLUGS_KEY, JSON.stringify(Array.from(set)));
      }
    } catch {}
  }

  return newRecord;
}

/**
 * Fetch QR Codes for the current session/user or specific dashboard user ID
 */
/**
 * Fetch QR Codes strictly for the authenticated user
 */
export async function getQRCodes(user = null, targetUserId = null) {
  // If neither user nor targetUserId is provided, return empty array (unauthenticated)
  if (!user && !targetUserId) {
    return [];
  }

  const effectiveUserId = user?.id || user?.userCode || targetUserId;
  if (!effectiveUserId) {
    return [];
  }

  const localItems = getLocalStore(user);

  let dbItems = [];
  if (isSupabaseConfigured() && supabase) {
    try {
      let query = supabase.from("dynamic_qr_codes").select("*").order("created_at", { ascending: false });
      
      const orConditions = [];
      if (user?.id) {
        if (isUUID(user.id)) orConditions.push(`user_id.eq.${user.id}`);
        orConditions.push(`user_code.eq.${user.id}`);
      }
      if (user?.userCode) {
        orConditions.push(`user_code.eq.${user.userCode}`);
      }
      if (targetUserId) {
        orConditions.push(`user_code.eq.${targetUserId}`);
        if (isUUID(targetUserId)) orConditions.push(`user_id.eq.${targetUserId}`);
      }
      const uniqueOr = Array.from(new Set(orConditions));
      if (uniqueOr.length > 0) {
        query = query.or(uniqueOr.join(","));
      } else if (effectiveUserId) {
        if (isUUID(effectiveUserId)) {
          query = query.eq("user_id", effectiveUserId);
        } else {
          query = query.eq("user_code", effectiveUserId);
        }
      }
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        dbItems = data.map((item) => {
          const cType = item.content_type || detectContentTypeFromUrl(item.target_url);
          const meta = item.meta_data || parseMetaDataFromUrl(item.target_url, cType);
          return {
            ...item,
            content_type: cType,
            meta_data: meta,
          };
        });
      }
    } catch (err) {
      console.warn("Supabase fetch error:", err);
    }
  }

  const deletedSet = getDeletedSlugs();
  const mergedMap = new Map();

  // Helper function to verify strict ownership
  const belongsToUser = (item) => {
    if (!item) return false;
    if (user?.id && item.user_id === user.id) return true;
    if (user?.id && item.user_code === user.id) return true;
    if (user?.userCode && item.user_code === user.userCode) return true;
    if (user?.email && item.user_email && item.user_email.toLowerCase() === user.email.toLowerCase()) return true;
    if (targetUserId && (item.user_code === targetUserId || item.user_id === targetUserId)) return true;
    return false;
  };

  dbItems.forEach((item) => {
    const s = item.slug ? item.slug.toLowerCase().trim() : "";
    const i = item.id ? String(item.id) : "";
    if (deletedSet.has(s) || (i && deletedSet.has(i)) || item.title === "[DELETED]") {
      return; // Skip deleted
    }
    // Verify item belongs to this user
    if (!belongsToUser(item)) {
      return;
    }
    mergedMap.set(item.slug, item);
    if (item.qr_type === "dynamic" && item.is_active) {
      const isOpener = item.content_type === "appopener" || Boolean(item.meta_data?.isAppOpener);
      setSlugCache(item.slug, item.target_url, isOpener);
    }
  });

  localItems.forEach((item) => {
    const s = item.slug ? item.slug.toLowerCase().trim() : "";
    const i = item.id ? String(item.id) : "";
    if (deletedSet.has(s) || (i && deletedSet.has(i)) || item.title === "[DELETED]") {
      return; // Skip deleted
    }
    // Verify item belongs to this user
    if (!belongsToUser(item)) {
      return;
    }
    if (mergedMap.has(item.slug)) {
      const existing = mergedMap.get(item.slug);
      mergedMap.set(item.slug, {
        ...existing,
        ...item,
        scan_count: existing.scan_count !== undefined && existing.scan_count !== null ? existing.scan_count : (item.scan_count || 0),
        id: existing.id || item.id,
      });
    } else {
      mergedMap.set(item.slug, item);
    }
    if (item.qr_type === "dynamic" && item.is_active) {
      const isOpener = item.content_type === "appopener" || Boolean(item.meta_data?.isAppOpener);
      setSlugCache(item.slug, item.target_url, isOpener);
    }
  });

  const mergedList = Array.from(mergedMap.values()).sort(
    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );

  return mergedList;
}

/**
 * Update Destination URL or dynamic QR payload in real-time
 */
export async function updateQRCodeDestination(id, slug, newTargetUrl, extraUpdates = {}) {
  const sanitized = sanitizeUrl(newTargetUrl);
  const now = new Date().toISOString();

  // 1. Update cache
  await invalidateSlugCache(slug);
  await setSlugCache(slug, sanitized);

  // 2. Update Supabase if configured
  if (isSupabaseConfigured() && supabase) {
    try {
      await supabase
        .from("dynamic_qr_codes")
        .update({
          target_url: sanitized,
          updated_at: now,
          ...(extraUpdates.title ? { title: extraUpdates.title } : {}),
          ...(extraUpdates.is_active !== undefined ? { is_active: extraUpdates.is_active } : {}),
        })
        .eq("slug", slug);
    } catch (err) {
      console.warn("Supabase update error:", err);
    }
  }

  // 3. Update local stores
  if (typeof window !== "undefined") {
    try {
      for (let k = 0; k < localStorage.length; k++) {
        const key = localStorage.key(k);
        if (key && (key.startsWith("DICODE_QR_CODES_") || key === LOCAL_STORAGE_KEY)) {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const list = JSON.parse(raw);
          if (!Array.isArray(list)) continue;
          let changed = false;
          const updated = list.map((item) => {
            if (item.slug === slug || item.id === id) {
              changed = true;
              const newType = extraUpdates.content_type || detectContentTypeFromUrl(sanitized);
              return {
                ...item,
                ...extraUpdates,
                target_url: sanitized,
                content_type: newType,
                meta_data: extraUpdates.meta_data || parseMetaDataFromUrl(sanitized, newType),
                updated_at: now,
              };
            }
            return item;
          });
          if (changed) {
            localStorage.setItem(key, JSON.stringify(updated));
          }
        }
      }
    } catch {}
  }

  return true;
}

export function isSlugPaused(slug) {
  const cleanSlug = (slug || "").toLowerCase().trim();
  if (!cleanSlug) return false;
  try {
    const raw = localStorage.getItem("QRWALLA_PAUSED_SLUGS");
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.includes(cleanSlug)) return true;
    }
  } catch {}
  return false;
}

/**
 * Toggle QR Active/Inactive status
 */
export async function toggleQRActiveStatus(id, slug, isActive) {
  const cleanSlug = (slug || "").toLowerCase().trim();
  const now = new Date().toISOString();

  // Clear ultra-fast slug cache immediately so redirect will not serve stale destination
  try {
    const rawCache = localStorage.getItem("DICODE_SLUG_CACHE");
    if (rawCache) {
      const cache = JSON.parse(rawCache);
      delete cache[cleanSlug];
      localStorage.setItem("DICODE_SLUG_CACHE", JSON.stringify(cache));
    }
  } catch {}

  // Update fast-lookup paused set in localStorage
  try {
    const rawPaused = localStorage.getItem("QRWALLA_PAUSED_SLUGS");
    const pausedArr = rawPaused ? JSON.parse(rawPaused) : [];
    const pausedSet = new Set(Array.isArray(pausedArr) ? pausedArr : []);
    if (isActive) {
      pausedSet.delete(cleanSlug);
    } else {
      pausedSet.add(cleanSlug);
    }
    localStorage.setItem("QRWALLA_PAUSED_SLUGS", JSON.stringify(Array.from(pausedSet)));
  } catch {}

  // Sync to server API (updates Redis, server memory cache & Supabase with service role)
  if (typeof window !== "undefined") {
    try {
      await fetch("/api/qr-toggle-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: cleanSlug, isActive: Boolean(isActive) }),
      });
    } catch {}

    try {
      await fetch("/api/cache-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: cleanSlug, action: isActive ? "resume" : "pause" }),
      });
    } catch {}
  }

  if (isSupabaseConfigured() && supabase) {
    try {
      await supabase
        .from("dynamic_qr_codes")
        .update({ is_active: Boolean(isActive), updated_at: now })
        .eq("slug", cleanSlug);
    } catch (err) {
      console.warn("Supabase toggle active error:", err);
    }
  }

  if (typeof window !== "undefined") {
    try {
      for (let k = 0; k < localStorage.length; k++) {
        const key = localStorage.key(k);
        if (key && (key.startsWith("DICODE_QR_CODES_") || key === LOCAL_STORAGE_KEY)) {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const list = JSON.parse(raw);
          if (!Array.isArray(list)) continue;
          let changed = false;
          const updated = list.map((item) => {
            if (item.slug === cleanSlug || (id && item.id === id)) {
              changed = true;
              return { ...item, is_active: isActive, updated_at: now };
            }
            return item;
          });
          if (changed) {
            localStorage.setItem(key, JSON.stringify(updated));
          }
        }
      }
    } catch {}
  }
  return true;
}

/**
 * Toggle Analytics Tracking on a QR code
 */
export async function toggleQRAnalytics(id, slug, allowAnalytics) {
  if (typeof window !== "undefined") {
    try {
      for (let k = 0; k < localStorage.length; k++) {
        const key = localStorage.key(k);
        if (key && (key.startsWith("DICODE_QR_CODES_") || key === LOCAL_STORAGE_KEY)) {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const list = JSON.parse(raw);
          if (!Array.isArray(list)) continue;
          let changed = false;
          const updated = list.map((item) => {
            if (item.slug === slug || item.id === id) {
              changed = true;
              return {
                ...item,
                allow_analytics: allowAnalytics,
                updated_at: new Date().toISOString(),
              };
            }
            return item;
          });
          if (changed) {
            localStorage.setItem(key, JSON.stringify(updated));
          }
        }
      }
    } catch {}
  }
  return true;
}

/**
 * Delete a QR Code (Static or Dynamic)
 */
export async function deleteQRCode(id, slug) {
  const cleanSlug = slug ? slug.toLowerCase().trim() : null;
  const targetId = id ? String(id) : null;

  // 1. Mark in permanent deleted set so it can NEVER be resurrected by syncs
  addDeletedSlug(cleanSlug, targetId);

  // 2. Invalidate cache on client & server
  if (cleanSlug) {
    await invalidateSlugCache(cleanSlug);
  }

  // 3. Remove from Supabase
  if (isSupabaseConfigured() && supabase) {
    try {
      // Delete child scan records first to avoid foreign key errors
      if (cleanSlug) {
        await supabase.from("qr_scans").delete().eq("slug", cleanSlug);
      }
      if (targetId && isUUID(targetId)) {
        await supabase.from("qr_scans").delete().eq("qr_id", targetId);
      }

      // Delete from dynamic_qr_codes table by slug
      if (cleanSlug) {
        await supabase.from("dynamic_qr_codes").delete().eq("slug", cleanSlug);
      }
      // Delete by ID if available
      if (targetId && isUUID(targetId)) {
        await supabase.from("dynamic_qr_codes").delete().eq("id", targetId);
      }

      // Fallback: If delete was blocked by RLS policy, update to inactive and mark deleted
      if (cleanSlug) {
        await supabase
          .from("dynamic_qr_codes")
          .update({ is_active: false, title: "[DELETED]" })
          .eq("slug", cleanSlug);
      }
    } catch (err) {
      console.warn("Supabase delete error:", err);
    }
  }

  // 4. Remove from Local Storage (all scoped user stores & global store)
  if (typeof window !== "undefined") {
    try {
      for (let k = 0; k < localStorage.length; k++) {
        const key = localStorage.key(k);
        if (key && (key.startsWith("DICODE_QR_CODES_") || key === LOCAL_STORAGE_KEY)) {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const list = JSON.parse(raw);
          if (!Array.isArray(list)) continue;
          const updatedLocal = list.filter((item) => {
            if (cleanSlug && item.slug && item.slug.toLowerCase().trim() === cleanSlug) return false;
            if (targetId && item.id && String(item.id) === targetId) return false;
            return true;
          });
          localStorage.setItem(key, JSON.stringify(updatedLocal));
        }
      }
    } catch {}
  }

  return true;
}

/**
 * Ultra-Fast Resolution of Slug
 */
export async function resolveDestination(slug, referrer = "") {
  const cleanSlug = (slug || "").toLowerCase().trim();
  const startTime = performance.now();

  // If deleted, immediately return null
  const deletedSet = getDeletedSlugs();
  if (deletedSet.has(cleanSlug)) {
    return null;
  }

  // If explicitly paused in fast-lookup set, return paused state
  if (isSlugPaused(cleanSlug)) {
    return { isPaused: true, slug: cleanSlug };
  }

  // 1. Check Local Store first (contains rich metadata & content_type)
  const localList = getAllLocalQRRecords();
  const foundLocal = localList.find((item) => item.slug === cleanSlug);
  if (foundLocal) {
    if (foundLocal.is_active === false) {
      return {
        isPaused: true,
        slug: cleanSlug,
        title: foundLocal.title || 'Dynamic QR Code',
      };
    }
    const elapsed = Number((performance.now() - startTime).toFixed(3));
    return {
      targetUrl: foundLocal.target_url,
      contentType: foundLocal.content_type || detectContentTypeFromUrl(foundLocal.target_url),
      metaData: foundLocal.meta_data || parseMetaDataFromUrl(foundLocal.target_url, foundLocal.content_type),
      title: foundLocal.title,
      recordId: foundLocal.id,
      latencyMs: elapsed,
      source: "local-store",
    };
  }

  // 2. Check ultra-fast cache (only if NOT paused)
  const cached = await getSlugCache(cleanSlug);
  if (cached && !isSlugPaused(cleanSlug)) {
    const detectedType = detectContentTypeFromUrl(cached.targetUrl);
    return {
      targetUrl: cached.targetUrl,
      contentType: detectedType,
      metaData: parseMetaDataFromUrl(cached.targetUrl, detectedType),
      title: "Dynamic QR Code",
      latencyMs: cached.latencyMs || 0.05,
      source: cached.source || "redis-cache",
    };
  }

  // 3. Check Supabase
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase
        .from("dynamic_qr_codes")
        .select("*")
        .eq("slug", cleanSlug)
        .maybeSingle();

      if (!error && data) {
        if (data.is_active === false) {
          return {
            isPaused: true,
            slug: cleanSlug,
            title: data.title || 'Dynamic QR Code',
          };
        }
        const elapsed = Number((performance.now() - startTime).toFixed(3));
        setSlugCache(cleanSlug, data.target_url);
        const detectedType = data.content_type || detectContentTypeFromUrl(data.target_url);
        return {
          targetUrl: data.target_url,
          contentType: detectedType,
          metaData: data.meta_data || parseMetaDataFromUrl(data.target_url, detectedType),
          title: data.title,
          recordId: data.id,
          latencyMs: elapsed,
          source: "supabase-db",
        };
      }
    } catch (err) {
      console.warn("Supabase resolve error:", err);
    }
  }

  return null;
}

// Scan deduplication tracker (drop duplicate scans for the same QR within 1.5 seconds)
const scanDedupTracker = new Map();

/**
 * Record rich scan details directly into Supabase database AND Local Store
 */
export async function recordScanDetails(slug, rawReferrer = "", eventType = "scan", knownQrId = null) {
  const cleanSlug = (slug || "").toLowerCase().trim();
  if (!cleanSlug) return;

  // Rate limit duplicate rapid clicks/scans for the same slug within 1.5 seconds
  const nowMs = Date.now();
  const lastScan = scanDedupTracker.get(cleanSlug) || 0;
  if (nowMs - lastScan < 1500) {
    return;
  }
  scanDedupTracker.set(cleanSlug, nowMs);

  const refName = parseReferrer(rawReferrer);
  // Fast geo lookup: check cache first, then race with a short 350ms timeout
  let geo = getCachedScanGeo();
  if (!geo) {
    try {
      geo = await Promise.race([
        getScanGeo(350),
        new Promise((r) => setTimeout(() => r(null), 350)),
      ]);
    } catch {}
  }

  const host = typeof window !== "undefined" ? (window.location.hostname || "").toLowerCase() : "";
  const isLocalHost = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "0.0.0.0" || host.endsWith(".local");
  const location = isLocalHost ? (geo?.label || "Local / Direct") : (geo?.label || detectLocation());
  const ipHash = geo?.ipHash || null;
  const device = detectDevice();
  const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "Unknown";
  const now = new Date().toISOString();

  // 1. Immediately update Local Store
  let targetQrId = knownQrId || null;
  const localList = getLocalStore();
  const updated = localList.map((item) => {
    if (item.slug === cleanSlug) {
      if (!targetQrId) targetQrId = item.id;
      const count = (item.scan_count || 0) + 1;
      const analytics = item.analytics || {
        referrers: {},
        locations: {},
        devices: {},
        recentScans: [],
      };

      analytics.referrers = analytics.referrers || {};
      analytics.referrers[refName] = (analytics.referrers[refName] || 0) + 1;

      analytics.locations = analytics.locations || {};
      analytics.locations[location] = (analytics.locations[location] || 0) + 1;

      analytics.devices = analytics.devices || {};
      analytics.devices[device] = (analytics.devices[device] || 0) + 1;

      const scanEntry = {
        timestamp: now,
        referrer: refName,
        location,
        device,
        event_type: eventType,
      };
      analytics.recentScans = [scanEntry, ...(analytics.recentScans || [])].slice(0, 50);

      return {
        ...item,
        scan_count: count,
        today_scans: (item.today_scans || 0) + 1,
        analytics,
        updated_at: now,
      };
    }
    return item;
  });
  saveLocalStore(updated);

  // 2. Persist to Supabase Database (qr_scans insert triggers atomic +1 increment in dynamic_qr_codes)
  if (isSupabaseConfigured()) {
    try {
      if (!targetQrId && supabase) {
        const { data: qrRow } = await supabase
          .from("dynamic_qr_codes")
          .select("id")
          .eq("slug", cleanSlug)
          .maybeSingle();
        if (qrRow) targetQrId = qrRow.id;
      }

      // Insert record into qr_scans table (database trigger handle_new_qr_scan updates scan_count by exactly +1)
      const row = {
        slug: cleanSlug,
        qr_id: targetQrId || null,
        event_type: eventType,
        referer: refName,
        user_agent: userAgent,
        device: device,
        location: location,
        scanned_at: now,
      };

      const finalRow = ipHash ? { ...row, ip_hash: ipHash } : row;

      const sbUrl = import.meta.env.VITE_SUPABASE_URL || "https://nxkdzpjoniidfjigiidf.supabase.co";
      const sbKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_i343ywFkshiGPvmVpgmFqA_om7i2f77";

      try {
        await fetch(`${sbUrl.replace(/\/$/, '')}/rest/v1/qr_scans`, {
          method: "POST",
          headers: {
            "apikey": sbKey,
            "Authorization": `Bearer ${sbKey}`,
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
          },
          body: JSON.stringify(finalRow),
          keepalive: true,
        });
      } catch (postErr) {
        if (supabase) {
          await supabase.from("qr_scans").insert([finalRow]);
        }
      }
    } catch (err) {
      console.warn("Database scan recording error:", err);
    }
  }
}

/**
 * Fetch latest scan logs from Supabase database (merged with local fallback)
 * Strictly isolated: only returns scans for the specified slug or allowed user slugs.
 */
export async function getRecentScans(slugOrUser = null, allowedSlugs = null) {
  let dbScans = [];
  // Only filter by slug if a non-empty string is passed (not a user object or null)
  const cleanSlug = typeof slugOrUser === 'string' && slugOrUser.trim() && !slugOrUser.includes('@')
    ? slugOrUser.trim()
    : null;

  // Strict user isolation: If allowedSlugs is an empty array, the user owns 0 QRs! Return 0 scans immediately.
  if (Array.isArray(allowedSlugs) && allowedSlugs.length === 0) {
    return [];
  }

  if (isSupabaseConfigured() && supabase) {
    try {
      let query = supabase
        .from("qr_scans")
        .select("*")
        .order("scanned_at", { ascending: false })
        .limit(100);

      if (cleanSlug) {
        query = query.eq("slug", cleanSlug);
      } else if (Array.isArray(allowedSlugs) && allowedSlugs.length > 0) {
        query = query.in("slug", allowedSlugs);
      } else {
        // Prevent global scan leaks: if neither a specific slug nor allowed user slugs are specified, return empty
        return [];
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        // Never expose any raw IP fields to the UI
        dbScans = data.map(({ ip, ip_address, client_ip, ...rest }) => rest);
      }
    } catch (err) {
      console.warn("Supabase fetch scans error:", err);
    }
  }

  // Collect local scans (skipping any test localhost scans and only for allowed slugs)
  const localItems = getLocalStore();
  const localScans = [];
  localItems.forEach((item) => {
    if (cleanSlug && item.slug !== cleanSlug) return;
    if (Array.isArray(allowedSlugs) && !allowedSlugs.includes(item.slug)) return;
    if (item.analytics?.recentScans) {
      item.analytics.recentScans.forEach((scan) => {
        const loc = (scan.location || "").toLowerCase();
        const ref = (scan.referrer || "").toLowerCase();
        if (loc.includes("local network") || loc.includes("localhost") || ref.includes("localhost") || ref.includes("127.0.0.1")) {
          return;
        }
        localScans.push({
          id: `scan_${item.slug}_${new Date(scan.timestamp).getTime()}`,
          slug: item.slug,
          qr_title: item.title,
          referer: scan.referrer || "Direct / Camera Scan",
          user_agent: scan.device || "Mobile",
          scanned_at: scan.timestamp,
          location: scan.location,
        });
      });
    }
  });

  // Merge both sources seamlessly without duplicates
  const scanMap = new Map();
  dbScans.forEach((s) => {
    const key = `${s.slug}_${s.scanned_at}`;
    scanMap.set(key, s);
  });
  localScans.forEach((s) => {
    const key = `${s.slug}_${s.scanned_at}`;
    if (!scanMap.has(key)) {
      scanMap.set(key, s);
    }
  });

  return Array.from(scanMap.values()).sort((a, b) => new Date(b.scanned_at) - new Date(a.scanned_at));
}
