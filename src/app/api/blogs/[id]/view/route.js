import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";
import { getContinent } from "@/lib/utils/continent";

const MODEL_LOOKUP = {
  '23049pcd8g': 'POCO F5',
  '23049pcd8i': 'POCO F5',
  '2311drk48g': 'POCO X6 Pro',
  '2311drk48i': 'POCO X6 Pro',
  '23122pcd3g': 'POCO X6 5G',
  '23122pcd3i': 'POCO X6 5G',
  '22101320g': 'POCO M5',
  '23076pc4dg': 'POCO M6 Pro 5G',
  '2201116pg': 'POCO X4 Pro 5G',
  '2201116sg': 'POCO M4 Pro',
  'm2012k11ag': 'POCO F3',
  'm2102j20sg': 'POCO X3 Pro',
  'm2102j20si': 'POCO X3 Pro',
  'm2007j20cg': 'POCO X3 NFC',
  'm2007j20ci': 'POCO X3 NFC',
  'm2010j19cg': 'POCO M3',
  '22081212ug': 'POCO F4',
  '22041216g': 'POCO F4 GT',
  '22041219g': 'POCO X4 GT',
  '2312fpca6g': 'POCO M6 Pro',
  '24069pc21g': 'POCO F6',
  '24053py09g': 'POCO F6 Pro',
  '23043pn8dg': 'Xiaomi 13 Ultra',
  '23127pn0cg': 'Xiaomi 14',
  '2210132g': 'Xiaomi 13 Pro',
  '2112123ag': 'Xiaomi 12',
  '24091cfadg': 'Xiaomi 14T Pro',
  '23090ra98g': 'Redmi Note 13 Pro+',
  '2312dra50g': 'Redmi Note 13 Pro',
  '2312dra50i': 'Redmi Note 13 Pro',
};

function getDeviceType(ua = "") {
  if (!ua) return 'desktop';
  const u = ua.toLowerCase();
  
  // Apple Devices
  if (u.includes('ipad')) return 'iPad (Apple)';
  if (u.includes('iphone')) return 'iPhone (Apple)';
  if (u.includes('macintosh') || u.includes('mac os')) {
    if (u.includes('mobile')) return 'iPhone (Apple)';
    return 'Mac (Apple)';
  }
  
  // PCs
  if (u.includes('windows')) return 'Windows PC';
  if (u.includes('cros')) return 'Chromebook';
  
  // Android Devices
  if (u.includes('android')) {
    const isMobile = u.includes('mobile');
    const typeSuffix = isMobile ? '' : ' Tab';
    
    // Extract the device model from parentheses
    let model = '';
    const match = ua.match(/\bAndroid\s+[^;]+;\s*([^;\)]+)/i);
    if (match && match[1]) {
      model = match[1].replace(/\s+build\/[^\s\)]+/i, '').trim();
    }
    
    let brand = '';
    const modelLower = model.toLowerCase();
    
    // Check lookup first
    if (MODEL_LOOKUP[modelLower]) {
      return `${MODEL_LOOKUP[modelLower]}${typeSuffix}`;
    }
    
    if (u.includes('samsung') || u.includes('galaxy') || modelLower.startsWith('sm-')) {
      brand = 'Samsung';
    } else if (u.includes('poco') || modelLower.includes('poco') || modelLower.includes('pcd')) {
      brand = 'POCO (Xiaomi)';
    } else if (u.includes('redmi') || modelLower.includes('redmi')) {
      brand = 'Redmi (Xiaomi)';
    } else if (u.includes('xiaomi') || u.includes('miui') || modelLower.startsWith('mi ') || modelLower.includes('miui') || /^\d{4,}/.test(modelLower)) {
      if (modelLower.includes('pcd') || modelLower.includes('pc')) {
        brand = 'POCO (Xiaomi)';
      } else {
        brand = 'Xiaomi';
      }
    } else if (u.includes('realme') || modelLower.startsWith('rmx')) {
      brand = 'Realme';
    } else if (u.includes('oneplus') || modelLower.startsWith('kb') || modelLower.startsWith('in') || modelLower.startsWith('hd') || u.includes('nord')) {
      brand = 'OnePlus';
    } else if (u.includes('oppo') || modelLower.startsWith('cph')) {
      brand = 'Oppo';
    } else if (u.includes('vivo') || modelLower.startsWith('v20') || modelLower.startsWith('v21') || modelLower.startsWith('v22') || modelLower.startsWith('v23') || modelLower.startsWith('v1')) {
      brand = 'Vivo';
    } else if (u.includes('pixel')) {
      brand = 'Google Pixel';
    } else if (u.includes('huawei') || u.includes('honor')) {
      brand = 'Huawei';
    } else if (u.includes('motorola') || u.includes('moto ') || modelLower.startsWith('xt')) {
      brand = 'Motorola';
    } else if (u.includes('asus') || modelLower.startsWith('zs') || modelLower.startsWith('ze')) {
      brand = 'Asus';
    }
    
    if (brand && model) {
      const cleanModel = modelLower.includes(brand.toLowerCase().split(' ')[0]) 
        ? model 
        : `${brand} ${model}`;
      return `${cleanModel}${typeSuffix}`;
    }
    
    if (brand) return `${brand}${typeSuffix}`;
    if (model) return `${model}${typeSuffix}`;
    
    return isMobile ? 'Android Mobile' : 'Android Tab';
  }
  
  if (u.includes('linux')) return 'Linux PC';

  return 'desktop';
}

