import React, { useState, useEffect } from 'react';
import {
  UserCircle,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Check,
  Loader2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Smartphone,
  Building2,
  Receipt
} from 'lucide-react';
import { api } from '../../api';
import { fetchWorkspaceAIBilling } from '../../lib/workspaceApi';

export default function AccountView({
  user,
  stats,
  workspace,
  currentPlan,
  planLabel,
  msgsToday,
  dailyLimit,
  isUnlimited,
  hasOwnDevice,
  metaConnected,
  onOpenUpgrade,
  onCancelPlan,
  onRefreshStats,
  showToast
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [aiBilling, setAiBilling] = useState(null);
  const [account, setAccount] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const [form, setForm] = useState({
    username: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India'
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [accRes, billRes] = await Promise.all([
        api('/api/user/account').then((r) => r.json()).catch(() => ({})),
        fetchWorkspaceAIBilling()
      ]);
      if (accRes?.success && accRes.account) {
        setAccount(accRes.account);
        setForm({
          username: accRes.account.username || '',
          phone: accRes.account.phone || '',
          line1: accRes.account.address?.line1 || '',
          city: accRes.account.address?.city || '',
          state: accRes.account.address?.state || '',
          postalCode: accRes.account.address?.postalCode || '',
          country: accRes.account.address?.country || 'India'
        });
      }
      if (billRes?.success && billRes.billing) {
        setAiBilling(billRes.billing);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice('');
    setSaving(true);
    try {
      const res = await api('/api/user/account', {
        method: 'PUT',
        body: JSON.stringify({
          username: form.username.trim(),
          phone: form.phone.trim(),
          address: {
            line1: form.line1.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            postalCode: form.postalCode.trim(),
            country: form.country.trim() || 'India'
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        setAccount(data.account);
        setSavedNotice('Account & billing details saved.');
        if (showToast) showToast('Account details saved');
      } else {
        setErrorMsg(data.error || 'Could not update account details.');
      }
    } catch {
      setErrorMsg('Network error saving account details.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelAutoPay = async () => {
    if (!confirm('Cancel your paid plan auto-pay and switch back to the Free tier?')) return;
    setCancelling(true);
    const ok = onCancelPlan ? await onCancelPlan() : false;
    setCancelling(false);
    if (ok) {
      if (onRefreshStats) onRefreshStats();
      loadAll();
    }
  };

  const normalizedPlan = String(currentPlan || 'free').toLowerCase();
  const isPaid = normalizedPlan === 'pro' || normalizedPlan === 'basic' || normalizedPlan === 'starter_pro';
  const monthlyPrice = normalizedPlan === 'pro' ? '₹299/mo' : (normalizedPlan === 'basic' || normalizedPlan === 'starter_pro') ? '₹99/mo' : '₹0/mo';
  const totalBillINR = Number(aiBilling?.totalBillINR || 0);
  const totalAIReplies = Number(aiBilling?.totalReplies || 0);
  const activeAIRateINR = Number(aiBilling?.pricePerReplyINR || aiBilling?.rateINR || 0.1);
  const aiEntries = aiBilling?.recent || aiBilling?.entries || [];

  if (loading) {
    return (
      <div className="w-full py-16 text-center text-xs text-[#66635B]">
        Loading Account &amp; Billing...
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-[#171614]">
            Account &amp; Billing
          </h3>
          <p className="text-[13px] text-[#7D7A72]">
            Manage your profile, active plan, Razorpay auto-pay, API quota, and AI usage ledger.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            loadAll();
            if (onRefreshStats) onRefreshStats();
          }}
          className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-medium text-[#171614] inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#128C4A]" />
          <span>Refresh Billing</span>
        </button>
      </div>

      {/* Top Row: Plan & Auto-Pay + AI Bill Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Plan & Auto-Pay Card */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#EAE8E1] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F0EFEA] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-base font-semibold text-[#171614]">{planLabel || 'Free'}</h4>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614]">
                    {monthlyPrice}
                  </span>
                </div>
                <p className="text-xs text-[#7D7A72] mt-0.5">
                  Subscription &amp; Razorpay Auto-Pay status
                </p>
              </div>
            </div>

            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                isPaid
                  ? 'bg-[#EDF9F2] text-[#128C4A] border-[#CBEFD9]'
                  : 'bg-[#F3F2EE] text-[#66635B] border-[#E5E3DC]'
              }`}
            >
              {isPaid ? 'Auto-Pay Active' : 'No Auto-Pay'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
              <div className="text-[10.5px] font-mono uppercase text-[#8E8B82]">Daily Quota</div>
              <div className="text-base font-semibold text-[#171614] font-mono mt-1">
                {msgsToday} / {isUnlimited ? 'Unlimited' : Number(dailyLimit || 0).toLocaleString()}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
              <div className="text-[10.5px] font-mono uppercase text-[#8E8B82]">Total Sent</div>
              <div className="text-base font-semibold text-[#171614] font-mono mt-1">
                {Number(stats?.totalSent || 0).toLocaleString()}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] col-span-2 sm:col-span-1">
              <div className="text-[10.5px] font-mono uppercase text-[#8E8B82]">WhatsApp Mode</div>
              <div className="text-xs font-semibold text-[#171614] mt-1.5 inline-flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#128C4A]" />
                <span>{metaConnected ? 'Meta Cloud API' : hasOwnDevice ? 'QR Linked' : 'Not Linked'}</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] flex items-start gap-2.5 text-xs text-[#66635B]">
            <ShieldCheck className="w-4 h-4 text-[#128C4A] shrink-0 mt-0.5" />
            <div>
              {isPaid ? (
                <span>
                  Your <strong>{planLabel}</strong> plan renews monthly via <strong>Razorpay Auto-Pay</strong> (UPI / Card mandate). You can cancel auto-pay anytime below with zero lock-in.
                </span>
              ) : (
                <span>
                  You are on the <strong>Free</strong> plan with no active auto-pay mandate. Upgrade to Starter (₹99/mo) or Pro (₹299/mo) to unlock Pro AI Replies and Unlimited messaging.
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenUpgrade && onOpenUpgrade(normalizedPlan === 'pro' ? 'pro' : 'pro')}
              className="px-4 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#25D366]" />
              <span>{isPaid ? 'Change / Manage Plan' : 'Upgrade Plan'}</span>
            </button>

            {isPaid && onCancelPlan && (
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelAutoPay}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-red-50 border border-[#DEDCD4] hover:border-red-200 text-xs font-semibold text-red-600 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {cancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Cancel Auto-Pay</span>
              </button>
            )}
          </div>
        </div>

        {/* AI Usage & Bill Card */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#EAE8E1] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#F0EFEA] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614] flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-semibold text-[#171614]">AI Usage Bill</h4>
                  <p className="text-xs text-[#7D7A72]">Pay-as-you-go managed AI replies</p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-[#128C4A] bg-[#EDF9F2] border border-[#CBEFD9] px-2 py-0.5 rounded-full">
                ₹{activeAIRateINR.toFixed(2)}/msg
              </span>
            </div>

            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[11px] font-mono uppercase text-[#8E8B82]">Total Accrued</div>
                <div className="text-3xl font-bold tracking-tight text-[#171614] font-mono mt-0.5">
                  ₹{totalBillINR.toFixed(2)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-mono uppercase text-[#8E8B82]">Replies</div>
                <div className="text-lg font-semibold text-[#171614] font-mono mt-0.5">
                  {totalAIReplies.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#66635B] bg-[#FAF9F6] border border-[#EAE8E1] rounded-xl p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span>Whape AI Builder Chat</span>
                <span className="font-mono font-semibold text-[#128C4A]">Free (₹0.00)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>BYOK (Own OpenRouter / API Key)</span>
                <span className="font-mono font-semibold text-[#128C4A]">Free (₹0.00)</span>
              </div>
            </div>
          </div>

          {aiEntries.length > 0 && (
            <div className="pt-2 border-t border-[#F0EFEA] space-y-1.5 max-h-36 overflow-y-auto">
              <div className="text-[10.5px] font-mono uppercase text-[#9A968C]">Recent AI charges</div>
              {aiEntries.slice(0, 6).map((ent, idx) => (
                <div key={ent.id || idx} className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="text-[#42403B] truncate">{ent.detail || ent.channel || 'AI Reply'}</span>
                  <span className="font-mono text-[#171614] shrink-0">₹{Number(ent.amountINR || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Account Profile & Billing Address Form */}
      <form onSubmit={handleSaveAccount} className="rounded-2xl bg-white border border-[#EAE8E1] p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-[#F0EFEA] pb-4">
          <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614] flex items-center justify-center shrink-0">
            <UserCircle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-base font-semibold text-[#171614]">Account &amp; Billing Address</h4>
            <p className="text-xs text-[#7D7A72]">
              Used for Razorpay invoices, account recovery, and workspace identity.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Email Address</label>
            <input
              type="text"
              readOnly
              value={user?.email || account?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2EE] border border-[#EAE8E1] text-xs font-mono text-[#66635B] outline-none"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Workspace Business</label>
            <div className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2EE] border border-[#EAE8E1] text-xs text-[#171614] inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#7D7A72]" />
              <span className="truncate">{workspace?.profile?.businessName || 'My Business'}</span>
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Account ID</label>
            <input
              type="text"
              readOnly
              value={user?.id || account?.userId || ''}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2EE] border border-[#EAE8E1] text-[11px] font-mono text-[#66635B] outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Username</label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="sarang"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Phone Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Billing Address Line</label>
            <input
              type="text"
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
              placeholder="Street address, apartment / office"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Kochi"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">State / PIN</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="Kerala"
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
              />
              <input
                type="text"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                placeholder="682001"
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
              />
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedNotice && (
          <div className="p-3 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Account Details'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
