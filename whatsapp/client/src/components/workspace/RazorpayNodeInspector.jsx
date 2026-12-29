import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  LogOut,
  ChevronDown,
  ChevronUp,
  CreditCard
} from 'lucide-react';
import {
  fetchMerchantRazorpay,
  connectMerchantRazorpay,
  disconnectMerchantRazorpay
} from '../../lib/workspaceApi';

export default function RazorpayNodeInspector({ config = {}, onChange, businessName = '', showToast }) {
  const [rzp, setRzp] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loadingCreds, setLoadingCreds] = useState(true);
  const [showCredForm, setShowCredForm] = useState(false);

  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [bizLabel, setBizLabel] = useState(businessName || '');
  const [savingCreds, setSavingCreds] = useState(false);
  const [credError, setCredError] = useState('');
  const [credSuccess, setCredSuccess] = useState('');
  const [copiedWh, setCopiedWh] = useState(false);

  const loadCreds = async () => {
    setLoadingCreds(true);
    const res = await fetchMerchantRazorpay();
    setLoadingCreds(false);
    if (res.success) {
      setRzp(res.razorpay);
      setOrders(res.orders || []);
      if (res.razorpay?.keyId) setKeyId(res.razorpay.keyId);
      if (res.razorpay?.businessLabel) setBizLabel(res.razorpay.businessLabel);
      if (!res.razorpay?.connected) setShowCredForm(true);
    }
  };

  useEffect(() => {
    loadCreds();
  }, []);

  const handleSaveCreds = async (e) => {
    e.preventDefault();
    setCredError('');
    setCredSuccess('');
    if (!keyId.trim()) {
      setCredError('Enter your Razorpay Key ID (rzp_live_... or rzp_test_...)');
      return;
    }
    setSavingCreds(true);
    const res = await connectMerchantRazorpay({
      keyId: keyId.trim(),
      keySecret: keySecret.trim(),
      webhookSecret: webhookSecret.trim(),
      businessLabel: bizLabel.trim() || businessName || ''
    });
    setSavingCreds(false);
    if (res.success && res.razorpay) {
      setRzp(res.razorpay);
      setKeySecret('');
      setWebhookSecret('');
      setShowCredForm(false);
      setCredSuccess(`Razorpay (${res.razorpay.mode?.toUpperCase()}) verified & saved!`);
      if (showToast) showToast('Razorpay credentials saved!');
    } else {
      setCredError(res.error || 'Could not verify Razorpay credentials.');
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Remove your saved Razorpay credentials from Whape?')) return;
    const res = await disconnectMerchantRazorpay();
    if (res.success) {
      setRzp(res.razorpay);
      setShowCredForm(true);
      setCredSuccess('');
      if (showToast) showToast('Razorpay credentials removed');
    }
  };

  const handleCopyWebhook = () => {
    if (!rzp?.webhookUrl) return;
    navigator.clipboard?.writeText(rzp.webhookUrl);
    setCopiedWh(true);
    setTimeout(() => setCopiedWh(false), 1800);
    if (showToast) showToast('Razorpay Webhook URL copied');
  };

  const isConnected = Boolean(rzp?.connected);

  return (
    <div className="space-y-4">
      {/* 1. PER-NODE RAZORPAY CREDENTIALS VAULT */}
      <div className="rounded-xl border border-[#DEDCD4] bg-[#FAF9F6] overflow-hidden">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-b border-[#EFECE4]">
          <div className="flex items-center gap-2 min-w-0">
            <KeyRound className="w-3.5 h-3.5 text-[#128C4A] shrink-0" />
            <span className="text-[11.5px] font-semibold text-[#171614] truncate">
              Razorpay Credentials
            </span>
            {loadingCreds ? (
              <Loader2 className="w-3 h-3 animate-spin text-[#8E8B82]" />
            ) : isConnected ? (
              <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9] shrink-0">
                {rzp.mode || 'live'} · Ready
              </span>
            ) : (
              <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                Setup Needed
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isConnected && (
              <button
                type="button"
                onClick={handleDisconnect}
                title="Disconnect Razorpay"
                className="p-1 rounded-md text-[#9A968C] hover:text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCredForm((v) => !v)}
              className="p-1 rounded-md text-[#66635B] hover:text-[#171614] cursor-pointer"
              title="Toggle credentials form"
            >
              {showCredForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Connected Summary + Webhook Copy */}
        {isConnected && (
          <div className="px-3.5 py-2.5 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2 text-[#55524B]">
              <span className="font-mono text-[10.5px]">{rzp.keyIdMask || rzp.keyId}</span>
              <span className="font-mono text-[#128C4A] font-semibold">
                {rzp.totalPaid || 0} paid · ₹{Number(rzp.totalRevenueINR || 0).toFixed(0)}
              </span>
            </div>

            {rzp.webhookUrl && (
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase text-[#8E8B82]">
                  Branded Checkout URL + Optional Backup Webhook
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[10px] font-mono text-[#128C4A] truncate">
                  https://whape.5araang.in/rzp/pay/{'<order_id>'}
                </div>
                <div className="flex items-center gap-1 pt-0.5">
                  <input
                    type="text"
                    readOnly
                    value={rzp.webhookUrl}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3E0D7] text-[10px] font-mono text-[#171614] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyWebhook}
                    className="px-2 py-1.5 rounded-lg bg-[#171614] text-white text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedWh ? <Check className="w-3 h-3 text-[#25D366]" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
                <p className="text-[10px] text-[#7D7A72] leading-snug">
                  Customers pay directly on whape.5araang.in/rzp/pay/id — instant HMAC capture fires WhatsApp Order ID confirmation immediately (zero screenshots, webhook optional backup).
                </p>
              </div>
            )}
          </div>
        )}

        {/* Inline Credentials Form */}
        {showCredForm && (
          <div className="p-3.5 space-y-2.5 border-t border-[#EFECE4]">
            <div>
              <label className="block text-[10.5px] font-medium text-[#55524B] mb-1">
                Razorpay Key ID
              </label>
              <input
                type="text"
                value={keyId}
                onChange={(e) => setKeyId(e.target.value)}
                placeholder="rzp_live_... or rzp_test_..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DEDCD4] focus:border-[#171614] text-[11px] font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-medium text-[#55524B] mb-1">
                Razorpay Key Secret
              </label>
              <input
                type="password"
                value={keySecret}
                onChange={(e) => setKeySecret(e.target.value)}
                placeholder={rzp?.hasKeySecret ? 'Saved on server — paste to replace' : 'Paste Key Secret'}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DEDCD4] focus:border-[#171614] text-[11px] font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-medium text-[#55524B] mb-1">
                Webhook Secret <span className="text-[#9A968C] font-normal">(optional)</span>
              </label>
              <input
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder={rzp?.hasWebhookSecret ? 'Saved on server — paste to update' : 'Optional HMAC webhook secret'}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DEDCD4] focus:border-[#171614] text-[11px] font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-medium text-[#55524B] mb-1">
                Business Name on Checkout
              </label>
              <input
                type="text"
                value={bizLabel}
                onChange={(e) => setBizLabel(e.target.value)}
                placeholder={businessName || 'Your Business Name'}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DEDCD4] focus:border-[#171614] text-[11px] outline-none"
              />
            </div>

            {credError && (
              <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-[10.5px] text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{credError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={savingCreds}
              onClick={handleSaveCreds}
              className="w-full py-2 rounded-lg bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savingCreds ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{savingCreds ? 'Verifying with Razorpay...' : 'Verify & Save Credentials'}</span>
            </button>
          </div>
        )}

        {credSuccess && (
          <div className="mx-3.5 mb-2.5 p-2 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[10.5px] text-[#128C4A] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{credSuccess}</span>
          </div>
        )}
      </div>

      {/* 2. PAYMENT LINK NODE SETTINGS */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
              Amount (INR)
            </label>
            <input
              type="text"
              value={config.amount || ''}
              onChange={(e) => onChange({ amount: e.target.value })}
              placeholder="499 or {answer}"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
              Order Description
            </label>
            <input
              type="text"
              value={config.description || ''}
              onChange={(e) => onChange({ description: e.target.value })}
              placeholder="Order Payment"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none focus:border-[#171614] focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
            Message Sent With Razorpay Link
          </label>
          <textarea
            rows={2}
            value={config.text || ''}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder="Complete your payment securely using the link below:"
            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none focus:border-[#171614] focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
            Auto-Confirm Message After Payment
          </label>
          <textarea
            rows={4}
            value={config.confirmMessage || ''}
            onChange={(e) => onChange({ confirmMessage: e.target.value })}
            placeholder="Payment Received! ✅ Order ID: {{order_id}} · Amount: ₹{{amount}} · Payment ID: {{payment_id}}"
            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none resize-none focus:border-[#171614] focus:bg-white"
          />
          <p className="text-[10px] text-[#8E8B82] mt-1 font-mono">
            Variables: {'{{order_id}}'}, {'{{amount}}'}, {'{{payment_id}}'}, {'{{business_name}}'}, {'{{name}}'}
          </p>
        </div>

        <div>
          <label className="block text-[11.5px] font-medium text-[#55524B] mb-1">
            Google Sheet Tab <span className="text-[#9A968C] font-normal">(optional — auto-syncs paid orders)</span>
          </label>
          <input
            type="text"
            value={config.sheetTab || ''}
            onChange={(e) => onChange({ sheetTab: e.target.value })}
            placeholder="e.g. Confirmed Orders (leave empty for default)"
            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] text-xs outline-none focus:border-[#171614] focus:bg-white"
          />
        </div>
      </div>

      {/* 3. RECENT AUTOMATION ORDERS */}
      {orders.length > 0 && (
        <div className="pt-2 border-t border-[#EFECE4] space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10.5px] font-mono uppercase text-[#8E8B82]">
            <CreditCard className="w-3 h-3 text-[#128C4A]" />
            <span>Recent Auto-Pay Orders ({orders.length})</span>
          </div>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {orders.slice(0, 5).map((o) => (
              <div key={o.orderId} className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1] flex items-center justify-between gap-2 text-[10.5px]">
                <div className="min-w-0 truncate">
                  <span className="font-mono font-semibold text-[#171614]">{o.orderId}</span>
                  <span className="text-[#7D7A72] ml-1.5">₹{o.amountINR} · {o.customerName}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] uppercase shrink-0 ${
                  o.status === 'paid' ? 'bg-[#EDF9F2] text-[#128C4A]' : 'bg-amber-50 text-amber-800'
                }`}>
                  {o.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