// Detect traffic source from referrer and UTM
function getSource(referrer = "", searchParams) {
  const utmSource = searchParams?.get("utm_source") || "";
  if (utmSource === "email") return "email";
  if (utmSource === "twitter" || utmSource === "x") return "social";
  if (utmSource === "whatsapp" || utmSource === "instagram" || utmSource === "facebook") return "social";
  if (utmSource) return utmSource;

  if (!referrer) return "direct";
  if (/google|bing|yahoo|duckduckgo/i.test(referrer)) return "search";
  if (/twitter\.com|x\.com|instagram\.com|facebook\.com|linkedin\.com|whatsapp/i.test(referrer)) return "social";
  if (/mail|gmail|outlook|yahoo\.com\/mail/i.test(referrer)) return "email";
  return "referral";
}

function estimateDeviceFromGPU(gpu) {
  if (!gpu) return '';
  const g = gpu.toLowerCase();
  if (g.includes('adreno') && g.includes('725')) return 'POCO F5';
  if ((g.includes('mali') && (g.includes('g615') || g.includes('g610'))) || g.includes('g615') || g.includes('g610')) return 'POCO X6 Pro';
  if (g.includes('adreno') && g.includes('710')) return 'POCO X6';
  if (g.includes('adreno') && g.includes('642')) return 'POCO X5 Pro';
  if (g.includes('adreno') && g.includes('619')) return 'POCO X5';
  return '';
}

