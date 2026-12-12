'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

const DEFAULT_THAROO_API = (process.env.NEXT_PUBLIC_THAROO_API_URL || 'http://localhost:4000').replace(/\/$/, '');

const TABS = [
  { id: 'visitors', label: 'Visitors' },
  { id: 'orders', label: 'Purchases' },
  { id: 'payments', label: 'Payments' },
  { id: 'listings', label: 'Listings' },
  { id: 'payouts', label: 'Payouts' },
  { id: 'users', label: 'Users' },
  { id: 'settings', label: 'UPI & Settings' },
];

const DATE_RANGES = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7D' },
  { id: '1m', label: '1M' },
  { id: '6m', label: '6M' },
  { id: '1y', label: '1Y' },
  { id: 'all', label: 'All' },
];

function formatInr(paise) {
  if (typeof paise !== 'number' || Number.isNaN(paise)) return '—';
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getIstTodayStartMs() {
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  return Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), 0, 0, 0, 0) - IST_OFFSET_MS;
}

function formatDate(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })} IST`;
}

function statusBadgeClass(status) {
  const s = String(status || '').toLowerCase();
  if (['confirmed', 'payment_confirmed', 'active', 'paid', 'completed'].includes(s)) {
    return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  }
  if (['rejected', 'payment_rejected', 'failed', 'cancelled', 'removed', 'suspended'].includes(s)) {
    return 'bg-red-500/15 text-red-400 border-red-500/30';
  }
  return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
}

export default function TharooAdminPage() {
  const [tab, setTab] = useState('visitors');
  const [sortOrder, setSortOrder] = useState('desc');
  const [dateRange, setDateRange] = useState('7d');
  const [search, setSearch] = useState('');

  const [overview, setOverview] = useState(null);
  const [visitors, setVisitors] = useState({
    total: 0,
    today: 0,
    rangeTotal: 0,
    dailyChart: [],
    sources: [],
    pages: [],
    locations: [],
    items: [],
  });
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expandedJson, setExpandedJson] = useState({});
  const [expandedQr, setExpandedQr] = useState({});
  const [otpState, setOtpState] = useState({}); // { [orderId]: { sent: boolean, code: string } }

  const [settingsForm, setSettingsForm] = useState({
    marketplace_name: 'Tharoo',
    upi_id: '',
    upi_display_name: '',
    payment_instructions: '',
    commission_percent: 2.5,
    contact_phone: '',
    contact_email: '',
    require_listing_approval: false,
    whatsapp_enabled: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [testOrderNumber, setTestOrderNumber] = useState('');
  const [testAmount, setTestAmount] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [testingWebhook, setTestingWebhook] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/tharoo/overview', { credentials: 'include' });
      const payload = await res.json().catch(() => null);
      if (res.ok && payload?.success) setOverview(payload.data);
    } catch {
      // ignore
    }
  }, []);

  const loadVisitors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/tharoo-visitors?sort=${sortOrder}&range=${dateRange}`, {
        credentials: 'include',
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error || `Failed to load visitors (${res.status})`);
      }
      setVisitors(payload.data);
    } catch (err) {
      setError(err.message || 'Unable to load visitor logs');
    } finally {
      setLoading(false);
    }
  }, [sortOrder, dateRange]);

  const loadTab = useCallback(async (activeTab) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/tharoo/${activeTab}`, { credentials: 'include' });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error?.message || `Failed to load ${activeTab} (${res.status})`);
      }
      if (activeTab === 'settings') {
        const s = payload.data || {};
        setSettingsForm({
          marketplace_name: s.marketplace_name || 'Tharoo',
          upi_id: s.upi_id || '',
          upi_display_name: s.upi_display_name || '',
          payment_instructions: s.payment_instructions || '',
          commission_percent: Number(s.commission_percent ?? 2.5),
          contact_phone: s.contact_phone || '',
          contact_email: s.contact_email || '',
          require_listing_approval: Boolean(s.require_listing_approval),
          whatsapp_enabled: Boolean(s.whatsapp_enabled),
        });
      } else {
        setData(Array.isArray(payload.data) ? payload.data : payload.data?.items || []);
      }
    } catch (err) {
      setError(err.message || 'Unable to connect to Tharoo Admin API');
      if (activeTab !== 'settings') setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === 'visitors') {
      loadVisitors();
    } else {
      loadTab(tab);
    }
  }, [tab, loadTab, loadVisitors]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const list = (tab === 'visitors' ? visitors.items : data).filter((item) => {
      if (dateRange !== 'all' && item.created_at) {
        const ts = new Date(item.created_at).getTime();
        const istTodayStart = getIstTodayStartMs();
        const istTodayEnd = istTodayStart + 86400000;
        if (dateRange === 'today' && (ts < istTodayStart || ts >= istTodayEnd)) return false;
        if (dateRange === '7d' && ts < istTodayStart - 6 * 86400000) return false;
        if (dateRange === '1m' && ts < istTodayStart - 29 * 86400000) return false;
        if (dateRange === '6m' && ts < istTodayStart - 179 * 86400000) return false;
        if (dateRange === '1y' && ts < istTodayStart - 364 * 86400000) return false;
      }
      if (!q) return true;
      return JSON.stringify(item).toLowerCase().includes(q);
    });

    return [...list].sort((a, b) => {
      const ta = new Date(a.created_at || 0).getTime();
      const tb = new Date(b.created_at || 0).getTime();
      return sortOrder === 'asc' ? ta - tb : tb - ta;
    });
  }, [tab, visitors.items, data, search, dateRange, sortOrder]);

  const handlePaymentDecision = async (submissionId, decision) => {
    const notes =
      decision === 'rejected'
        ? window.prompt('Optional rejection reason for buyer:', 'Payment could not be verified')
        : undefined;
    if (decision === 'rejected' && notes === null) return;

    setActionBusyId(submissionId);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/tharoo/payments/${submissionId}/verify`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, ...(notes ? { notes } : {}) }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error?.message || `Failed to ${decision} payment`);
      }
      setNotice(`Payment ${decision === 'confirmed' ? 'approved' : 'rejected'} successfully.`);
      await Promise.all([loadTab(tab), loadOverview()]);
    } catch (err) {
      setError(err.message || 'Failed to update payment');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRequestMarkPaidOtp = async (orderId) => {
    setActionBusyId(orderId);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/tharoo/orders/${orderId}/mark-paid/request-otp`, {
        method: 'POST',
        credentials: 'include',
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error?.message || 'Failed to send OTP');
      }
      setOtpState((prev) => ({ ...prev, [orderId]: { sent: true, code: '' } }));
      setNotice(payload.data?.message || '6-digit OTP sent. Enter it below to mark as paid.');
    } catch (err) {
      setError(err.message || 'Failed to request OTP');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleVerifyMarkPaidOtp = async (orderId) => {
    const code = (otpState[orderId]?.code || '').trim();
    if (code.length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }
    setActionBusyId(orderId);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/tharoo/orders/${orderId}/mark-paid/verify-otp`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: code }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error?.message || 'OTP verification failed');
      }
      setOtpState((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      setNotice('Order marked as paid & confirmed! Buyer and seller notified.');
      await Promise.all([loadTab(tab), loadOverview()]);
    } catch (err) {
      setError(err.message || 'Failed to verify OTP');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleListingDecision = async (listingId, action) => {
    const reason =
      action === 'reject'
        ? window.prompt('Rejection reason:', 'Does not meet marketplace guidelines')
        : undefined;
    if (action === 'reject' && reason === null) return;

    setActionBusyId(listingId);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/tharoo/listings/${listingId}/${action}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'reject' ? { reason } : {}),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error?.message || `Failed to ${action} listing`);
      }
      setNotice(`Listing ${action === 'approve' ? 'approved' : 'rejected'}.`);
      await Promise.all([loadTab(tab), loadOverview()]);
    } catch (err) {
      setError(err.message || 'Failed to update listing');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/tharoo/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...settingsForm,
          commission_percent: Number(settingsForm.commission_percent),
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error?.message || 'Failed to save settings');
      }
      setNotice('UPI & Tharoo platform settings saved.');
    } catch (err) {
      setError(err.message || 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestUpiWebhook = async (e) => {
    e.preventDefault();
    setTestingWebhook(true);
    setTestResult(null);
    try {
      const res = await fetch(`${DEFAULT_THAROO_API}/tro/payment-webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_number: testOrderNumber.trim() || undefined,
          amount_rupees: testAmount ? Number(testAmount) : undefined,
          text: `UPI Payment Check ${testOrderNumber.trim()} Rs.${testAmount || '0'}`,
        }),
      });
      const payload = await res.json().catch(() => null);
      setTestResult({ ok: res.ok, status: res.status, payload });
      if (res.ok && payload?.matched) loadOverview();
    } catch (err) {
      setTestResult({ ok: false, status: 0, payload: { error: err.message || 'Network error' } });
    } finally {
      setTestingWebhook(false);
    }
  };

  const upiPreviewUri = settingsForm.upi_id
    ? `upi://pay?pa=${encodeURIComponent(settingsForm.upi_id)}&pn=${encodeURIComponent(
        settingsForm.upi_display_name || settingsForm.marketplace_name || 'Tharoo'
      )}&cu=INR`
    : '';

  return (
    <div className="text-white space-y-6">
      {/* Header (Portfolio Admin Dashboard Style) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-0 mb-2">
        <div>
          <h1 className="text-white text-2xl font-bold">Tharoo Dashboard</h1>
          <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3 mt-1">
            <p className="text-white/30 text-sm">
              Overview of Tharoo visitors, purchases, listings, UPI payments, and seller payouts.
            </p>
            <span className="text-[10px] text-white/20 tracking-widest hidden md:inline">· IST (12 AM – 12 AM)</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            loadOverview();
            if (tab === 'visitors') loadVisitors();
            else loadTab(tab);
          }}
          className="px-3.5 py-2 rounded-xl border border-white/5 bg-[#111] hover:bg-white/5 text-xs font-medium text-white/75 hover:text-white transition-colors self-start md:self-auto"
        >
          Refresh Data
        </button>
      </div>

      {/* KPI Dashboard Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Tharoo Visitors', value: visitors.total, sub: `${visitors.today} today` },
          { label: 'Pending Payments', value: overview?.pending_payment_verifications ?? 0, sub: 'Awaiting review' },
          { label: 'Active Purchases', value: overview?.active_orders ?? 0, sub: `${overview?.completed_transactions ?? 0} completed` },
          { label: 'Active Listings', value: overview?.active_listings ?? 0, sub: `${overview?.pending_approvals ?? 0} pending` },
          { label: 'Pending Payouts', value: overview?.pending_seller_payouts ?? 0, sub: '3h–24h SLA' },
          { label: 'Platform Revenue', value: formatInr(overview?.platform_revenue_paise ?? 0), sub: `${overview?.registered_users ?? 0} users` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-white/5 bg-[#111] p-4 hover:border-white/10 transition-colors"
          >
            <p className="text-[11px] text-white/35">{kpi.label}</p>
            <p className="text-2xl font-bold text-white mt-1.5">{kpi.value}</p>
            <p className="text-[11px] text-white/25 mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/5 pb-3">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setNotice('');
                setTab(t.id);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-[#ff6b1a]/15 text-[#ff6b1a] border-[#ff6b1a]/40'
                  : 'bg-[#111] text-white/55 border-white/5 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Search & Date Sorting Controls */}
      {tab !== 'settings' && (
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${tab} by name, location, order, UTR, or title...`}
            className="flex-1 rounded-xl border border-white/10 bg-[#111] px-3.5 py-2.5 text-xs text-white placeholder:text-white/30 focus:border-[#ff6b1a] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-white/10 bg-[#111] p-1">
              {DATE_RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setDateRange(r.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    dateRange === r.id ? 'bg-white/10 text-white' : 'text-white/45 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
              className="px-3 py-2 rounded-xl border border-white/10 bg-[#111] text-xs font-medium text-white/75 hover:text-white hover:bg-white/5"
            >
              Date: {sortOrder === 'desc' ? 'Newest ↓' : 'Oldest ↑'}
            </button>
          </div>
        </div>
      )}

      {/* Alerts */}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Main Content */}
      {tab === 'settings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveSettings} className="rounded-2xl border border-white/10 bg-[#111] p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">UPI &amp; Payment Settings</h2>
              <p className="text-xs text-white/45 mt-0.5">
                Configure the receiving UPI ID shown to buyers on Tharoo orders (₹50 fee applies to free listings).
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-white/60 mb-1">Receiving UPI ID</label>
                <input
                  type="text"
                  value={settingsForm.upi_id}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, upi_id: e.target.value }))}
                  placeholder="yourname@okaxis"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#ff6b1a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">UPI Display Name</label>
                <input
                  type="text"
                  value={settingsForm.upi_display_name}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, upi_display_name: e.target.value }))}
                  placeholder="Tharoo Marketplace"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#ff6b1a] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-white/60 mb-1">Commission (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="50"
                    value={settingsForm.commission_percent}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, commission_percent: e.target.value }))}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#ff6b1a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-white/60 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={settingsForm.contact_phone}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, contact_phone: e.target.value }))}
                    placeholder="+91..."
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#ff6b1a] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">Payment Instructions</label>
                <textarea
                  rows={3}
                  value={settingsForm.payment_instructions}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, payment_instructions: e.target.value }))}
                  placeholder="Pay via UPI and include your Order Number in remarks."
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#ff6b1a] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs text-white/75 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.require_listing_approval}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, require_listing_approval: e.target.checked }))}
                  />
                  Require listing approval
                </label>
                <label className="flex items-center gap-2 text-xs text-white/75 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.whatsapp_enabled}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, whatsapp_enabled: e.target.checked }))}
                  />
                  WhatsApp notifications enabled
                </label>
              </div>
            </div>
            {upiPreviewUri && (
              <div className="rounded-xl border border-white/10 bg-black/40 p-3 text-xs space-y-1">
                <p className="text-white/50">Generated UPI Intent Preview:</p>
                <p className="font-mono text-emerald-300 break-all">{upiPreviewUri}</p>
              </div>
            )}
            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 rounded-xl bg-[#ff6b1a] hover:bg-[#ff7d35] disabled:opacity-50 text-sm font-semibold text-white transition-colors"
            >
              {savingSettings ? 'Saving...' : 'Save UPI Settings'}
            </button>
          </form>

          <form onSubmit={handleTestUpiWebhook} className="rounded-2xl border border-white/10 bg-[#111] p-5 space-y-4 self-start">
            <div>
              <h2 className="text-base font-semibold text-white">UPI Auto-Confirm Check</h2>
              <p className="text-xs text-white/45 mt-0.5">
                Simulate an SMS payment notification against an active order (within the 60-minute window).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-white/60 mb-1">Order Number (optional)</label>
                <input
                  type="text"
                  value={testOrderNumber}
                  onChange={(e) => setTestOrderNumber(e.target.value)}
                  placeholder="TH-2026-..."
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#ff6b1a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">Amount in ₹</label>
                <input
                  type="number"
                  step="0.01"
                  value={testAmount}
                  onChange={(e) => setTestAmount(e.target.value)}
                  placeholder="50"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-[#ff6b1a] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={testingWebhook || (!testOrderNumber.trim() && !testAmount)}
              className="px-4 py-2 rounded-xl border border-[#ff6b1a]/40 bg-[#ff6b1a]/15 hover:bg-[#ff6b1a]/25 disabled:opacity-50 text-sm font-semibold text-[#ff6b1a] transition-colors"
            >
              {testingWebhook ? 'Checking...' : 'Run UPI Webhook Check'}
            </button>
            {testResult && (
              <pre className="p-3 rounded-xl bg-black/50 border border-white/10 text-xs text-white/75 overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(testResult, null, 2)}
              </pre>
            )}
          </form>
        </div>
      ) : tab === 'visitors' ? (
        <div className="space-y-6">
          {/* Visits Bar Chart (Portfolio Dashboard Style) */}
          <div className="rounded-2xl border border-white/5 bg-[#111] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Visits — {DATE_RANGES.find((r) => r.id === dateRange)?.label || '7D'}</h2>
                <p className="text-xs text-white/40 mt-0.5">{visitors.rangeTotal ?? visitors.total} total visits</p>
              </div>
              <div className="flex rounded-xl border border-white/10 bg-black/40 p-1">
                {DATE_RANGES.filter((r) => r.id !== 'all').map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDateRange(r.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      dateRange === r.id ? 'bg-[#ff6b1a] text-white' : 'text-white/45 hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {visitors.dailyChart?.length > 0 ? (
              <div className="overflow-x-auto">
                <div
                  className="grid gap-1.5 items-end h-40 pt-4 min-w-[520px]"
                  style={{ gridTemplateColumns: `repeat(${visitors.dailyChart.length}, minmax(0, 1fr))` }}
                >
                  {(() => {
                    const max = Math.max(1, ...visitors.dailyChart.map((d) => d.visits));
                    return visitors.dailyChart.map((d) => (
                      <div key={d.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[10px] font-mono text-white/60">{d.visits}</span>
                        <div className="w-full max-w-[36px] bg-white/5 rounded-t-md h-24 flex items-end overflow-hidden">
                          <div
                            className="w-full bg-gradient-to-t from-[#ff6b1a] to-[#ff9248] rounded-t-md transition-all"
                            style={{ height: `${d.visits > 0 ? Math.max(10, Math.round((d.visits / max) * 100)) : 4}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-white/40 font-mono">{d.label}</span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            ) : (
              <p className="text-xs text-white/35 py-6 text-center">No visit trend data yet.</p>
            )}
          </div>

          {/* 3-Column Breakdown: Traffic Sources, Visits by Page, Visitor Locations */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-white/5 bg-[#111] p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Traffic Sources</h3>
                <p className="text-xs text-white/40">Where visitors come from</p>
              </div>
              <div className="space-y-2.5">
                {visitors.sources?.length ? (
                  visitors.sources.map((src) => (
                    <div key={src.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/80">{src.name}</span>
                        <span className="font-mono text-white/60">
                          {src.percent}% <span className="text-white font-semibold ml-1">{src.visits}</span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div className="h-full bg-[#ff6b1a] rounded-full" style={{ width: `${Math.max(2, src.percent)}%` }} />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-white/35">No sources yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/5 bg-[#111] p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Visits by Page</h3>
                <p className="text-xs text-white/40">Most visited Tharoo routes</p>
              </div>
              <div className="space-y-2">
                {visitors.pages?.length ? (
                  visitors.pages.map((pg) => (
                    <div key={pg.name} className="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-0">
                      <span className="font-mono text-[#ff6b1a] truncate">{pg.name}</span>
                      <span className="font-mono text-white font-semibold">{pg.visits}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-white/35">No pages yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/5 bg-[#111] p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Visitor Locations</h3>
                <p className="text-xs text-white/40">Top cities &amp; countries</p>
              </div>
              <div className="space-y-2">
                {visitors.locations?.length ? (
                  visitors.locations.map((loc) => (
                    <div key={loc.name} className="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-0">
                      <span className="text-white/80 truncate">{loc.name}</span>
                      <span className="font-mono text-white font-semibold">{loc.visits}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-white/35">No locations yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* Recent Visits Log Table */}
          <div className="rounded-2xl border border-white/5 bg-[#111] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Recent Visits</h3>
                <p className="text-xs text-white/40">
                  Showing {filteredData.length} of {visitors.total} logs
                </p>
              </div>
            </div>
            {loading ? (
              <div className="p-8 text-center text-sm text-white/45">Loading Tharoo visitor logs...</div>
            ) : filteredData.length === 0 ? (
              <div className="p-8 text-center text-sm text-white/45">
                No visitor logs yet. Run the <code className="text-white/70">tharoo_visitors</code> SQL in Supabase and visit Tharoo.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/5 text-white/40 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Page</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Device &amp; Platform</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">IP</th>
                      <th className="px-4 py-3">Referrer URL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredData.map((v, idx) => (
                      <tr key={v.id || idx} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3 text-white/65 whitespace-nowrap">{formatDate(v.created_at)}</td>
                        <td className="px-4 py-3 font-mono text-[#ff6b1a] whitespace-nowrap">{v.page || '/'}</td>
                        <td className="px-4 py-3 text-white font-medium whitespace-nowrap">
                          {[v.city, v.country].filter(Boolean).join(', ') || 'Unknown'}
                        </td>
                        <td className="px-4 py-3 text-white/65 whitespace-nowrap">
                          {v.platform || v.device || 'Unknown'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-white/5 text-white/80 border border-white/10">
                            {v.source || 'Direct'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-white/50 whitespace-nowrap">{v.ip || '—'}</td>
                        <td className="px-4 py-3 text-white/45 max-w-[220px] truncate">{v.referrer || 'Direct / App Visit'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-white/5 bg-[#111] p-8 text-center text-sm text-white/45">
          Loading {tab}...
        </div>
      ) : filteredData.length === 0 ? (
        <div className="rounded-2xl border border-white/5 bg-[#111] p-8 text-center text-sm text-white/45">
          No {tab} found for this filter.
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredData.map((item, idx) => {
            const key = item.id || idx;
            const status = item.status || (item.is_suspended ? 'suspended' : 'active');
            const isBusy = actionBusyId === item.id;

            return (
              <div key={key} className="rounded-2xl border border-white/5 bg-[#111] p-4 space-y-3 hover:border-white/15 transition-colors">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-white">
                        {item.order_number || item.title || item.full_name || item.id}
                      </p>
                      <span className="text-[11px] text-white/35">{formatDate(item.created_at)}</span>
                    </div>
                    {tab === 'payments' && (
                      <p className="text-xs text-white/55 mt-1">
                        {item.item_title} · Buyer: {item.buyer_name} ({item.buyer_mobile}) · Amount:{' '}
                        <span className="text-white font-semibold">{formatInr(item.amount_paise ?? item.total_payable_paise)}</span>
                        {item.upi_reference ? ` · UTR: ${item.upi_reference}` : ''}
                      </p>
                    )}
                    {tab === 'orders' && (
                      <p className="text-xs text-white/55 mt-1">
                        {item.item_title} · Buyer: {item.buyer_name} · Seller: {item.seller_name} · Total:{' '}
                        <span className="text-white font-semibold">{formatInr(item.total_payable_paise)}</span>
                        {item.is_free_order ? ' (Free + ₹50 fee)' : ''}
                      </p>
                    )}
                    {tab === 'listings' && (
                      <p className="text-xs text-white/55 mt-1">
                        {item.category_name} · Seller: {item.owner_name} ({item.owner_mobile}) · Price:{' '}
                        <span className="text-white font-semibold">{formatInr(item.price_paise)}</span>
                      </p>
                    )}
                    {tab === 'payouts' && (
                      <p className="text-xs text-white/55 mt-1">
                        {item.item_title} · Seller: {item.seller_name} · UPI/Bank:{' '}
                        {item.destination_upi_or_bank || item.seller_upi_id || '—'} · Payout:{' '}
                        <span className="text-white font-semibold">{formatInr(item.payout_amount_paise)}</span>
                      </p>
                    )}
                    {tab === 'users' && (
                      <p className="text-xs text-white/55 mt-1">
                        {item.mobile_number || '—'} · {item.email || '—'} · {[item.district, item.state, item.pin_code].filter(Boolean).join(', ') || 'No location'} · Listings: {item.listing_count ?? 0}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium border capitalize ${statusBadgeClass(status)}`}>
                      {String(status).replace(/_/g, ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedJson((prev) => ({ ...prev, [key]: !prev[key] }))}
                      className="px-2.5 py-1 rounded-lg border border-white/10 text-[11px] text-white/50 hover:text-white hover:bg-white/5"
                    >
                      {expandedJson[key] ? 'Hide' : 'Details'}
                    </button>
                  </div>
                </div>

                {/* Orders: Show QR + 2-Step OTP Mark Paid */}
                {tab === 'orders' && (
                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedQr((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className="px-3 py-1.5 rounded-xl border border-white/10 text-xs font-medium text-white/80 hover:text-white hover:bg-white/5"
                      >
                        {expandedQr[key] ? 'Hide QR' : 'Show QR'}
                      </button>

                      {item.status !== 'payment_confirmed' && item.status !== 'completed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRequestMarkPaidOtp(item.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#ff6b1a] hover:bg-[#ff7d35] disabled:opacity-50 text-xs font-semibold text-white"
                        >
                          {isBusy ? 'Sending OTP...' : otpState[item.id]?.sent ? 'Resend OTP' : 'Mark Paid (Send OTP)'}
                        </button>
                      )}
                    </div>

                    {otpState[item.id]?.sent && (
                      <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-black/40 border border-[#ff6b1a]/30">
                        <input
                          type="text"
                          maxLength={6}
                          value={otpState[item.id]?.code || ''}
                          onChange={(e) =>
                            setOtpState((prev) => ({
                              ...prev,
                              [item.id]: { ...prev[item.id], code: e.target.value.replace(/\D/g, '').slice(0, 6) },
                            }))
                          }
                          placeholder="Enter 6-digit OTP"
                          className="w-40 rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs font-mono text-white focus:border-[#ff6b1a] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isBusy || (otpState[item.id]?.code || '').length !== 6}
                          onClick={() => handleVerifyMarkPaidOtp(item.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
                        >
                          Verify OTP &amp; Mark Paid
                        </button>
                      </div>
                    )}

                    {expandedQr[key] && (
                      <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-black/40 border border-white/10">
                        {(() => {
                          const upiId = settingsForm.upi_id || 'tharoo@upi';
                          const upiName = settingsForm.upi_display_name || 'Tharoo';
                          const amount = ((item.total_payable_paise ?? 0) / 100).toFixed(2);
                          const upiUri = `upi://pay?pa=${upiId}&pn=${upiName}&am=${amount}&cu=INR&tn=${item.order_number}`;
                          return (
                            <>
                              <img
                                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiUri)}`}
                                alt={`UPI QR for ${item.order_number}`}
                                className="w-36 h-36 rounded-xl bg-white p-2"
                              />
                              <div className="text-xs space-y-1">
                                <p className="text-white font-semibold">{item.order_number}</p>
                                <p className="text-white/60">
                                  UPI ID: <span className="font-mono text-white">{upiId}</span>
                                </p>
                                <p className="text-white/60">
                                  Amount: <span className="font-semibold text-emerald-400">₹{amount}</span>
                                </p>
                                <p className="text-[11px] text-white/35">
                                  Scan with any UPI app to pay for this order.
                                </p>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'payments' && item.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handlePaymentDecision(item.id, 'confirmed')}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
                    >
                      {isBusy ? 'Updating...' : 'Approve Payment'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handlePaymentDecision(item.id, 'rejected')}
                      className="px-3.5 py-1.5 rounded-xl bg-red-600/80 hover:bg-red-600 disabled:opacity-50 text-xs font-semibold text-white"
                    >
                      Reject Payment
                    </button>
                    {item.screenshot_url && (
                      <a
                        href={item.screenshot_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl border border-white/10 text-xs text-white/70 hover:text-white hover:bg-white/5"
                      >
                        View Proof
                      </a>
                    )}
                  </div>
                )}

                {tab === 'listings' && item.status === 'pending_approval' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleListingDecision(item.id, 'approve')}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
                    >
                      {isBusy ? 'Updating...' : 'Approve Listing'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleListingDecision(item.id, 'reject')}
                      className="px-3.5 py-1.5 rounded-xl bg-red-600/80 hover:bg-red-600 disabled:opacity-50 text-xs font-semibold text-white"
                    >
                      Reject Listing
                    </button>
                  </div>
                )}

                {expandedJson[key] && (
                  <pre className="mt-2 p-3 rounded-xl bg-black/50 border border-white/5 text-xs text-white/60 overflow-x-auto whitespace-pre-wrap">
                    {JSON.stringify(item, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
