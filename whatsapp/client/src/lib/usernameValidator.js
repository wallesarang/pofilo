import { api } from '../api';

const IG_ALLOWED = /^[a-z0-9._]+$/;
const IG_ONLY_DIGITS = /^[0-9._]+$/;
const RESERVED = new Set([
  'admin', 'administrator', 'root', 'system', 'support', 'help', 'whape',
  'official', 'api', 'auth', 'login', 'signin', 'signup', 'register',
  'workspace', 'dashboard', 'settings', 'billing', 'payment', 'payments',
  'pricing', 'docs', 'blog', 'contact', 'about', 'terms', 'privacy',
  'security', 'status', 'mail', 'null', 'undefined', 'me', 'self', 'home', 'app'
]);

export function sanitizeUsernameInput(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 30);
}

/**
 * Instagram-style username validation algorithm:
 * - 3–30 chars, lowercase
 * - Only letters (a-z), digits (0-9), periods (.), underscores (_)
 * - Cannot start or end with a period
 * - No consecutive periods ("..")
 * - Must include at least one letter (cannot be purely numbers/punctuation)
 * - Not a reserved handle
 */
export function validateInstagramUsername(raw) {
  const username = String(raw || '').trim().replace(/^@+/, '').toLowerCase();
  if (!username) {
    return { valid: false, username: '', reason: 'Choose a username.' };
  }
  if (username.length < 3) {
    return { valid: false, username, reason: 'Username must be at least 3 characters.' };
  }
  if (username.length > 30) {
    return { valid: false, username, reason: 'Username cannot exceed 30 characters.' };
  }
  if (!IG_ALLOWED.test(username)) {
    return { valid: false, username, reason: 'Only letters, numbers, periods (.), and underscores (_) allowed.' };
  }
  if (username.startsWith('.') || username.endsWith('.')) {
    return { valid: false, username, reason: 'Username cannot start or end with a period.' };
  }
  if (username.includes('..')) {
    return { valid: false, username, reason: 'Username cannot contain consecutive periods (..).' };
  }
  if (IG_ONLY_DIGITS.test(username)) {
    return { valid: false, username, reason: 'Username must include at least one letter.' };
  }
  if (RESERVED.has(username)) {
    return { valid: false, username, reason: 'This username is reserved. Try another.' };
  }
  return { valid: true, username, reason: '' };
}

export function detectIdentifierType(raw) {
  const val = String(raw || '').trim();
  if (!val) return 'empty';
  if (val.includes('@')) {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    return emailOk ? 'email' : 'invalid_email';
  }
  const digits = val.replace(/\D/g, '');
  if (digits.length >= 10 && digits.length <= 15) {
    return 'phone';
  }
  return 'invalid';
}

export function normalizePhoneDisplay(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `+91${digits.slice(1)}`;
  return `+${digits}`;
}

export async function checkUsernameOnServer(raw) {
  const local = validateInstagramUsername(raw);
  if (!local.valid) {
    return { ...local, available: false, suggestions: [] };
  }
  try {
    const res = await api(`/api/auth/check-username?username=${encodeURIComponent(local.username)}`);
    if (res.status === 404) {
      // Older server fallback: local Instagram validation passed
      return { valid: true, available: true, username: local.username, reason: '', suggestions: [] };
    }
    const data = await res.json();
    if (data && typeof data.available === 'boolean') {
      return {
        valid: Boolean(data.valid),
        available: Boolean(data.available),
        username: data.username || local.username,
        reason: data.reason || '',
        suggestions: Array.isArray(data.suggestions) ? data.suggestions : []
      };
    }
  } catch { }
  return { valid: true, available: true, username: local.username, reason: '', suggestions: [] };
}

export async function lookupAccountOnServer(identifier) {
  try {
    const res = await api('/api/auth/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: String(identifier || '').trim() })
    });
    if (res.status === 404) {
      return { supported: false };
    }
    const data = await res.json();
    if (res.ok && data.success) {
      return { supported: true, ...data };
    }
    return { supported: true, error: data.error || 'Could not verify account.' };
  } catch {
    return { supported: false };
  }
}

export function isAddressComplete(addr) {
  if (!addr) return false;
  return Boolean(
    String(addr.line1 || '').trim() &&
    String(addr.city || '').trim() &&
    String(addr.postalCode || '').trim()
  );
}