export async function POST(req, { params }) {
  try {
    const { id } = await params;
    const referrer = req.headers.get("referer") || "";
    // Read UTM from request body (sent by client)
    let utmParams = null;
    try { utmParams = await req.json(); } catch {}
    const searchParams = utmParams?.search
      ? new URLSearchParams(utmParams.search)
      : null;

    const bodyDeviceModel = utmParams?.deviceModel || '';
    const bodyGpu = utmParams?.gpu || '';

    // Read Sec-CH-UA-Model header and clean quotes
    const headerModel = (req.headers.get('sec-ch-ua-model') || '').replace(/"/g, '').trim();
    let resolvedModel = headerModel || bodyDeviceModel || '';
    if (!resolvedModel || resolvedModel.toLowerCase() === 'k') {
      const estimated = estimateDeviceFromGPU(bodyGpu);
      if (estimated) resolvedModel = estimated;
    }

    // Modify user agent if it contains the frozen "; K" model identifier
    let ua = req.headers.get("user-agent") || "";
    if (resolvedModel && resolvedModel.toLowerCase() !== 'k' && ua.includes('; K')) {
      ua = ua.replace(/; K\b/, '; ' + resolvedModel);
    }

    const device_type = getDeviceType(ua);
    const source = getSource(referrer, searchParams);

    // Country + State from Vercel/Cloudflare headers (works in production)
    const country =
      req.headers.get("x-vercel-ip-country") ||
      req.headers.get("cf-ipcountry") ||
      "";
    const state =
      req.headers.get("x-vercel-ip-country-region") ||
      req.headers.get("cf-region-code") ||
      "";

    // 1. Increment views counter on blogs table
    const { data: current } = await supabase
      .from("blogs")
      .select("views")
      .eq("id", id)
      .single();

    if (current !== null) {
      await supabase
        .from("blogs")
        .update({ views: (current.views || 0) + 1 })
        .eq("id", id);
    }

    // 2. Log the detailed view event into blog_view_logs
    const logPayload = {
      blog_id:     id,
      device_type: device_type,
      source:      source,
      country:     country,
      continent:   getContinent(country),
      referrer:    referrer.substring(0, 255),
      viewed_at:   new Date().toISOString(),
    };
    // Include state only if the column exists (avoids schema cache errors)
    if (state) logPayload.state = state;

    let { error: logError } = await supabase.from("blog_view_logs").insert([logPayload]);

    if (logError) {
      // If it failed because continent column doesn't exist yet, retry without it
      if (logError.message?.includes('continent')) {
        const { continent, ...backupPayload } = logPayload;
        const { error: retryError } = await supabase.from("blog_view_logs").insert([backupPayload]);
        if (retryError) {
          console.error("[blog_view_logs INSERT RETRY ERROR]", retryError.message);
        }
      } else {
        console.error("[blog_view_logs INSERT ERROR]", logError.message, logError.details, logError.hint);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[POST /api/blogs/[id]/view ERROR]", e.message);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// GET /api/blogs/[id]/view — returns analytics for that blog
export async function GET(req, { params }) {
  try {
    const { id } = await params;

    // We do not select 'continent' directly from DB in case the column is not created yet.
    // Instead, we will map it dynamically in JS from the country code.
    const { data: logs, error: fetchError } = await supabase
      .from("blog_view_logs")
      .select("device_type, source, country, state, viewed_at, referrer")
      .eq("blog_id", id)
      .order("viewed_at", { ascending: false });

    if (fetchError) {
      console.error("[blog_view_logs SELECT ERROR]", fetchError.message, fetchError.hint);
      return NextResponse.json({ total: 0, byDevice: {}, bySource: {}, byCountry: {}, byState: {}, byContinent: {}, recent: [] });
    }

    if (!logs || logs.length === 0) {
      return NextResponse.json({ total: 0, byDevice: {}, bySource: {}, byCountry: {}, byState: {}, byContinent: {}, recent: [] });
    }

    // Aggregate
    const byDevice  = {};
    const bySource  = {};
    const byCountry = {};
    const byState   = {};
    const byContinent = {};

    for (const l of logs) {
      byDevice[l.device_type]  = (byDevice[l.device_type]  || 0) + 1;
      bySource[l.source]       = (bySource[l.source]       || 0) + 1;
      if (l.country) {
        byCountry[l.country] = (byCountry[l.country] || 0) + 1;
        const continent = getContinent(l.country);
        if (continent) {
          byContinent[continent] = (byContinent[continent] || 0) + 1;
        }
      }
      if (l.state)   byState[l.state]     = (byState[l.state]     || 0) + 1;
    }

    return NextResponse.json({
      total: logs.length,
      byDevice,
      bySource,
      byCountry,
      byState,
      byContinent,
      recent: logs.slice(0, 20),
    });
  } catch (e) {
    console.error("[GET /api/blogs/[id]/view ERROR]", e.message);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
