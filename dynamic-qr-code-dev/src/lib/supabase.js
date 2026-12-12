import { createClient } from "@supabase/supabase-js";

// Check environment variables first, then localStorage overrides, then publishable fallback
const getInitialConfig = () => {
  let url = import.meta.env.VITE_SUPABASE_URL;
  let key = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (typeof window !== "undefined") {
    let localUrl = localStorage.getItem("DYNAMIC_QR_SUPABASE_URL");
    const localKey = localStorage.getItem("DYNAMIC_QR_SUPABASE_KEY");

    // Clean up misspelled legacy cached URL if present
    if (localUrl && localUrl.includes("nxkdzpjonidfjiigiidf")) {
      localStorage.removeItem("DYNAMIC_QR_SUPABASE_URL");
      localUrl = null;
    }

    if (localUrl) url = localUrl;
    if (localKey) key = localKey;
  }
  return { url, key };
};

let { url: currentUrl, key: currentKey } = getInitialConfig();

// Create client instance safely
export const initSupabaseClient = (url, key) => {
  if (url && key && url.startsWith("http")) {
    try {
      return createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      });
    } catch (e) {
      console.warn("Failed to create Supabase client:", e);
      return null;
    }
  }
  return null;
};

export let supabase = initSupabaseClient(currentUrl, currentKey);

export const isSupabaseConfigured = () => {
  return Boolean(supabase && currentUrl && currentKey);
};

export const updateSupabaseCredentials = (url, key) => {
  currentUrl = url.trim();
  currentKey = key.trim();
  if (typeof window !== "undefined") {
    localStorage.setItem("DYNAMIC_QR_SUPABASE_URL", currentUrl);
    localStorage.setItem("DYNAMIC_QR_SUPABASE_KEY", currentKey);
  }
  supabase = initSupabaseClient(currentUrl, currentKey);
  return isSupabaseConfigured();
};

export const getSupabaseConfig = () => ({
  url: currentUrl,
  key: currentKey,
  isConfigured: isSupabaseConfigured(),
});
