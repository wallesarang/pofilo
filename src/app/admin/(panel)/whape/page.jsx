'use client';
/* eslint-disable react-doctor/no-giant-component, react-doctor/prefer-useReducer, react-doctor/no-fetch-in-effect */
import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  FiRefreshCw,
  FiSmartphone,
  FiKey,
  FiUsers,
  FiLock,
  FiCheckCircle,
  FiExternalLink
} from 'react-icons/fi';
import { useLiveVisitorStream, mergeLiveVisitIntoStats } from '@/hooks/useLiveVisitorStream';

const SOURCE_COLORS = {
  'Instagram': { bg: 'bg-pink-500/15', text: 'text-pink-400', dot: 'bg-pink-400' },
  'Google': { bg: 'bg-blue-500/15', text: 'text-blue-400', dot: 'bg-blue-400' },
  'LinkedIn': { bg: 'bg-sky-500/15', text: 'text-sky-400', dot: 'bg-sky-400' },
  'Twitter / X': { bg: 'bg-slate-500/15', text: 'text-slate-300', dot: 'bg-slate-300' },
  'Facebook': { bg: 'bg-indigo-500/15', text: 'text-indigo-400', dot: 'bg-indigo-400' },
  'YouTube': { bg: 'bg-red-500/15', text: 'text-red-400', dot: 'bg-red-400' },
  'Reddit': { bg: 'bg-orange-500/15', text: 'text-orange-400', dot: 'bg-orange-400' },
  'WhatsApp': { bg: 'bg-green-500/15', text: 'text-green-400', dot: 'bg-green-400' },
  'Bing': { bg: 'bg-teal-500/15', text: 'text-teal-400', dot: 'bg-teal-400' },
  'DuckDuckGo': { bg: 'bg-yellow-500/15', text: 'text-yellow-400', dot: 'bg-yellow-400' },
  'Direct': { bg: 'bg-white/8', text: 'text-white/50', dot: 'bg-white/40' },
  'GitHub': { bg: 'bg-purple-500/15', text: 'text-purple-400', dot: 'bg-purple-400' },
  'ChatGPT': { bg: 'bg-emerald-500/15', text: 'text-emerald-400', dot: 'bg-emerald-400' },
  'Gemini': { bg: 'bg-violet-500/15', text: 'text-violet-400', dot: 'bg-violet-400' },
  'Claude': { bg: 'bg-[#ff6b1a]/15', text: 'text-[#ff6b1a]', dot: 'bg-[#ff6b1a]' },
  'Meta AI': { bg: 'bg-sky-600/15', text: 'text-sky-300', dot: 'bg-sky-300' },
  'Perplexity': { bg: 'bg-cyan-500/15', text: 'text-cyan-400', dot: 'bg-cyan-400' }
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function sourceMeta(s) {
  return SOURCE_COLORS[s] ?? { bg: 'bg-white/8', text: 'text-white/40', dot: 'bg-white/30' };
}

function timeAgo(dateInput) {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'number' ? new Date(dateInput) : new Date(dateInput);
  if (isNaN(date.getTime())) return '—';
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const days = Math.floor(s / 86400);
  return `${days}d ago`;
}

function formatVisitTime(dateInput) {
  if (!dateInput) return { isToday: false, primary: '—', relative: '', time: '' };
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return { isToday: false, primary: '—', relative: '', time: '' };

  const istDay = (dt) => dt.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const now = new Date();
  const isToday = istDay(d) === istDay(now);
  const timeStr = d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return {
    isToday,
    primary: d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric' }),
    relative: timeAgo(d),
    time: timeStr
  };
}

function getCountryName(c) {
  if (!c) return 'Unknown';
  const map = {
    IN: 'India', US: 'United States', PK: 'Pakistan', EG: 'Egypt', BD: 'Bangladesh',
    ID: 'Indonesia', JP: 'Japan', CN: 'China', GB: 'United Kingdom', DE: 'Germany'
  };
  return map[c.toUpperCase()] || c;
}

function getDeviceType(ua) {
  if (!ua) return 'Desktop';
  const u = ua.toLowerCase();
  if (u.includes('mobile') || u.includes('android') || u.includes('iphone')) return 'Mobile';
  if (u.includes('macintosh') || u.includes('mac os')) return 'Mac (Apple)';
  if (u.includes('linux')) return 'Linux PC';
  if (u.includes('windows')) return 'Windows PC';
  return 'Desktop';
}

function parseSourceClient(referrer, source, userAgent) {
  if (source && source !== 'Direct' && source !== 'direct') {
    const sClean = source.trim().toLowerCase();
    if (sClean.includes('instagram')) return 'Instagram';
    if (sClean.includes('whatsapp')) return 'WhatsApp';
    if (sClean.includes('twitter') || sClean === 'x') return 'Twitter / X';
    if (sClean.includes('facebook')) return 'Facebook';
    if (sClean.includes('linkedin')) return 'LinkedIn';
    if (sClean.includes('youtube')) return 'YouTube';
    if (sClean.includes('reddit')) return 'Reddit';
    if (sClean.includes('tiktok')) return 'TikTok';
    if (sClean.includes('telegram')) return 'Telegram';
    if (sClean.includes('snapchat')) return 'Snapchat';
    if (sClean.includes('pinterest')) return 'Pinterest';
    if (sClean.includes('github')) return 'GitHub';
    if (sClean.includes('google')) return 'Google';
    if (sClean.includes('bing')) return 'Bing';
    if (sClean.includes('chatgpt')) return 'ChatGPT';
    if (sClean.includes('gemini')) return 'Gemini';
    if (sClean.includes('claude')) return 'Claude';
    if (sClean.includes('perplexity')) return 'Perplexity';
    if (SOURCE_COLORS[source]) return source;
  }

  if (referrer && referrer !== 'Direct' && referrer !== 'direct') {
    const lowerRef = referrer.toLowerCase().trim();
    if (lowerRef.includes('chatgpt')) return 'ChatGPT';
    if (lowerRef.includes('gemini')) return 'Gemini';
    if (lowerRef.includes('claude')) return 'Claude';
    if (lowerRef.includes('perplexity')) return 'Perplexity';
    if (lowerRef.includes('copilot')) return 'Copilot';
    if (lowerRef.includes('grok')) return 'Grok';
    if (lowerRef.includes('meta.ai')) return 'Meta AI';
    if (lowerRef.includes('google.')) return 'Google';
    if (lowerRef.includes('bing.')) return 'Bing';
    if (lowerRef.includes('yahoo.')) return 'Yahoo';
    if (lowerRef.includes('duckduckgo.')) return 'DuckDuckGo';
    if (lowerRef.includes('yandex.')) return 'Yandex';
    if (lowerRef.includes('baidu.')) return 'Baidu';
    if (lowerRef.includes('instagram.com')) return 'Instagram';
    if (lowerRef.includes('linkedin.com')) return 'LinkedIn';
    if (lowerRef.includes('t.co') || lowerRef.includes('twitter.com') || lowerRef.includes('x.com')) return 'Twitter / X';
    if (lowerRef.includes('github.com')) return 'GitHub';
    if (lowerRef.includes('youtube.com')) return 'YouTube';
    if (lowerRef.includes('reddit.com')) return 'Reddit';
    if (lowerRef.includes('facebook.com')) return 'Facebook';
    if (lowerRef.includes('t.me')) return 'Telegram';
    if (lowerRef.includes('whatsapp') || lowerRef.includes('wa.me')) return 'WhatsApp';
    try {
      const url = new URL(referrer.startsWith('http') ? referrer : `https://${referrer}`);
      const h = url.hostname.replace(/^www\./, '');
      if (h) return h;
    } catch {}
    return 'Referral';
  }

  return 'Direct';
}

function getCleanVisitPath(raw) {
  if (!raw) return '/';
  let p = String(raw).trim();
  try {
    if (p.startsWith('http://') || p.startsWith('https://')) {
      p = new URL(p).pathname || '/';
    }
  } catch (_) {}
  p = p.replace(/^https?:\/\//i, '');
  while (/^(whape\.(5araang\.in|dev)|5araang\.in|qrwalla\.in|localhost(:\d+)?)\//i.test(p)) {
    p = p.replace(/^(whape\.(5araang\.in|dev)|5araang\.in|qrwalla\.in|localhost(:\d+)?)\//i, '');
  }
  p = p.replace(/^(whape\.(5araang\.in|dev)|5araang\.in|qrwalla\.in)$/i, '/');
  if (p.includes('.vercel.app')) {
    p = p.substring(p.lastIndexOf('.vercel.app') + 11);
  }
  if (!p.startsWith('/')) p = '/' + p;
  return p || '/';
}

function decodeGeo(val) {
  if (!val) return '';
  try {
    return decodeURIComponent(String(val).replace(/\+/g, ' ')).trim();
  } catch {
    return String(val).trim();
  }
}

export default function WhapeAdminDashboard() {
  const [stats, setStats] = useState(null);
  const [whapeData, setWhapeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const refreshingRef = useRef(false);
  const { push } = useRouter();

  // Chart state
  const [chartPeriod, setChartPeriod] = useState('7d'); // 'today' | '7d' | '1m' | '6m' | '1y'

  // Modals
  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [showLocationsModal, setShowLocationsModal] = useState(false);
  const [showPagesModal, setShowPagesModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [fullLogs, setFullLogs] = useState([]);
  const [fullLogsLoading, setFullLogsLoading] = useState(false);
  const [fullLogsTotal, setFullLogsTotal] = useState(0);
  const [logsPage, setLogsPage] = useState(1);
  const [masterQr, setMasterQr] = useState(null);
  const [loadingMasterQr, setLoadingMasterQr] = useState(false);
  const [disconnectingBot, setDisconnectingBot] = useState(false);

  // WhatsApp Pairing & Testing state
  const [connectTab, setConnectTab] = useState('qr'); // 'qr' | 'code'
  const [pairingPhone, setPairingPhone] = useState('');
  const [pairingCode, setPairingCode] = useState(null);
  const [loadingPairingCode, setLoadingPairingCode] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Gateway Settings & User Admin Controls
  const [proPrice, setProPrice] = useState(100);
  const [freeQuota, setFreeQuota] = useState(5);
  const [proQuota, setProQuota] = useState(200);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState(null);

  const [userQuotaInputs, setUserQuotaInputs] = useState({});
  const [updatingUserEmail, setUpdatingUserEmail] = useState(null);
  const [userAdminMsg, setUserAdminMsg] = useState(null);
  const [confirmingPaymentId, setConfirmingPaymentId] = useState(null);

  const filterValidVisit = (v) => {
    if (!v) return false;
    const ip = (v.ip || '').trim().replace(/^::ffff:/i, '');
    if (ip) {
      if (ip === '157.51.207.199' || ip.includes('157.51.207.199') || ip === '::1' || ip === '127.0.0.1' || ip === 'localhost') return false;
      if (ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return false;
    }
    const page = (v.page || '').toLowerCase();
    if (page.includes('@') || page.includes('dev.whape') || page.includes('/api/')) return false;
    return true;
  };

  const fetchFullLogs = useCallback(async (page = 1) => {
    setFullLogsLoading(true);
    const params = new URLSearchParams();
    params.set('site', 'whape');
    params.set('logPage', page);
    params.set('logLimit', '50');
    const r = await fetch(`/api/analytics/stats?${params.toString()}`).catch(() => null);
    if (r?.ok) {
      const data = await r.json().catch(() => null);
      if (data) {
        setFullLogs((data.recentVisits || []).filter(filterValidVisit));
        setFullLogsTotal(data.totalLogs || data.totalVisits || 0);
        setLogsPage(page);
      }
    }
    setFullLogsLoading(false);
  }, []);

  const openLogsModal = () => {
    setShowLogsModal(true);
    fetchFullLogs(1);
  };

  // Fetch both stats and whape management data
  const fetchData = useCallback(async (isSilent = false) => {
    if (!isSilent) refreshingRef.current = true;

    try {
      const [statsRes, whapeRes] = await Promise.allSettled([
        fetch('/api/analytics/stats?site=whape'),
        fetch('/api/admin/whape')
      ]);

      if (statsRes.status === 'fulfilled') {
        if (statsRes.value.status === 401) { push('/admin/login'); return; }
        if (statsRes.value.ok) {
          const sJson = await statsRes.value.json().catch(() => null);
          if (sJson) setStats(sJson);
        }
      }

      if (whapeRes.status === 'fulfilled') {
        if (whapeRes.value.status === 401) { push('/admin/login'); return; }
        if (whapeRes.value.ok) {
          const wJson = await whapeRes.value.json().catch(() => null);
          if (wJson) {
            setWhapeData(wJson);
            if (wJson.masterBot?.qr) setMasterQr(wJson.masterBot.qr);
            if (wJson.gatewaySettings) {
              setProPrice(prev => (prev === 100 && wJson.gatewaySettings.pro_price) ? wJson.gatewaySettings.pro_price : prev);
              setFreeQuota(prev => (prev === 5 && wJson.gatewaySettings.free_quota) ? wJson.gatewaySettings.free_quota : prev);
              setProQuota(prev => (prev === 200 && wJson.gatewaySettings.pro_quota) ? wJson.gatewaySettings.pro_quota : prev);
            }
          }
        }
      }

      setLastUpdated(new Date());
    } catch (_) {
      /* silent */
    } finally {
      setLoading(false);
      refreshingRef.current = false;
    }
  }, [push]);

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  // Real-time WSS visitor stream (replaces 5s polling to eliminate Vercel Fluid CPU burn)
  const handleLiveVisitor = useCallback((visitor) => {
    if (!visitor || visitor.site !== 'whape' || visitor.isTest) return;
    setStats((prev) => mergeLiveVisitIntoStats(prev, visitor, 'whape'));
    setWhapeData((prev) => {
      if (!prev?.visitors) return prev;
      return {
        ...prev,
        visitors: {
          total: (prev.visitors.total || 0) + 1,
          list: [visitor, ...(prev.visitors.list || [])].slice(0, 50),
        },
      };
    });
    setLastUpdated(new Date());
  }, []);
  useLiveVisitorStream(handleLiveVisitor);

  // Auto-poll status & QR code while modal is open
  const [activeSlotId, setActiveSlotId] = useState(null);
  const [pairingError, setPairingError] = useState(null);

  useEffect(() => {
    if (!showConnectModal) return;
    let cancelled = false;

    const poll = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/admin/whape', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'master_status', slotId: activeSlotId })
        });
        const data = await res.json();
        if (cancelled) return;
        const isTargetReady = activeSlotId ? Boolean(data.slot?.ready) : Boolean(data.ready);
        const targetQr = activeSlotId ? (data.slot?.qr || null) : (data.qr || null);
        if (isTargetReady) {
          setShowConnectModal(false);
          setActiveSlotId(null);
          fetchData(false);
        } else if (targetQr) {
          setMasterQr(targetQr);
        }
      } catch (_) {}
    };

    const iv = setInterval(poll, 6000);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [showConnectModal, activeSlotId, fetchData]);

  // Master WhatsApp Connect Handlers
  const handleOpenConnect = async (forceRefresh = false, requestedSlotId = null) => {
    setShowConnectModal(true);
    setLoadingMasterQr(true);
    setPairingCode(null);
    setPairingError(null);
    setMasterQr(null);
    const slotToUse = requestedSlotId || activeSlotId || (gateway?.ready ? 'new' : null);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: forceRefresh ? 'master_refresh_qr' : 'master_qr',
          force: Boolean(forceRefresh),
          slotId: slotToUse
        })
      });
      const resJson = await res.json();
      if (resJson.slotId) {
        setActiveSlotId(resJson.slotId);
      }
      if (resJson.ready) {
        setShowConnectModal(false);
        setActiveSlotId(null);
        fetchData(false);
      } else if (resJson.qr) {
        setMasterQr(resJson.qr);
      }
    } catch {
      /* silent */
    } finally {
      setLoadingMasterQr(false);
    }
  };

  const handleRequestPairingCode = async (e) => {
    e?.preventDefault();
    if (!pairingPhone) return;
    setLoadingPairingCode(true);
    setPairingCode(null);
    setPairingError(null);
    const slotToUse = activeSlotId || (gateway?.ready ? 'new' : null);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'master_pairing_code',
          phone: pairingPhone.replace(/\D/g, ''),
          slotId: slotToUse
        })
      });
      const data = await res.json();
      if (data.slotId) setActiveSlotId(data.slotId);
      if (data.code) {
        setPairingCode(data.code);
      } else {
        setPairingError(data.error || 'Could not generate pairing code. Try again in a few seconds.');
      }
    } catch (err) {
      setPairingError(err.message || 'Network error requesting pairing code.');
    } finally {
      setLoadingPairingCode(false);
    }
  };

  const handleSendTestMessage = async (e) => {
    e?.preventDefault();
    if (!testPhone || !testMessage) return;
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_test_message',
          phone: testPhone.replace(/\D/g, ''),
          message: testMessage
        })
      });
      const data = await res.json();
      setTestResult(data);
      if (data.success) {
        setTestMessage('');
        fetchData(false);
      }
    } catch (err) {
      setTestResult({ success: false, error: err.message });
    } finally {
      setSendingTest(false);
    }
  };

  const handleMasterDisconnect = async (slotId = null, phoneLabel = null) => {
    const label = phoneLabel || slotId || 'WhatsApp instance';
    if (!confirm(`Disconnect ${label}?`)) return;
    setDisconnectingBot(true);
    try {
      await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'master_logout', slotId })
      });
      setShowConnectModal(false);
      fetchData(false);
    } finally {
      setDisconnectingBot(false);
    }
  };

  const handleSaveGatewaySettings = async (e) => {
    e?.preventDefault();
    setSavingSettings(true);
    setSettingsStatus(null);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_gateway_settings',
          pro_price: Number(proPrice),
          free_quota: Number(freeQuota),
          pro_quota: Number(proQuota)
        })
      });
      const data = await res.json();
      if (data.success) {
        setSettingsStatus({ success: true, text: '✓ Pricing & quotas updated successfully!' });
        fetchData(false);
      } else {
        setSettingsStatus({ success: false, text: data.error || 'Failed to save settings' });
      }
    } catch (err) {
      setSettingsStatus({ success: false, text: err.message });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateUserQuota = async (email) => {
    const quota = userQuotaInputs[email];
    if (quota === undefined || quota === '' || isNaN(Number(quota))) {
      alert('Please enter a valid numeric daily quota.');
      return;
    }
    setUpdatingUserEmail(email);
    setUserAdminMsg(null);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_user_quota',
          email,
          quota: Number(quota)
        })
      });
      const data = await res.json();
      if (data.success) {
        setUserAdminMsg({ email, success: true, text: `✓ Quota set to ${quota}/day & email sent to ${email}!` });
        fetchData(false);
      } else {
        setUserAdminMsg({ email, success: false, text: data.error || 'Failed to update quota' });
      }
    } catch (err) {
      setUserAdminMsg({ email, success: false, text: err.message });
    } finally {
      setUpdatingUserEmail(null);
    }
  };

  const handleToggleBan = async (email, currentBanned) => {
    const actionName = currentBanned ? 'Unban' : 'Ban';
    if (!confirm(`${actionName} user ${email}? ${currentBanned ? 'They will regain API and workspace access.' : 'They will be blocked from API message dispatch and OTP login.'}`)) return;
    setUpdatingUserEmail(email);
    setUserAdminMsg(null);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_user_ban',
          email,
          banned: !currentBanned
        })
      });
      const data = await res.json();
      if (data.success) {
        setUserAdminMsg({ email, success: true, text: `✓ User ${email} has been ${currentBanned ? 'unbanned' : 'banned'}.` });
        fetchData(false);
      }
    } catch (err) {
      setUserAdminMsg({ email, success: false, text: err.message });
    } finally {
      setUpdatingUserEmail(null);
    }
  };

  const handleTogglePlan = async (email, targetPlan) => {
    const newPlan = ['free', 'basic', 'pro'].includes(targetPlan) ? targetPlan : 'free';
    setUpdatingUserEmail(email);
    setUserAdminMsg(null);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_user_plan',
          email,
          plan: newPlan
        })
      });
      const data = await res.json();
      if (data.success) {
        setUserAdminMsg({ email, success: true, text: `✓ Plan changed to ${newPlan.toUpperCase()} (${data.quota}/day).` });
        fetchData(false);
      } else {
        setUserAdminMsg({ email, success: false, text: data.error || 'Failed to update plan in SQL.' });
      }
    } catch (err) {
      setUserAdminMsg({ email, success: false, text: err.message });
    } finally {
      setUpdatingUserEmail(null);
    }
  };

  const handleConfirmPayment = async (paymentId, email, amount) => {
    if (!confirm(`Confirm ₹${amount || 100} payment for ${email || 'customer'} and activate Pro tier (200/day)?`)) return;
    setConfirmingPaymentId(paymentId);
    try {
      const res = await fetch('/api/admin/whape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm_payment',
          paymentId,
          email,
          amount: amount || 100
        })
      });
      const data = await res.json();
      if (data.success) {
        alert(`Payment confirmed! ${email || 'Customer'} is now active on Pro with 200 msgs/day.`);
        fetchData(false);
      }
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      setConfirmingPaymentId(null);
    }
  };

  if (loading && !stats && !whapeData) {
    return (
      <div className="flex items-center justify-center h-72">
        <div className="flex items-center gap-3 text-white/30 text-sm">
          <FiRefreshCw className="animate-spin text-[#ff6b1a]" size={16} />
          <span>Loading Whape Gateway Dashboard…</span>
        </div>
      </div>
    );
  }

  const s = stats || {};
  const w = whapeData || {};
  const gateway = w.gateway || { ready: false, connectedPhone: null };
  const customers = w.customers || { total: 0, proCount: 0, freeCount: 0, list: [] };
  const apiKeys = w.apiKeys || { total: 0, activeCount: 0, list: [] };
  const logs = w.logs || { total: 0, list: [] };

  const totalV = s.totalVisits ?? w.visitors?.total ?? 0;
  const todayV = s.todayVisits ?? 0;
  const activeNow = s.activeUsers ?? 0;
  const maxCountry = s.visitsByCountry?.[0]?.count || 1;
  const maxAI = s.aiVisits?.[0]?.count || 1;

  // Chart data based on selected period
  const chartData = chartPeriod === 'today' ? (s.visitsPerHourToday || [])
    : chartPeriod === '7d' ? (s.visitsPerDay || [])
      : chartPeriod === '1m' ? (s.visitsPerDay30 || [])
        : chartPeriod === '6m' ? (s.visitsPerMonth6 || [])
          : (s.visitsPerMonth12 || []);
  const maxChart = Math.max(...(chartData.map(v => v.count) || [1]), 1);
  const chartLabel = chartPeriod === 'today' ? 'Today'
    : chartPeriod === '7d' ? 'Last 7 Days'
      : chartPeriod === '1m' ? 'Last 30 Days'
        : chartPeriod === '6m' ? 'Last 6 Months'
          : 'Last 12 Months';
  const chartTotal = chartData.reduce((sum, v) => sum + v.count, 0);

  const formatChartLabel = (id) => {
    if (!id) return '';
    if (chartPeriod === 'today') {
      const hour = parseInt(id.split(':')[0], 10);
      const ampm = hour >= 12 ? 'pm' : 'am';
      const h12 = hour % 12 || 12;
      return `${h12}${ampm}`;
    }
    if (chartPeriod === '7d' || chartPeriod === '1m') return id.slice(5);
    const [y, m] = id.split('-');
    const monthShort = MONTH_NAMES[parseInt(m, 10) - 1]?.slice(0, 3) || m;
    return chartPeriod === '6m' ? monthShort : `${monthShort} '${y.slice(2)}`;
  };

  return (
    <div>
      {/* ── 1. HEADER (Exact match to main admin dashboard) ─── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-0 mb-4 md:mb-1">
        <div>
          <h1 className="text-white text-2xl font-bold">Whape Gateway Operations</h1>
          <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3 mt-1">
            <p className="text-white/30 text-sm">Overview of WhatsApp developer gateway, live sessions &amp; traffic sources.</p>
            {lastUpdated && (
              <span className="text-[10px] text-white/20 tracking-widest hidden md:inline">
                · Updated {timeAgo(lastUpdated)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchData(false)}
            className="p-2 rounded-xl bg-[#111] border border-white/5 text-white/60 hover:text-white hover:border-white/20 transition-all cursor-pointer"
            title="Refresh database telemetry"
          >
            <FiRefreshCw size={14} className={refreshingRef.current ? 'animate-spin text-[#ff6b1a]' : ''} />
          </button>
        </div>
      </div>

      {/* ── 2. WHATSAPP GATEWAY INSTANCES BANNER & CONTROLS ─── */}
      <div className="bg-[#111] border border-white/5 rounded-2xl p-4 md:p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-white text-base font-semibold">Master WhatsApp Gateway Pool</p>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                gateway.ready ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-white/5 text-white/40 border border-white/10'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${gateway.ready ? 'bg-emerald-400 animate-pulse' : 'bg-white/30'}`} />
                {gateway.ready
                  ? `${gateway.totalConnected || 1} Active Node${(gateway.totalConnected || 1) > 1 ? 's' : ''} (${(gateway.connectedPhones?.length ? gateway.connectedPhones : [gateway.connectedPhone]).join(', ')})`
                  : 'Standby / Ready to Link'}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/15 text-purple-300 border border-purple-500/30">
                Smart Idle Load-Balancer
              </span>
            </div>
            <p className="text-white/30 text-xs mt-1">
              {gateway.ready
                ? 'Free & shared users automatically route through the freest / least-recently-requested WhatsApp number in this pool.'
                : 'Link unlimited WhatsApp accounts to power the load-balanced shared developer gateway directly from this panel.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleOpenConnect(false, 'new')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-[#22C55E] hover:bg-[#20ba59] text-black shadow-md shadow-[#22C55E]/10 transition-all cursor-pointer"
            >
              <FiSmartphone size={14} />
              <span>+ Add WhatsApp (Unlimited)</span>
            </button>
          </div>
        </div>

        {/* Connected Pool Nodes Grid */}
        {(() => {
          const activeNodes = (gateway.nodes || []).filter(n => n.ready);
          if (!activeNodes.length && gateway.ready && gateway.connectedPhone) {
            activeNodes.push({
              id: 'master_1',
              ready: true,
              phone: gateway.connectedPhone,
              pendingQueue: 0,
              totalDispatched: 0
            });
          }
          if (!activeNodes.length) return null;
          return (
            <div className="mt-4 pb-2 border-b border-white/5">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-mono uppercase tracking-wider text-white/40">
                  Connected Gateway Pool ({activeNodes.length} Linked)
                </span>
                <span className="text-[10px] font-mono text-emerald-400/80">
                  Auto-picks idle / least-busy number per message
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeNodes.map((node, idx) => (
                  <div
                    key={node.id || idx}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-emerald-500/20"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <span className="text-white font-mono font-bold text-xs truncate">
                          {node.phone || `Node #${idx + 1}`}
                        </span>
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                          {node.pendingQueue > 0 ? `Queue: ${node.pendingQueue}` : 'Idle / Free'}
                        </span>
                      </div>
                      <p className="text-[10px] text-white/35 font-mono mt-1">
                        Slot: {node.id} · Sent: {node.totalDispatched || 0} msgs
                      </p>
                    </div>
                    <button
                      onClick={() => handleMasterDisconnect(node.id, node.phone)}
                      disabled={disconnectingBot}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold bg-white/5 hover:bg-red-500/20 text-white/50 hover:text-red-400 border border-white/10 hover:border-red-500/30 transition-all cursor-pointer shrink-0 ml-2"
                    >
                      Disconnect
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* WhatsApp Test Message & Gateway Controls */}
        <div className="mt-4 pt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 sm:p-4">
            <h3 className="text-white/70 text-xs font-semibold uppercase tracking-wider mb-2">Gateway Status &amp; Node</h3>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex items-center justify-between text-white/40">
                <span>Node Endpoint:</span>
                <span className="text-white/70">https://wapi.5araang.in</span>
              </div>
              <div className="flex items-center justify-between text-white/40">
                <span>Routing Strategy:</span>
                <span className="text-emerald-400">Random-Idle Pool Load Balancer</span>
              </div>
              <div className="flex items-center justify-between text-white/40">
                <span>Active Pool Numbers:</span>
                <span className={gateway.ready ? 'text-emerald-400 font-bold' : 'text-white/30'}>
                  {gateway.ready
                    ? (gateway.connectedPhones?.length ? gateway.connectedPhones.join(', ') : gateway.connectedPhone)
                    : 'Not Linked'}
                </span>
              </div>
            </div>
            <button
              onClick={() => handleOpenConnect(false, 'new')}
              className="mt-3 w-full py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <FiSmartphone size={12} />
              {gateway.ready ? '+ Link Another WhatsApp Number' : 'Open QR Scanner'}
            </button>
          </div>

          <form onSubmit={handleSendTestMessage} className="bg-white/[0.02] border border-white/5 rounded-xl p-3 sm:p-4 flex flex-col justify-between">
            <div>
              <h3 className="text-white/70 text-xs font-semibold uppercase tracking-wider mb-2">Quick Test Dispatch</h3>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  placeholder="Recipient (e.g. 919876543210)"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  className="bg-black/50 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white placeholder-white/30 font-mono flex-1 focus:border-[#22C55E] outline-none"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Test message..."
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  className="bg-black/50 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white placeholder-white/30 flex-1 focus:border-[#22C55E] outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingTest || !testPhone || !testMessage}
                  className="px-3 py-1 bg-[#22C55E] hover:bg-[#20ba59] disabled:opacity-30 text-black text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap"
                >
                  {sendingTest ? 'Sending…' : 'Send'}
                </button>
              </div>
            </div>
            {testResult && (
              <p className={`text-[11px] mt-2 font-mono ${testResult.success ? 'text-emerald-400' : 'text-red-400'}`}>
                {testResult.success ? `✓ Delivered (ID: ${testResult.messageId || 'OK'})` : `✕ ${testResult.error || 'Failed to dispatch'}`}
              </p>
            )}
          </form>
        </div>
      </div>

      {/* ── 3. 7 STAT CARDS (Exact match to main admin styling) ─ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3 md:gap-4 mb-8">
        <StatCard label="Total Visits" value={totalV} color="#ff6b1a" />
        <StatCard label="Today's Visits" value={todayV} color="#38bdf8" />
        <StatCard label="Pro Customers" value={customers.proCount} color="#a855f7" sublabel="200 msgs/day quota" />
        <StatCard label="Free Tier" value={customers.freeCount} color="#22C55E" sublabel="5 msgs/day quota" />
        <StatCard label="Encrypted Keys" value={apiKeys.total} color="#a78bfa" sublabel={`${apiKeys.activeCount} active`} />
        <StatCard label="Dispatches" value={logs.total} color="#34d399" sublabel="PostgreSQL logs" />
        <StatCard label="Active Now" value={activeNow} color="#f43f5e" pulse />
      </div>

      {/* ── GATEWAY CONTROLS & PRICING SETTINGS ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <form onSubmit={handleSaveGatewaySettings} className="bg-[#111] border border-white/5 rounded-2xl p-5 sm:p-6 lg:col-span-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-white text-sm font-semibold">Gateway Pricing &amp; Quotas</h2>
              <span className="text-[10px] bg-[#22C55E]/15 text-[#22C55E] px-2 py-0.5 rounded font-mono font-bold uppercase">Dynamic Admin</span>
            </div>
            <p className="text-white/30 text-xs mb-4">Edit live tier pricing &amp; default message quotas.</p>

            <div className="space-y-3.5">
              <div>
                <label className="text-white/50 text-[11px] uppercase tracking-wider block mb-1">Pro Plan Monthly Price (₹)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 text-xs">₹</span>
                  <input
                    type="number"
                    min="1"
                    value={proPrice}
                    onChange={(e) => setProPrice(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl pl-7 pr-3 py-2 text-white text-xs font-mono focus:border-[#22C55E] outline-none"
                    placeholder="100"
                  />
                </div>
              </div>

              <div>
                <label className="text-white/50 text-[11px] uppercase tracking-wider block mb-1">Free Tier Daily Quota (msgs/day)</label>
                <input
                  type="number"
                  min="1"
                  value={freeQuota}
                  onChange={(e) => setFreeQuota(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono focus:border-[#22C55E] outline-none"
                  placeholder="5"
                />
              </div>

              <div>
                <label className="text-white/50 text-[11px] uppercase tracking-wider block mb-1">Pro Tier Daily Quota (msgs/day)</label>
                <input
                  type="number"
                  min="10"
                  value={proQuota}
                  onChange={(e) => setProQuota(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono focus:border-[#22C55E] outline-none"
                  placeholder="200"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-white/5">
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full py-2 bg-[#22C55E] hover:bg-[#20ba59] disabled:opacity-30 text-black font-bold text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-[#22C55E]/10"
            >
              {savingSettings ? 'Saving Settings…' : 'Save Pricing & Quota Settings'}
            </button>
            {settingsStatus && (
              <p className={`text-[11px] mt-2 font-mono text-center ${settingsStatus.success ? 'text-emerald-400' : 'text-red-400'}`}>
                {settingsStatus.text}
              </p>
            )}
          </div>
        </form>

        {/* ── CUSTOMER MANAGEMENT TABLE (Edit user quotas + email, Ban, Plan toggle) ─ */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-5 sm:p-6 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <div>
                <h2 className="text-white text-sm font-semibold">User Accounts &amp; Quota Controls</h2>
                <p className="text-white/30 text-xs mt-0.5">Edit individual limits (triggers Resend email notification) &amp; ban users.</p>
              </div>
              <span className="text-xs font-mono text-white/40">{customers.total} users</span>
            </div>

            {userAdminMsg && (
              <div className={`p-2.5 my-3 rounded-xl text-xs font-mono border ${userAdminMsg.success ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
                {userAdminMsg.text}
              </div>
            )}

            <div className="overflow-x-auto mt-3">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-white/30 text-[10px] uppercase font-mono border-b border-white/5">
                    <th className="text-left pb-2 font-normal">Customer</th>
                    <th className="text-left pb-2 font-normal">Plan</th>
                    <th className="text-left pb-2 font-normal">Daily Quota</th>
                    <th className="text-left pb-2 font-normal">Status</th>
                    <th className="text-right pb-2 font-normal">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {!customers.list.length ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-white/30 text-xs font-mono">No customers registered yet.</td>
                    </tr>
                  ) : (
                    customers.list.map((c) => {
                      const isUpdating = updatingUserEmail === c.email;
                      const currentVal = userQuotaInputs[c.email] !== undefined ? userQuotaInputs[c.email] : c.dailyLimit;
                      return (
                        <tr key={c.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-2.5 font-mono text-white/80 pr-2 max-w-[170px] truncate" title={c.email}>
                            {c.email}
                          </td>
                          <td className="py-2.5 pr-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold ${
                              c.plan === 'pro' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : 'bg-white/5 text-white/60'
                            }`}>
                              {c.plan}
                            </span>
                          </td>
                          <td className="py-2.5 pr-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="0"
                                value={currentVal}
                                onChange={(e) => setUserQuotaInputs(prev => ({ ...prev, [c.email]: e.target.value }))}
                                className="w-16 bg-black/50 border border-white/10 rounded-lg px-2 py-1 text-white text-xs font-mono focus:border-[#22C55E] outline-none"
                              />
                              <button
                                onClick={() => handleUpdateUserQuota(c.email)}
                                disabled={isUpdating}
                                className="px-2 py-1 bg-white/5 hover:bg-[#22C55E] hover:text-black text-white/60 text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                                title="Update quota and dispatch Resend notification email"
                              >
                                {isUpdating ? '…' : 'Set & Email'}
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 pr-2">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                              c.banned ? 'bg-red-500/15 text-red-400 border border-red-500/30' : 'bg-emerald-500/15 text-emerald-400'
                            }`}>
                              <span className={`w-1 h-1 rounded-full ${c.banned ? 'bg-red-400' : 'bg-emerald-400'}`} />
                              {c.banned ? 'Banned' : 'Active'}
                            </span>
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                            {['free', 'basic', 'pro'].map((tier) => (
                              <button
                                key={tier}
                                onClick={() => handleTogglePlan(c.email, tier)}
                                disabled={isUpdating || c.plan === tier}
                                className={`px-2 py-1 rounded text-[10px] font-mono uppercase transition-colors cursor-pointer ${
                                  c.plan === tier
                                    ? 'bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40 cursor-default'
                                    : 'bg-white/5 hover:bg-white/10 text-white/70'
                                }`}
                                title={`Set ${tier.toUpperCase()} (${tier === 'pro' ? '5000/d' : tier === 'basic' ? '1000/d' : '300/d'})`}
                              >
                                {tier}
                              </button>
                            ))}
                            <button
                              onClick={() => handleToggleBan(c.email, c.banned)}
                              disabled={isUpdating}
                              className={`px-2 py-1 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                                c.banned ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30' : 'bg-red-500/15 text-red-400 hover:bg-red-500/25'
                              }`}
                            >
                              {c.banned ? 'Unban' : 'Ban'}
                            </button>
                            <button
                              onClick={async () => {
                                if (!confirm(`Remove account ${c.email} permanently?`)) return;
                                setUpdatingUserEmail(c.email);
                                try {
                                  await fetch('/api/admin/whape', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ action: 'delete_user', id: c.id, email: c.email })
                                  });
                                  fetchData(false);
                                } finally {
                                  setUpdatingUserEmail(null);
                                }
                              }}
                              disabled={isUpdating}
                              className="px-2 py-1 rounded text-[10px] font-mono bg-white/5 text-white/40 hover:bg-red-500/20 hover:text-red-400 transition-colors cursor-pointer"
                              title="Remove account"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* ── PAYMENT TRANSACTIONS & CONFIRMATIONS ──────────────── */}
      {w.payments?.list && w.payments.list.length > 0 && (
        <div className="bg-[#111] border border-white/5 rounded-2xl p-4 md:p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-white/70 text-sm font-medium">Payment Transactions &amp; Confirmations</h2>
              <p className="text-white/25 text-xs mt-0.5">
                Showing {w.payments.list.length} payment records. ₹100 Pro subscriptions &amp; manual confirmations.
              </p>
            </div>
            <span className="text-xs font-mono text-[#22C55E]">AutoPay Gateway Active</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-white/40 uppercase tracking-wider font-mono text-[10px]">
                  <th className="pb-3 font-normal">Order / Payment ID</th>
                  <th className="pb-3 font-normal">Customer</th>
                  <th className="pb-3 font-normal">Amount</th>
                  <th className="pb-3 font-normal">Status</th>
                  <th className="pb-3 font-normal">Timestamp</th>
                  <th className="pb-3 font-normal text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {w.payments.list.map((p) => {
                  const isCaptured = (p.status || '').toLowerCase() === 'captured' || (p.status || '').toLowerCase() === 'paid';
                  const isConfirming = confirmingPaymentId === (p.id || p.order_id);
                  const custEmail = p.email || p.user_email || (customers.list.find(c => c.id === p.user_id)?.email) || 'Customer';
                  return (
                    <tr key={p.id || p.order_id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 font-mono text-white/70 max-w-[160px] truncate">
                        {p.order_id || p.utr || p.id}
                      </td>
                      <td className="py-3 font-mono text-white/60">
                        {custEmail}
                      </td>
                      <td className="py-3 font-mono font-bold text-white">
                        ₹{p.amount || 100}
                      </td>
                      <td className="py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                          isCaptured ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                        }`}>
                          <span className={`w-1 h-1 rounded-full ${isCaptured ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                          {p.status || 'pending'}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-white/40 whitespace-nowrap">
                        {p.paid_at || p.created_at ? new Date(p.paid_at || p.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="py-3 text-right">
                        {!isCaptured ? (
                          <button
                            onClick={() => handleConfirmPayment(p.id || p.order_id, custEmail, p.amount)}
                            disabled={isConfirming}
                            className="px-2.5 py-1 bg-[#22C55E] hover:bg-[#20ba59] disabled:opacity-30 text-black text-[10px] font-bold rounded-lg transition-all cursor-pointer shadow-sm"
                          >
                            {isConfirming ? 'Confirming…' : 'Confirm & Upgrade'}
                          </button>
                        ) : (
                          <span className="text-[10px] font-mono text-emerald-400/60">✓ Verified</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 4. MULTI-PERIOD VISITS & DISPATCHES CHART ───────────── */}
      <div className="bg-[#111] border border-white/5 rounded-2xl p-4 md:p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-white/70 text-sm font-medium">Visits &amp; Dispatches — {chartLabel}</h2>
            <p className="text-white/25 text-xs mt-0.5">{chartTotal.toLocaleString()} total visits</p>
          </div>
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
            {[
              { key: 'today', label: 'Today' },
              { key: '7d', label: '7D' },
              { key: '1m', label: '1M' },
              { key: '6m', label: '6M' },
              { key: '1y', label: '1Y' },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setChartPeriod(key)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${chartPeriod === key
                    ? 'bg-[#ff6b1a] text-black shadow-md'
                    : 'text-white/50 hover:text-white'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-end gap-1 md:gap-1.5 h-44 overflow-x-auto overflow-y-hidden pt-3 pb-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
          {chartData.length ? chartData.map((v, i) => {
            const hasVisits = v.count > 0;
            const pct = hasVisits
              ? Math.max(Math.round((v.count / maxChart) * 100), 6)
              : 2;
            return (
              <div
                key={i}
                className="flex-1 min-w-[20px] md:min-w-[24px] h-full flex flex-col justify-end items-center group relative cursor-pointer"
                title={`${v._id}: ${v.count.toLocaleString()} visit${v.count === 1 ? '' : 's'}`}
              >
                <span className="text-[10px] font-mono leading-none mb-1 text-white/40 group-hover:text-white transition-colors">
                  {hasVisits ? v.count : ''}
                </span>

                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[22px] rounded-t-sm transition-all duration-200 ${hasVisits
                        ? 'bg-gradient-to-t from-[#ff6b1a] to-[#ff8c4a] group-hover:brightness-125 shadow-sm shadow-[#ff6b1a]/20'
                        : 'bg-white/5 group-hover:bg-white/10'
                      }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>

                <span className="text-[8px] md:text-[9px] font-medium leading-none whitespace-nowrap mt-1.5 text-white/30 group-hover:text-white/80 transition-colors">
                  {formatChartLabel(v._id)}
                </span>
              </div>
            );
          }) : <p className="text-white/20 text-sm m-auto">No traffic data recorded</p>}
        </div>
      </div>

      {/* ── 5. 4 ANALYSIS CARDS (TRAFFIC SOURCES, PLANS, PAGES, LOCATIONS) ─ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {/* Card 1: Traffic Sources */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">Traffic Sources</h2>
            {s.visitsBySource?.length > 0 && (
              <button
                onClick={() => setShowSourcesModal(true)}
                className="text-xs text-[#ff6b1a] hover:text-[#ff6b1a]/80 transition-colors uppercase tracking-widest font-semibold cursor-pointer"
              >
                View Full
              </button>
            )}
          </div>
          <p className="text-white/25 text-xs mb-5">Where visitors come from</p>
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {s.visitsBySource?.length ? s.visitsBySource.map((src, i) => {
              const meta = sourceMeta(src.source);
              const pct = Math.round((src.count / (totalV || 1)) * 100);
              return (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                      <span className={`text-sm ${meta.text}`}>{src.source}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-white/25 text-xs">{pct}%</span>
                      <span className={`text-xs font-semibold ${meta.text}`}>{src.count}</span>
                    </div>
                  </div>
                  <div className="h-1 bg-white/5 rounded-full">
                    <div className={`h-full rounded-full ${meta.dot} opacity-60`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            }) : <p className="text-white/20 text-sm">No traffic sources logged yet</p>}
          </div>
        </div>

        {/* Card 2: Customer Plans & Quotas (Pro vs Free) */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">Quota &amp; Plans</h2>
            <span className="text-xs text-[#a855f7] uppercase tracking-widest font-semibold">Distribution</span>
          </div>
          <p className="text-white/25 text-xs mb-5">Accounts by daily message tier</p>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-purple-400 font-medium">★ Pro Tier (200/day)</span>
                <span className="text-xs font-mono font-semibold text-purple-300">{customers.proCount} users</span>
              </div>
              <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full"
                  style={{ width: `${Math.round((customers.proCount / (customers.total || 1)) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-white/80">Free Starter (5/day)</span>
                <span className="text-xs font-mono font-semibold text-white/60">{customers.freeCount} users</span>
              </div>
              <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-400 rounded-full"
                  style={{ width: `${Math.round((customers.freeCount / (customers.total || 1)) * 100)}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-white/5 space-y-2">
              <span className="text-[11px] text-white/40 font-medium">Registered Accounts:</span>
              {customers.list.map((c) => (
                <div key={c.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <div className="truncate max-w-[140px] text-white/80 font-mono text-[11px]">{c.email}</div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${c.plan === 'pro' ? 'bg-purple-500/15 text-purple-400 font-bold' : 'bg-white/5 text-white/50'
                    }`}>
                    {c.plan} ({c.dailyLimit}/d)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 3: Visits by Endpoint / Page */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">Visits by Page</h2>
            {s.visitsByPage?.length > 0 && (
              <button
                onClick={() => setShowPagesModal(true)}
                className="text-xs text-[#ff6b1a] hover:text-[#ff6b1a]/80 transition-colors uppercase tracking-widest font-semibold cursor-pointer"
              >
                View Full
              </button>
            )}
          </div>
          <p className="text-white/25 text-xs mb-5">Whape developer routes</p>
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {s.visitsByPage?.length ? s.visitsByPage.slice(0, 8).map((v, i) => {
              const pct = Math.round((v.count / (totalV || 1)) * 100);
              return (
                <div key={i} className="flex items-center gap-3">
                  <span className="font-mono text-white/70 text-xs w-28 shrink-0 truncate">
                    {(v._id || '/').replace('whape.dev', 'whape.5araang.in')}
                  </span>
                  <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-[#ff6b1a]/60 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-white/30 text-xs w-8 text-right shrink-0 font-mono">{v.count}</span>
                </div>
              );
            }) : <p className="text-white/20 text-sm">No page logs recorded yet</p>}
          </div>
        </div>

        {/* Card 4: Visitor Locations */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-white/70 text-sm font-medium">Visitor Locations</h2>
            {s.visitsByCountry?.length > 0 && (
              <button
                onClick={() => setShowLocationsModal(true)}
                className="text-xs text-[#38bdf8] hover:text-[#38bdf8]/80 transition-colors uppercase tracking-widest font-semibold cursor-pointer"
              >
                View Full
              </button>
            )}
          </div>
          <p className="text-white/25 text-xs mb-5">Geographic origins</p>
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {(() => {
              const countryMap = {};
              (s.visitsByCountry || []).forEach(c => {
                const name = getCountryName(c.country);
                if (name && name !== 'Localhost' && name !== 'Dev' && name !== 'Unknown') {
                  countryMap[name] = (countryMap[name] || 0) + c.count;
                }
              });
              const countryList = Object.entries(countryMap)
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 8);
              const maxC = countryList[0]?.count || 1;

              if (!countryList.length) {
                return <p className="text-white/20 text-sm">Location data will appear as visitors arrive</p>;
              }
              return countryList.map((c, i) => {
                const pct = Math.round((c.count / maxC) * 100);
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-white/70 text-xs truncate font-medium">{c.name}</span>
                      <span className="text-[#38bdf8] text-xs font-semibold ml-2 shrink-0 font-mono">{c.count}</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full">
                      <div className="h-full bg-[#38bdf8]/50 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </div>


      {/* ── 8. RECENT VISITS (Exact match to QRWALLA) ─────────── */}
      <div className="bg-[#111] border border-white/5 rounded-2xl p-4 md:p-6 mb-6">
        {(() => {
          const rawRows = (s.recentVisits?.length ? s.recentVisits : (w.visitors?.list || []));
          const visitRows = rawRows.filter(filterValidVisit).slice(0, 50);
          const totalLogsCount = s.totalVisits || totalV || visitRows.length;

          return (
            <>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-white/70 text-sm font-medium">Recent Whape Visits</h2>
                  <p className="text-white/25 text-xs mt-0.5">
                    Showing {visitRows.length ? 1 : 0}–{visitRows.length} of {totalLogsCount.toLocaleString()} logs
                  </p>
                </div>
                {totalLogsCount > 0 && (
                  <button
                    onClick={openLogsModal}
                    className="text-xs text-[#22C55E] hover:text-[#22C55E]/80 transition-colors uppercase tracking-widest font-semibold cursor-pointer"
                  >
                    VIEW FULL LOGS
                  </button>
                )}
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-2">
                {!visitRows.length ? (
                  <p className="text-white/20 text-xs py-4 text-center">No visits recorded yet.</p>
                ) : (
                  visitRows.map((v, i) => {
                    const src = parseSourceClient(v.referrer, v.source, v.useragent || v.userAgent || v.user_agent);
                    const meta = sourceMeta(src);
                    const device = getDeviceType(v.useragent || v.userAgent || v.user_agent);
                    const cleanCity = decodeGeo(v.city);
                    const cleanCountry = decodeGeo(v.country);
                    const loc = (cleanCity || cleanCountry) ? `${cleanCity ? cleanCity + ', ' : ''}${getCountryName(cleanCountry)}` : null;
                    const vt = formatVisitTime(v.created_at || v.createdAt);
                    const cleanPath = getCleanVisitPath(v.page);

                    return (
                      <div key={v.id || i} className="border border-white/5 rounded-xl p-3 hover:bg-white/[0.02] transition-colors">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}>
                            <span className={`w-1 h-1 rounded-full ${meta.dot}`} />
                            {src}
                          </span>
                          {vt.isToday ? (
                            <div className="flex items-center gap-1.5" suppressHydrationWarning>
                              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                              <span className="text-[#22C55E] text-[11px] font-semibold">{vt.time}</span>
                              <span className="text-[9px] bg-[#22C55E]/20 text-[#22C55E] font-bold px-1 rounded">Today</span>
                              <span className="text-white/25 text-[10px]">· {vt.relative}</span>
                            </div>
                          ) : (
                            <span className="text-white/25 text-[10px]" suppressHydrationWarning>{vt.primary} · {vt.relative}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <a href={`https://whape.5araang.in${cleanPath}`} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-[#22C55E] text-white/60 text-xs font-medium transition-colors font-mono">
                            {cleanPath}
                          </a>
                          {loc && <span className="text-white/30 text-xs">· {loc}</span>}
                          <span className="text-white/25 text-xs">· {device}</span>
                        </div>
                        {v.ip && <p className="text-white/15 text-[10px] mt-1 font-mono">{v.ip}</p>}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-white/25 text-xs border-b border-white/5">
                      <th className="text-left pb-3 font-normal">Time</th>
                      <th className="text-left pb-3 font-normal">Page</th>
                      <th className="text-left pb-3 font-normal">Location</th>
                      <th className="text-left pb-3 font-normal">Device &amp; Platform</th>
                      <th className="text-left pb-3 font-normal">Source</th>
                      <th className="text-left pb-3 font-normal">IP</th>
                      <th className="text-left pb-3 font-normal">Referrer URL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!visitRows.length ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-white/30 text-xs">
                          No Whape website visits recorded yet.
                        </td>
                      </tr>
                    ) : (
                      visitRows.map((v, i) => {
                        const src = parseSourceClient(v.referrer, v.source, v.useragent || v.userAgent || v.user_agent);
                        const meta = sourceMeta(src);
                        const cleanCity = decodeGeo(v.city);
                        const cleanCountry = decodeGeo(v.country);
                        const loc = (cleanCity || cleanCountry) ? `${cleanCity ? cleanCity + ', ' : ''}${getCountryName(cleanCountry)}` : '—';
                        const device = getDeviceType(v.useragent || v.userAgent || v.user_agent);
                        const vt = formatVisitTime(v.created_at || v.createdAt);
                        const cleanPath = getCleanVisitPath(v.page);

                        return (
                          <tr key={v.id || i} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02] transition-colors">
                            {/* 1. Time */}
                            <td className="py-2.5 text-xs whitespace-nowrap pr-4" suppressHydrationWarning>
                              {vt.isToday ? (
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                                    <span className="text-[#22C55E] font-semibold">{vt.time}</span>
                                    <span className="text-[9px] bg-[#22C55E]/20 text-[#22C55E] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">Today</span>
                                  </div>
                                  <span className="text-white/30 text-[10px] block mt-0.5">{vt.relative}</span>
                                </div>
                              ) : (
                                <div>
                                  <span className="text-white/70 font-medium">{vt.primary}</span>
                                  <span className="text-white/25 text-[10px] block mt-0.5">{vt.relative}</span>
                                </div>
                              )}
                            </td>

                            {/* 2. Page */}
                            <td className="py-2.5 text-white/60 pr-4 text-xs font-mono">
                              <a
                                href={`https://whape.5araang.in${cleanPath}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline hover:text-[#22C55E] transition-colors"
                              >
                                {cleanPath}
                              </a>
                            </td>

                            {/* 3. Location */}
                            <td className="py-2.5 text-white/70 pr-4 text-xs font-medium whitespace-nowrap">
                              {loc}
                            </td>

                            {/* 4. Device & Platform */}
                            <td className="py-2.5 text-white/70 pr-4 text-xs whitespace-nowrap">
                              <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded-lg text-white/80 text-[11px] font-medium">
                                {device}
                              </span>
                            </td>

                            {/* 5. Source */}
                            <td className="py-2.5 pr-4 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                                {src}
                              </span>
                            </td>

                            {/* 6. IP (Plain monospace text, no green background, no dot) */}
                            <td className="py-2.5 text-white/20 text-xs font-mono pr-4 whitespace-nowrap">
                              {v.ip || '—'}
                            </td>

                            {/* 7. Referrer URL */}
                            <td className="py-2.5 text-white/25 text-xs truncate max-w-[200px]">
                              {v.referrer || 'Direct / App Visit'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          );
        })()}
      </div>

      {/* ── 9. MESSAGE DISPATCHES (Clean dedicated table) ──────── */}
      {logs.list?.length > 0 && (
        <div className="bg-[#111] border border-white/5 rounded-2xl p-4 md:p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-white/70 text-sm font-medium">Recent Dispatches</h2>
              <p className="text-white/25 text-xs mt-0.5">
                Showing {logs.list.length} of {logs.total.toLocaleString()} API message dispatches
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-white/40 uppercase tracking-wider font-mono text-[10px]">
                  <th className="pb-3 font-normal">Timestamp</th>
                  <th className="pb-3 font-normal">Recipient Phone</th>
                  <th className="pb-3 font-normal">Dispatched Message Preview</th>
                  <th className="pb-3 font-normal">Sender</th>
                  <th className="pb-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {logs.list.map(l => (
                  <tr key={l.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 font-mono text-white/50 whitespace-nowrap">
                      {l.createdAt ? new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}
                    </td>
                    <td className="py-3 font-mono text-[#22C55E] font-medium">
                      {l.recipient}
                    </td>
                    <td className="py-3 text-white/80 max-w-sm truncate">
                      {l.messagePreview || '—'}
                    </td>
                    <td className="py-3 text-white/50 font-mono">
                      {l.senderEmail}
                    </td>
                    <td className="py-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-500/15 text-emerald-400">
                        <FiCheckCircle size={10} />
                        {l.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 9. MODALS ─────────────────────────────────────────── */}
      {/* WhatsApp QR Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button
            className="absolute inset-0 w-full h-full cursor-default bg-black/85 backdrop-blur-md border-none outline-none"
            onClick={() => setShowConnectModal(false)}
          />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
              <div>
                <h3 className="text-white text-base font-bold">Link Master WhatsApp</h3>
                <p className="text-white/40 text-xs mt-0.5">Scan QR with your phone or request a pairing code</p>
              </div>
              <button
                onClick={() => setShowConnectModal(false)}
                className="p-1.5 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl mb-4">
              <button
                onClick={() => setConnectTab('qr')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${connectTab === 'qr' ? 'bg-white/15 text-white' : 'text-white/40 hover:text-white'}`}
              >
                QR Scanner
              </button>
              <button
                onClick={() => setConnectTab('code')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${connectTab === 'code' ? 'bg-white/15 text-white' : 'text-white/40 hover:text-white'}`}
              >
                Pairing Code
              </button>
            </div>

            {connectTab === 'qr' ? (
              <div className="flex flex-col items-center justify-center py-2 space-y-4">
                {loadingMasterQr && !masterQr ? (
                  <div className="w-56 h-56 flex flex-col items-center justify-center text-center gap-2">
                    <FiRefreshCw className="w-7 h-7 text-[#22C55E] animate-spin" />
                    <p className="text-xs text-white/40 font-mono">Generating live QR code…</p>
                  </div>
                ) : masterQr ? (
                  <div className="flex flex-col items-center space-y-2">
                    <img
                      src={masterQr}
                      alt="WhatsApp QR Code"
                      className="w-56 h-56 rounded-2xl bg-white p-3 shadow-xl"
                    />
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Live session · Auto-refreshing
                      </span>
                      <button
                        onClick={() => handleOpenConnect(true)}
                        disabled={loadingMasterQr}
                        className="text-[11px] text-[#22C55E] hover:underline cursor-pointer disabled:opacity-40"
                      >
                        {loadingMasterQr ? 'Refreshing…' : 'Reload Fresh QR'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-white/40 text-xs mb-3">No active QR found.</p>
                    <button
                      onClick={() => handleOpenConnect(true)}
                      className="px-4 py-2 bg-[#22C55E] text-black text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Generate Fresh QR Code
                    </button>
                  </div>
                )}

                <div className="text-xs text-white/40 space-y-1 text-center max-w-xs pt-1">
                  <p>1. Open WhatsApp &gt; <strong>Linked Devices</strong></p>
                  <p>2. Tap <strong>Link a Device</strong></p>
                  <p>3. Point your camera at this QR code</p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRequestPairingCode} className="py-2 space-y-4">
                <div>
                  <label className="text-white/50 text-xs block mb-1">Mobile Phone (with country code):</label>
                  <input
                    type="text"
                    placeholder="e.g. 919876543210"
                    value={pairingPhone}
                    onChange={(e) => setPairingPhone(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono focus:border-[#22C55E] outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loadingPairingCode || !pairingPhone}
                  className="w-full py-2 bg-[#22C55E] hover:bg-[#20ba59] disabled:opacity-30 text-black text-xs font-bold rounded-xl cursor-pointer transition-all"
                >
                  {loadingPairingCode ? 'Requesting 8-Digit Code…' : 'Get Pairing Code'}
                </button>
                {pairingError && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-center">
                    <p className="text-xs font-mono text-red-400">{pairingError}</p>
                  </div>
                )}
                {pairingCode && (
                  <div className="bg-white/5 border border-emerald-500/30 rounded-2xl p-4 text-center">
                    <p className="text-white/40 text-[10px] uppercase tracking-widest mb-1">Enter code in WhatsApp notification</p>
                    <p className="text-2xl font-mono font-bold text-emerald-400 tracking-widest">{pairingCode}</p>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* Locations Modal */}
      {showLocationsModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowLocationsModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Visitor Locations</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Full country breakdown</p>
              </div>
              <button
                onClick={() => setShowLocationsModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.visitsByCountry?.map((c, i) => {
                const pct = Math.round((c.count / maxCountry) * 100);
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-bold text-sm">
                          {getCountryName(c.country)}
                        </span>
                        <span className="text-[10px] text-white/30 bg-white/5 px-2 py-0.5 rounded uppercase tracking-wider font-semibold">
                          {c.country}
                        </span>
                      </div>
                      <span className="text-[#38bdf8] text-sm font-black tracking-wide">{c.count}</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-[#38bdf8]/40 to-[#38bdf8]/80 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sources Modal */}
      {showSourcesModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowSourcesModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Traffic Sources</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Full referrer breakdown</p>
              </div>
              <button
                onClick={() => setShowSourcesModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.visitsBySource?.map((src, i) => {
                const meta = sourceMeta(src.source);
                const pct = Math.round((src.count / totalV) * 100);
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                        <span className="text-white font-bold text-sm">{src.source}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-white/40 text-xs">{pct}%</span>
                        <span className="text-[#ff6b1a] text-sm font-black tracking-wide">{src.count}</span>
                      </div>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${meta.dot} opacity-80`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}



      {/* Full Logs Modal */}
      {showLogsModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none focus:outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowLogsModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-4xl p-6 md:p-8 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Full Whape Visit Logs</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">
                  Page {logsPage} · {fullLogsTotal.toLocaleString()} total logs
                </p>
              </div>
              <button onClick={() => setShowLogsModal(false)} className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white cursor-pointer transition-colors">✕</button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              {fullLogsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-white/20 text-sm">Loading logs…</div>
                </div>
              ) : fullLogs.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-white/25 text-xs border-b border-white/5">
                        <th className="text-left pb-3 font-normal">#</th>
                        <th className="text-left pb-3 font-normal">Time</th>
                        <th className="text-left pb-3 font-normal">Page</th>
                        <th className="text-left pb-3 font-normal">Location</th>
                        <th className="text-left pb-3 font-normal">Device & Platform</th>
                        <th className="text-left pb-3 font-normal">Source</th>
                        <th className="text-left pb-3 font-normal">IP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fullLogs.map((v, i) => {
                        const src = parseSourceClient(v.referrer, v.source, v.useragent || v.userAgent || v.user_agent);
                        const meta = sourceMeta(src);
                        const isLocal = !v.ip || v.ip === '::1' || v.ip === '127.0.0.1' || v.ip.startsWith('192.168.') || v.ip.startsWith('10.');
                        const cleanCity = decodeGeo(v.city);
                        const cleanCountry = decodeGeo(v.country);
                        const loc = isLocal
                          ? 'Localhost / Dev'
                          : ((cleanCity || cleanCountry) ? `${cleanCity ? cleanCity + ', ' : ''}${getCountryName(cleanCountry)}` : '—');
                        const device = getDeviceType(v.useragent || v.userAgent || v.user_agent);
                        const vt = formatVisitTime(v.created_at || v.createdAt);
                        const cleanPath = getCleanVisitPath(v.page);

                        return (
                          <tr key={i} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                            <td className="py-2 text-white/15 text-[10px] pr-2">{(logsPage - 1) * 50 + i + 1}</td>
                            <td className="py-2 text-xs whitespace-nowrap pr-3" suppressHydrationWarning>
                              {vt.isToday ? (
                                <span className="text-[#22C55E] font-semibold">{vt.time} (Today)</span>
                              ) : (
                                <span className="text-white/60">{vt.primary}</span>
                              )}
                            </td>
                            <td className="py-2 text-white/60 text-xs font-mono pr-3">
                              <a href={`https://whape.5araang.in${cleanPath}`} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-[#22C55E] transition-colors">
                                {cleanPath}
                              </a>
                            </td>
                            <td className="py-2 text-white/70 text-xs whitespace-nowrap pr-3 font-medium">{loc}</td>
                            <td className="py-2 text-white/70 text-xs whitespace-nowrap pr-3">
                              <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded-lg text-white/80 text-[11px] font-medium">
                                {device}
                              </span>
                            </td>
                            <td className="py-2 pr-3">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                                {src}
                              </span>
                            </td>
                            <td className="py-2 text-white/20 text-xs font-mono pr-3 whitespace-nowrap">{v.ip || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-white/20 text-sm py-8 text-center">No logs found.</p>
              )}
            </div>

            <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/5">
              <p className="text-white/25 text-xs">
                Showing {((logsPage - 1) * 50) + 1}–{Math.min(logsPage * 50, fullLogsTotal)} of {fullLogsTotal.toLocaleString()}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchFullLogs(logsPage - 1)}
                  disabled={logsPage <= 1 || fullLogsLoading}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/5 text-white/60 hover:text-white disabled:opacity-30 cursor-pointer transition-colors"
                >
                  ← Prev
                </button>
                <span className="text-white/30 text-xs">Page {logsPage} of {Math.max(Math.ceil(fullLogsTotal / 50), 1)}</span>
                <button
                  onClick={() => fetchFullLogs(logsPage + 1)}
                  disabled={logsPage * 50 >= fullLogsTotal || fullLogsLoading}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/5 text-white/60 hover:text-white disabled:opacity-30 cursor-pointer transition-colors"
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pages Modal */}
      {showPagesModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button className="absolute inset-0 w-full h-full cursor-default border-none outline-none bg-black/85 backdrop-blur-md" onClick={() => setShowPagesModal(false)} />
          <div className="relative bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
              <div>
                <h3 className="text-white text-lg font-black tracking-tight">Visits by Page</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] mt-1">Most visited pages</p>
              </div>
              <button
                onClick={() => setShowPagesModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {s.visitsByPage?.map((v, i) => {
                const pct = Math.round((v.count / totalV) * 100);
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-white font-mono text-xs truncate">{(v._id || '/').replace('whape.dev', 'whape.5araang.in')}</span>
                      <span className="text-[#ff6b1a] text-sm font-black tracking-wide">{v.count}</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-[#ff6b1a]/40 to-[#ff6b1a]/80 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color, onClick, sublabel, pulse }) {
  return (
    <div
      onClick={onClick}
      className={`bg-[#111] border border-white/5 rounded-2xl p-3 md:p-5 ${onClick ? 'cursor-pointer hover:border-white/20 hover:bg-white/[0.03] transition-all' : ''
        }`}
    >
      <p className="text-white/35 text-[10px] md:text-xs mb-2 md:mb-3 leading-tight flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          {pulse && <span className="w-1.5 h-1.5 rounded-full bg-[#f43f5e] animate-pulse" />}
          <span>{label}</span>
        </span>
        {onClick && <span className="text-[9px] font-semibold text-pink-400/70">View ↗</span>}
      </p>
      <p className="text-xl md:text-3xl font-bold font-mono" style={{ color }}>
        {(value ?? 0).toLocaleString()}
      </p>
      {sublabel && (
        <p className="text-[10px] text-white/25 mt-1 font-mono">{sublabel}</p>
      )}
    </div>
  );
}
