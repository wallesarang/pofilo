import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/supabase';
import { Resend } from 'resend';
import { isLoopbackOrPrivateIp, isExcludedAdminIp, normalizeIp } from '@/lib/getClientIp';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { sanitizePostgrestId } from '@/lib/adminSecurity';

const rawServerUrl = (process.env.WHAPE_SERVER_URL || '').trim();
const WHAPE_SERVER_URL = (!rawServerUrl || rawServerUrl.toLowerCase().includes('wacapi'))
  ? 'https://wapi.5araang.in'
  : rawServerUrl.replace(/\/$/, '');
const ADMIN_SECRET = (process.env.WHAPE_ADMIN_SECRET || '').trim();
const resendApiKey = process.env.RESEND_API_KEY || '';
const resend = resendApiKey ? new Resend(resendApiKey) : null;
const noStoreHeaders = { 'Cache-Control': 'private, no-store' };

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 10;

/**
 * Helper to safely parse API key name if stored as JSON
 */
function parseKeyName(rawName, prefix) {
  if (!rawName) return `API Key (${prefix || 'live'})`;
  try {
    if (rawName.startsWith('{') && rawName.endsWith('}')) {
      const parsed = JSON.parse(rawName);
      return parsed.n || parsed.name || `API Key (${prefix || 'live'})`;
    }
  } catch (_) {}
  return rawName;
}

/**
 * Format API key in encrypted/masked format for secure admin display
 */
function formatEncryptedKey(key) {
  const hash = key.key_hash || '';
  const prefix = key.key_prefix ? key.key_prefix.replace(/\.+$/, '') : 'wh_live_key';
  const lastFour = hash.length >= 4 ? hash.slice(-4) : '****';
  return `${prefix.slice(0, 10)}••••••••••••${lastFour}`;
}

