// Direct WhatsApp API Gateway URL — strictly points to VPS backend (wapi.5araang.in)
// Ignores any legacy wacapi.5araang.in environment variable on Vercel
const rawEnvUrl = (import.meta.env.VITE_API_URL || '').trim();
export const API_BASE = (!rawEnvUrl || rawEnvUrl.toLowerCase().includes('wacapi'))
  ? 'https://wapi.5araang.in'
  : rawEnvUrl.replace(/\/$/, '');

export async function api(path, options = {}) {
  let token = null;
  try {
    token = localStorage.getItem('wh_token') || sessionStorage.getItem('wh_token');
  } catch { }

  const headers = {
    ...(options.headers || {})
  };

  if (token && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: options.credentials || 'include',
    headers
  });

  return response;
}

export default API_BASE;