/**
 * GET /api/admin/whape
 * Real-time Supabase-backed Gateway Administration:
 * - Profiles (Pro vs Free breakdown)
 * - Encrypted API Keys
 * - Message Logs
 * - Live Visits
 * - Payments
 * - WhatsApp Gateway Sessions
 */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  }

  let masterBotData = { ready: false, phone: null, qr: null };
  let gatewayTelemetry = null;

  // 1. Silent ping to VPS Baileys worker (timeout 3000ms, NO console warning spam)
  if (ADMIN_SECRET) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);

      const [statusRes, qrRes] = await Promise.allSettled([
        fetch(`${WHAPE_SERVER_URL}/api/admin/whatsapp/status`, {
          headers: { 'x-admin-key': ADMIN_SECRET },
          signal: controller.signal
        }),
        fetch(`${WHAPE_SERVER_URL}/api/admin/whatsapp/qr`, {
          headers: { 'x-admin-key': ADMIN_SECRET },
          signal: controller.signal
        })
      ]);

      clearTimeout(timeout);

      const statusJson = statusRes.status === 'fulfilled' && statusRes.value.ok ? await statusRes.value.json().catch(() => null) : null;
      const qrJson = qrRes.status === 'fulfilled' && qrRes.value.ok ? await qrRes.value.json().catch(() => null) : null;

      masterBotData = {
        ready: Boolean(statusJson?.ready),
        phone: statusJson?.phone || null,
        connectedPhones: statusJson?.connectedPhones || (statusJson?.phone ? [statusJson.phone] : []),
        totalConnected: statusJson?.totalConnected ?? (statusJson?.ready ? 1 : 0),
        nodes: statusJson?.nodes || statusJson?.pool?.nodes || [],
        qr: qrJson?.qr || null
      };
    } catch (_) {
      // Silent catch - server offline or standby, no console spam
    }
  }

  // 2. Fetch all real data in parallel from Supabase PostgreSQL
  let profiles = [];
  let apiKeys = [];
  let messageLogs = [];
  let visits = [];
  let payments = [];
  let gatewaySettings = { basic_price: 100, pro_price: 299, free_quota: 300, basic_quota: 1000, pro_quota: 5000, banned_emails: [] };

  try {
    const [pRes, kRes, mRes, vRes, payRes, setRes] = await Promise.allSettled([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('api_keys').select('*').order('created_at', { ascending: false }),
      supabase.from('message_logs').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('visits').select('*').or('page.ilike.%whape%,page.ilike.%5175%,page.ilike.%wapi%').order('created_at', { ascending: false }).limit(50),
      supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('settings').select('*').eq('key', 'whape_gateway_settings').single()
    ]);

    if (pRes.status === 'fulfilled' && pRes.value.data) profiles = pRes.value.data;
    if (kRes.status === 'fulfilled' && kRes.value.data) apiKeys = kRes.value.data;
    if (mRes.status === 'fulfilled' && mRes.value.data) messageLogs = mRes.value.data;
    if (vRes.status === 'fulfilled' && vRes.value.data) {
      visits = (vRes.value.data || [])
        .filter(v => {
          if (!v) return false;
          const ip = normalizeIp(v.ip || '');
          if (ip && (isExcludedAdminIp(ip) || isLoopbackOrPrivateIp(ip))) return false;
          const p = (v.page || '').toLowerCase();
          if (p.includes('@')) return false;
          return true;
        })
        .map(v => ({
          ...v,
          ip: normalizeIp(v.ip || ''),
          createdAt: v.created_at,
        }));
    }
    if (payRes.status === 'fulfilled' && payRes.value.data) payments = payRes.value.data;
    if (setRes.status === 'fulfilled' && setRes.value.data?.value) {
      gatewaySettings = { ...gatewaySettings, ...setRes.value.data.value };
    }
  } catch (err) {
    console.warn('[WHAPE ADMIN] Supabase fetch notice:', err.message);
  }

  // Map profile dictionary for quick lookups
  const profileMap = new Map();
  profiles.forEach(p => {
    profileMap.set(p.id, p);
    if (p.email) profileMap.set(p.email, p);
  });

  // Filter out any legacy dummy @dev.whape accounts
  const validProfiles = profiles.filter(p => p.email && !p.email.toLowerCase().endsWith('@dev.whape'));

  // Calculate Pro vs Free customer breakdown
  const proUsers = validProfiles.filter(p => (p.plan || '').toLowerCase() === 'pro');
  const freeUsers = validProfiles.filter(p => (p.plan || '').toLowerCase() !== 'pro');

  const customerList = validProfiles.map(p => ({
    id: p.id,
    email: p.email || 'developer@whape.in',
    plan: (p.plan || 'free').toLowerCase(),
    dailyLimit: p.daily_limit || (p.plan === 'pro' ? (gatewaySettings.pro_quota || 200) : (gatewaySettings.free_quota || 5)),
    role: p.role || 'user',
    banned: p.role === 'banned' || (gatewaySettings.banned_emails || []).includes(p.email),
    createdAt: p.created_at,
    updatedAt: p.updated_at
  }));

  // Format API keys securely with encrypted masking
  const formattedApiKeys = apiKeys.map(k => {
    const owner = profileMap.get(k.user_id) || {};
    return {
      id: k.id,
      userId: k.user_id,
      ownerEmail: owner.email || 'developer@whape.in',
      name: parseKeyName(k.name, k.key_prefix),
      keyPrefix: k.key_prefix || 'wh_live_***',
      encryptedDisplay: formatEncryptedKey(k),
      keyHash: k.key_hash ? `${k.key_hash.slice(0, 8)}...${k.key_hash.slice(-6)}` : 'sha256:present',
      isActive: Boolean(k.is_active),
      lastUsedAt: k.last_used_at,
      createdAt: k.created_at
    };
  });

  // Format message logs with owner context
  const formattedLogs = messageLogs.map(m => {
    const owner = profileMap.get(m.user_id) || {};
    return {
      id: m.id,
      userId: m.user_id,
      senderEmail: owner.email || 'System Gateway',
      recipient: m.recipient,
      messagePreview: m.message_preview || '',
      status: m.status || 'delivered',
      messageId: m.message_id,
      error: m.error || null,
      createdAt: m.created_at
    };
  });

  // WhatsApp Gateway multi-device status
  const whatsappSessions = [
    {
      id: 'session-master',
      name: 'Primary Baileys Node',
      role: 'Master Gateway Bot',
      phone: masterBotData.phone,
      ready: masterBotData.ready,
      qr: masterBotData.qr,
      maxLimit: 'Unlimited'
    }
  ];

  return NextResponse.json({
    success: true,
    timestamp: new Date().toISOString(),
    // Gateway Dynamic Configuration
    gatewaySettings,
    // Core Gateway & Unlimited WhatsApp Accounts
    gateway: {
      ready: masterBotData.ready,
      connectedPhone: masterBotData.phone,
      connectedPhones: masterBotData.connectedPhones || [],
      totalConnected: masterBotData.totalConnected || 0,
      nodes: masterBotData.nodes || [],
      qr: masterBotData.qr,
      sessions: whatsappSessions,
      unlimitedMode: true
    },
    masterBot: masterBotData,
    // Customer Breakdown: Pro (200/day) vs Free (5/day)
    customers: {
      total: customerList.length,
      proCount: proUsers.length,
      freeCount: freeUsers.length,
      list: customerList
    },
    // API Keys in secure encrypted format
    apiKeys: {
      total: formattedApiKeys.length,
      activeCount: formattedApiKeys.filter(k => k.isActive).length,
      list: formattedApiKeys
    },
    // PostgreSQL Message Logs
    logs: {
      total: formattedLogs.length,
      list: formattedLogs
    },
    // Live Visitors & Telemetry
    visitors: {
      total: visits.length,
      list: visits
    },
    // AutoPay Captured Transactions
    payments: {
      total: payments.length,
      list: payments
    }
  });
}

/**
 * POST /api/admin/whape
 * Master WhatsApp Session Management & Gateway Admin Actions
 */
export async function POST(req) {
  if (!(await isAdmin())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // 1. Update Global Gateway Pricing & Quotas
    if (action === 'update_gateway_settings') {
      const { pro_price, free_quota, pro_quota } = body;
      const { data: existing } = await supabase.from('settings').select('*').eq('key', 'whape_gateway_settings').single();
      const updated = {
        pro_price: Number(pro_price) || 100,
        free_quota: Number(free_quota) || 5,
        pro_quota: Number(pro_quota) || 200,
        banned_emails: existing?.value?.banned_emails || []
      };
      const { error } = await supabase.from('settings').upsert({
        key: 'whape_gateway_settings',
        value: updated,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
      return NextResponse.json({ success: true, settings: updated });
    }

    // 2. Update Specific User Quota & Send Notification Email via Resend
    if (action === 'update_user_quota') {
      const { email, quota } = body;
      const newQuota = Number(quota);
      if (!email || isNaN(newQuota)) {
        return NextResponse.json({ success: false, error: 'Invalid email or quota' }, { status: 400 });
      }
      const { error } = await supabase.from('profiles').update({
        daily_limit: newQuota,
        updated_at: new Date().toISOString()
      }).eq('email', email);
      if (error) throw new Error(error.message);

      // Automated email notification via Resend
      if (resend) {
        try {
          await resend.emails.send({
            from: 'Whape Gateway <support@5araang.in>',
            to: email,
            subject: 'Your Whape Gateway Daily Quota has been updated',
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px 24px; background: #0c0d0e; color: #f4f4f5; border-radius: 16px; border: 1px solid #27272a;">
                <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Daily Quota Updated</h2>
                <p style="margin: 0 0 16px 0; color: #a1a1aa; font-size: 14px; line-height: 1.6;">Hello,</p>
                <p style="margin: 0 0 20px 0; color: #a1a1aa; font-size: 14px; line-height: 1.6;">Your Whape developer messaging limit has been updated by the administrator:</p>
                <div style="background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
                  <div style="font-size: 12px; color: #71717a; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">New Daily Quota</div>
                  <div style="font-size: 28px; font-weight: 700; color: #22c55e;">${newQuota} messages / day</div>
                </div>
                <p style="margin: 0 0 24px 0; color: #a1a1aa; font-size: 13px; line-height: 1.5;">You can monitor your real-time usage and API credentials in your workspace.</p>
                <a href="https://whape.5araang.in/workspace" style="display: inline-block; background: #22c55e; color: #000000; font-weight: 600; text-decoration: none; padding: 10px 22px; border-radius: 8px; font-size: 13px;">Open Workspace</a>
                <hr style="border: none; border-top: 1px solid #27272a; margin: 32px 0 16px 0;" />
                <p style="margin: 0; color: #52525b; font-size: 11px;">Whape Gateway · Direct Developer WhatsApp API</p>
              </div>
            `
          });
        } catch (emailErr) {
          console.warn('[WHAPE ADMIN] Resend email notice:', emailErr.message);
        }
      }
      return NextResponse.json({ success: true, email, quota: newQuota });
    }

    // 3. Toggle User Ban / Unban
    if (action === 'toggle_user_ban') {
      const { email, banned } = body;
      if (!email) return NextResponse.json({ success: false, error: 'Email required' }, { status: 400 });
      
      const newRole = banned ? 'banned' : 'user';
      await supabase.from('profiles').update({
        role: newRole,
        updated_at: new Date().toISOString()
      }).eq('email', email);

      // Also sync to whape_gateway_settings banned_emails array
      const { data: curSettings } = await supabase.from('settings').select('*').eq('key', 'whape_gateway_settings').single();
      let bannedList = curSettings?.value?.banned_emails || [];
      if (banned) {
        if (!bannedList.includes(email)) bannedList.push(email);
      } else {
        bannedList = bannedList.filter(e => e !== email);
      }
      const updatedVal = {
        pro_price: curSettings?.value?.pro_price || 100,
        free_quota: curSettings?.value?.free_quota || 5,
        pro_quota: curSettings?.value?.pro_quota || 200,
        banned_emails: bannedList
      };
      await supabase.from('settings').upsert({
        key: 'whape_gateway_settings',
        value: updatedVal,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });

      return NextResponse.json({ success: true, email, banned });
    }

    // 4. Update User Plan (free / basic / pro)
    if (action === 'update_user_plan') {
      const { email, plan } = body;
      const targetPlan = ['free', 'basic', 'pro'].includes((plan || '').toLowerCase())
        ? plan.toLowerCase()
        : 'free';
      const quota = targetPlan === 'pro' ? 5000 : (targetPlan === 'basic' ? 1000 : 300);

      const { error } = await supabase.from('profiles').update({
        plan: targetPlan,
        daily_limit: quota,
        updated_at: new Date().toISOString()
      }).eq('email', email);

      if (error) throw new Error(error.message);
      return NextResponse.json({ success: true, email, plan: targetPlan, quota });
    }

    // 4b. Delete / Remove User Account
    if (action === 'delete_user') {
      const { id, email } = body;
      if (!id && !email) {
        return NextResponse.json({ success: false, error: 'User ID or email required' }, { status: 400 });
      }
      let targetId = id;
      if (!targetId && email) {
        const { data: p } = await supabase.from('profiles').select('id').eq('email', email).maybeSingle();
        targetId = p?.id;
      }
      if (targetId) {
        await supabase.from('api_keys').delete().eq('user_id', targetId);
        await supabase.from('daily_usage').delete().eq('user_id', targetId);
        await supabase.from('message_logs').delete().eq('user_id', targetId);
        await supabase.from('payments').delete().eq('user_id', targetId);
        await supabase.from('profiles').delete().eq('id', targetId);
      } else if (email) {
        await supabase.from('profiles').delete().eq('email', email);
      }
      return NextResponse.json({ success: true, email: email || targetId });
    }

    // 5. Confirm Payment & Auto-Upgrade User to Pro
    if (action === 'confirm_payment') {
      const { paymentId, email, amount } = body;
      const nowIso = new Date().toISOString();

      if (paymentId) {
        const safePaymentId = sanitizePostgrestId(paymentId);
        if (!safePaymentId) {
          return NextResponse.json({ success: false, error: 'Invalid payment identifier' }, { status: 400, headers: noStoreHeaders });
        }
        await supabase.from('payments').update({
          status: 'captured',
          paid_at: nowIso,
          amount: Number(amount) || 100
        }).or(`id.eq.${safePaymentId},order_id.eq.${safePaymentId},utr.eq.${safePaymentId}`);
      }

      if (email) {
        await supabase.from('profiles').update({
          plan: 'pro',
          daily_limit: 200,
          updated_at: nowIso
        }).eq('email', email);

        if (resend) {
          try {
            await resend.emails.send({
              from: 'Whape Gateway <support@5araang.in>',
              to: email,
              subject: 'Payment Confirmed — Whape Pro Plan Activated!',
              html: `
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px 24px; background: #0c0d0e; color: #f4f4f5; border-radius: 16px; border: 1px solid #27272a;">
                  <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Payment Confirmed</h2>
                  <p style="margin: 0 0 16px 0; color: #a1a1aa; font-size: 14px; line-height: 1.6;">Hello,</p>
                  <p style="margin: 0 0 20px 0; color: #a1a1aa; font-size: 14px; line-height: 1.6;">Your payment of <strong>₹100</strong> has been confirmed! Your Whape Pro Plan is now active with <strong>200 messages/day</strong>.</p>
                  <a href="https://whape.5araang.in/workspace" style="display: inline-block; background: #22c55e; color: #000000; font-weight: 600; text-decoration: none; padding: 10px 22px; border-radius: 8px; font-size: 13px;">Open Workspace</a>
                  <hr style="border: none; border-top: 1px solid #27272a; margin: 32px 0 16px 0;" />
                  <p style="margin: 0; color: #52525b; font-size: 11px;">Whape Gateway · Direct Developer WhatsApp API</p>
                </div>
              `
            });
          } catch (e) {
            console.warn('[WHAPE ADMIN] Payment email notice:', e.message);
          }
        }
      }

      return NextResponse.json({ success: true, message: 'Payment confirmed and user upgraded to Pro' });
    }

    if (['master_logout', 'master_pairing_code', 'send_test_message', 'master_status', 'master_qr', 'master_refresh_qr'].includes(action) && !ADMIN_SECRET) {
      return NextResponse.json(
        { success: false, error: 'WHAPE_ADMIN_SECRET is not configured on this deployment.' },
        { status: 503, headers: noStoreHeaders }
      );
    }

    if (action === 'master_logout') {
      const res = await fetch(`${WHAPE_SERVER_URL}/api/admin/whatsapp/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': ADMIN_SECRET
        },
        body: JSON.stringify({ slotId: body.slotId || null })
      });
      const data = await res.json().catch(() => ({ success: true }));
      return NextResponse.json(data);
    }

    if (action === 'master_pairing_code') {
      const res = await fetch(`${WHAPE_SERVER_URL}/api/admin/whatsapp/pairing-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': ADMIN_SECRET
        },
        body: JSON.stringify({ phone: body.phone, slotId: body.slotId || null })
      });
      const data = await res.json();
      return NextResponse.json(data);
    }

    if (action === 'send_test_message') {
      const res = await fetch(`${WHAPE_SERVER_URL}/api/admin/whape/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': ADMIN_SECRET
        },
        body: JSON.stringify({ phone: body.phone, message: body.message })
      });
      const data = await res.json().catch(err => ({ success: false, error: err.message }));
      return NextResponse.json(data);
    }

    if (action === 'master_status') {
      const slotParam = body.slotId ? `?slotId=${encodeURIComponent(body.slotId)}` : '';
      const res = await fetch(`${WHAPE_SERVER_URL}/api/admin/whatsapp/status${slotParam}`, {
        headers: { 'x-admin-key': ADMIN_SECRET },
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({ ready: false }));
      return NextResponse.json(data);
    }

    if (action === 'master_qr' || action === 'master_refresh_qr') {
      const isForce = action === 'master_refresh_qr' || Boolean(body.force);
      const params = new URLSearchParams();
      if (isForce) params.set('refresh', 'true');
      if (body.slotId) params.set('slotId', body.slotId);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${WHAPE_SERVER_URL}/api/admin/whatsapp/qr${qs}`, {
        headers: { 'x-admin-key': ADMIN_SECRET },
        cache: 'no-store'
      });
      const data = await res.json();
      return NextResponse.json(data);
    }

    return NextResponse.json({ success: true, message: 'Action received' });
  } catch (err) {
    return NextResponse.json({
      success: false,
      error: err.message || 'Error processing request.'
    }, { status: 500 });
  }
}
