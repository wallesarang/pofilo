import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Copy, Check, Upload, ShieldAlert, CheckCircle2, RefreshCw, Clock } from 'lucide-react';
import { apiRequest, formatPaise, formatRelativeDate, mediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';

export function OrdersPage({ defaultRole = 'all' }: { defaultRole?: 'all' | 'buyer' | 'seller' }) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [role, setRole] = useState<'all' | 'buyer' | 'seller'>(defaultRole);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(searchParams.get('order'));
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [upiRef, setUpiRef] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [payDate] = useState(new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState('');
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { data: orders = [], isLoading, refetch } = useQuery({
    queryKey: ['orders', role],
    queryFn: () => apiRequest<any[]>(`/orders?role=${role}`),
  });

  const { data: detail, refetch: refetchDetail } = useQuery({
    queryKey: ['order-detail', selectedOrderId],
    queryFn: () => apiRequest<any>(`/orders/${selectedOrderId}`),
    enabled: Boolean(selectedOrderId),
    refetchInterval: (query) => {
      const st = query.state.data?.status;
      return st === 'awaiting_payment' || st === 'payment_submitted' ? 5000 : false;
    },
  });

  // Sync selected order ID in URL so page refresh keeps the QR & payment screen open
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (selectedOrderId) next.set('order', selectedOrderId);
    else next.delete('order');
    setSearchParams(next, { replace: true });
  }, [selectedOrderId]);

  // 1-second ticker for the 60-minute payment validity window
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const paymentRemainingMs = detail?.created_at
    ? Math.max(0, new Date(detail.created_at).getTime() + 60 * 60 * 1000 - nowMs)
    : 0;
  const paymentExpired = Boolean(detail && detail.total_payable_paise > 0 && paymentRemainingMs <= 0);
  const remainingMins = Math.floor(paymentRemainingMs / 60000);
  const remainingSecs = Math.floor((paymentRemainingMs % 60000) / 1000);

  const handleCheckPaymentStatus = async () => {
    if (!selectedOrderId) return;
    setCheckingStatus(true);
    try {
      await Promise.all([refetchDetail(), refetch()]);
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCopyUpi = (upiId: string) => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) return;
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('upi_reference', upiRef.trim() || `ISSUE-${detail?.order_number || Date.now()}`);
      fd.append('amount_rupees', amountRupees || String((detail?.total_payable_paise ?? 0) / 100));
      fd.append('payment_date', payDate);
      fd.append('notes', payNotes.trim() || 'Buyer reported payment completed but not yet auto-confirmed.');
      if (screenshot) fd.append('screenshot', screenshot);

      await apiRequest(`/orders/${selectedOrderId}/payment-submissions`, {
        method: 'POST',
        body: fd,
      });
      setSuccessMsg('Payment issue reported with your screenshot! Our team will verify and confirm it shortly.');
      setUpiRef('');
      setPayNotes('');
      setScreenshot(null);
      setShowIssueForm(false);
      refetch();
      refetchDetail();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (id: string) => {
    await apiRequest(`/orders/${id}/complete`, { method: 'POST' });
    refetch();
    refetchDetail();
  };

  const handleCancel = async (id: string) => {
    if (!window.confirm('Cancel this order?')) return;
    await apiRequest(`/orders/${id}/cancel`, { method: 'POST' });
    refetch();
    refetchDetail();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">
            {role === 'buyer' ? 'My Purchases' : role === 'seller' ? 'My Sales' : 'Orders & Payments'}
          </h1>
          <p className="text-sm text-[#5A6660]">Track UPI payment verification, order fulfilment, and seller payouts.</p>
        </div>
        <div className="flex gap-1.5 text-xs">
          {([
            { id: 'all', label: 'All Orders' },
            { id: 'buyer', label: 'Purchases' },
            { id: 'seller', label: 'Sales' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setRole(t.id)}
              className={`px-3.5 py-2 rounded-xl font-medium ${
                role === t.id ? 'bg-[#1B4332] text-white' : 'bg-white border border-[#DCE3DF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#5A6660]">Loading orders...</div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders found"
          description="Accepted offers, direct purchases, and free item requests will appear here with payment and payout tracking."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Orders List */}
          <div className="lg:col-span-5 space-y-3">
            {orders.map((o: any) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelectedOrderId(o.id);
                  setAmountRupees(String((o.total_payable_paise ?? 0) / 100));
                  setError('');
                  setSuccessMsg('');
                }}
                className={`w-full text-left bg-white rounded-2xl border p-4 transition ${
                  selectedOrderId === o.id ? 'border-[#1B4332] ring-1 ring-[#1B4332]' : 'border-[#E3E8E5] hover:border-[#2D6A4F]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-mono font-semibold text-[#5A6660]">{o.order_number}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-[#F2F7F4] text-[#1B4332]">
                    {String(o.status).replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="font-semibold text-sm text-[#1C2420] truncate">{o.item_title}</p>
                <div className="mt-2 flex items-center justify-between text-xs text-[#5A6660]">
                  <span>{formatPaise(o.total_payable_paise)}{o.is_free_order ? ' (Free + ₹50 fee)' : ''}</span>
                  <span>{o.buyer_id === user?.id ? `Seller: ${o.seller_name}` : `Buyer: ${o.buyer_name}`}</span>
                </div>
                {o.payout_status && (
                  <p className="mt-1 text-[11px] text-[#2D6A4F] font-medium">
                    Seller payout: <span className="capitalize">{o.payout_status}</span>
                  </p>
                )}
              </button>
            ))}
          </div>

          {/* Order Detail & Manual UPI Payment Panel */}
          <div className="lg:col-span-7">
            {!detail ? (
              <div className="bg-white rounded-2xl border border-[#E3E8E5] p-10 text-center text-sm text-[#5A6660]">
                Select an order to view UPI payment instructions, submit payment proof, or check payout status.
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#E3E8E5] p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EEF2F0]">
                  <div>
                    <span className="text-xs font-mono text-[#5A6660]">{detail.order_number}</span>
                    <h2 className="text-lg font-bold text-[#1C2420]">{detail.item_title}</h2>
                    <p className="text-xs text-[#5A6660]">
                      Qty: {detail.quantity} {detail.measurement_unit} • Created {formatRelativeDate(detail.created_at)}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold capitalize bg-[#E6F0EB] text-[#1B4332]">
                    {String(detail.status).replace(/_/g, ' ')}
                  </span>
                </div>

                {/* Financial Breakdown */}
                <div className="bg-[#F7F8F5] rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#5A6660]">Agreed Item Price</span>
                    <span className="font-medium">{detail.is_free_order ? 'Free' : formatPaise(detail.agreed_price_paise)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5A6660]">Platform Fee</span>
                    <span className="font-medium">{formatPaise(detail.platform_fee_paise)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E3E8E5] font-bold text-base text-[#1B4332]">
                    <span>Total Payable</span>
                    <span>{formatPaise(detail.total_payable_paise)}</span>
                  </div>
                </div>

                {/* Payment Done Banner */}
                {(detail.status === 'payment_confirmed' || detail.status === 'completed') && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-bold text-emerald-900">Payment Done — Confirmed</p>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        {detail.seller_id === user?.id
                          ? 'Buyer payment is confirmed. Your payout will arrive within 3 hours (max 24 hours).'
                          : 'Your payment is confirmed. Seller payout will arrive within 3 hours (max 24 hours).'}
                      </p>
                    </div>
                  </div>
                )}

                {/* UPI Payment Section for Buyer */}
                {detail.total_payable_paise > 0 && detail.buyer_id === user?.id && (detail.status === 'awaiting_payment' || detail.status === 'payment_rejected') && (
                  <div className="border border-[#DCE5DF] rounded-2xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-base text-[#1C2420]">UPI Payment &amp; QR</h3>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            paymentExpired ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {paymentExpired
                            ? 'Payment window expired (60 min)'
                            : `Valid for ${String(remainingMins).padStart(2, '0')}:${String(remainingSecs).padStart(2, '0')}`}
                        </span>
                        <button
                          type="button"
                          onClick={handleCheckPaymentStatus}
                          disabled={checkingStatus}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#DCE3DF] bg-white text-xs font-semibold text-[#1B4332] hover:bg-[#F2F7F4]"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
                          Check Status
                        </button>
                      </div>
                    </div>
                    {!detail.payment_config?.configured ? (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          UPI payment details are being updated by our team. Please check back shortly.
                        </span>
                      </div>
                    ) : (
                      <div className="bg-[#F2F7F4] rounded-xl p-4 space-y-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-[#5A6660]">Pay to ({detail.payment_config.upi_display_name || 'THAROO'})</p>
                            <p className="font-mono font-bold text-[#1B4332]">{detail.payment_config.upi_id}</p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyUpi(detail.payment_config.upi_id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCE3DF] text-xs font-semibold"
                            >
                              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              {copied ? 'Copied' : 'Copy UPI ID'}
                            </button>
                          </div>
                        </div>
                        <img
                          src={
                            detail.payment_config.payment_qr_url
                              ? mediaUrl(detail.payment_config.payment_qr_url)
                              : `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                                  `upi://pay?pa=${detail.payment_config.upi_id}&pn=${detail.payment_config.upi_display_name || 'THAROO'}&am=${(detail.total_payable_paise / 100).toFixed(2)}&cu=INR&tn=${detail.order_number}`
                                )}`
                          }
                          alt="UPI QR Code"
                          className="w-44 h-44 object-contain bg-white p-2 rounded-xl border border-[#DCE3DF]"
                        />
                        {detail.payment_config.payment_instructions && (
                          <p className="text-xs text-[#3C4942]">{detail.payment_config.payment_instructions}</p>
                        )}
                      </div>
                    )}

                    {/* Report a Payment Issue (Paid, not confirmed?) */}
                    <div className="pt-2 border-t border-[#E3E8E5] space-y-3">
                      {error && <p className="text-xs text-red-600">{error}</p>}
                      {successMsg && <p className="text-xs text-emerald-700 font-medium">{successMsg}</p>}

                      {!showIssueForm ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-[#5A6660]">
                            Already paid via UPI and status didn&apos;t update?
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowIssueForm(true)}
                            className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100"
                          >
                            Report a Payment Issue
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handlePaymentSubmit} className="space-y-3 bg-[#F7F8F5] rounded-xl p-4 border border-[#DCE5DF]">
                          <div className="flex items-center justify-between">
                            <h4 className="font-semibold text-sm text-[#1C2420]">Report a Payment Issue</h4>
                            <button
                              type="button"
                              onClick={() => setShowIssueForm(false)}
                              className="text-xs text-[#5A6660] hover:text-[#1C2420]"
                            >
                              Cancel
                            </button>
                          </div>
                          <p className="text-xs text-[#5A6660]">
                            Upload a live screenshot of your completed UPI payment screen so we can verify and mark it done.
                          </p>
                          <div>
                            <label className="block text-xs font-medium text-[#3C4942] mb-1">
                              Payment Screenshot *
                            </label>
                            <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[#DCE3DF] bg-white text-xs cursor-pointer hover:bg-[#F2F7F4]">
                              <Upload className="w-4 h-4 text-[#1B4332]" />
                              <span className="truncate">
                                {screenshot ? screenshot.name : 'Upload or capture payment screenshot'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                required
                                onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                                className="hidden"
                              />
                            </label>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#3C4942] mb-1">
                              Note (optional)
                            </label>
                            <input
                              type="text"
                              value={payNotes}
                              onChange={(e) => setPayNotes(e.target.value)}
                              placeholder="e.g. Paid via GPay, amount debited"
                              className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] bg-white text-sm"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={submitting || !screenshot}
                            className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829] disabled:opacity-50"
                          >
                            {submitting ? 'Submitting...' : 'Submit Payment Issue'}
                          </button>
                        </form>
                      )}
                    </div>

                    {/* Payment Info, Payout & Privacy Policy */}
                    <div className="rounded-xl bg-[#F7F8F5] border border-[#E3E8E5] p-3.5 text-[11px] text-[#5A6660] space-y-1.5 leading-relaxed">
                      <p className="font-semibold text-[#1C2420]">Payment Info &amp; Policy</p>
                      <p>• Scan the UPI QR code above to pay the exact order amount within the 60-minute window.</p>
                      <p>• Payments are confirmed automatically. Once confirmed, seller payouts arrive within <strong>3 hours (max 24 hours)</strong>.</p>
                      <p>• Free listings carry a flat <strong>₹50 platform fee</strong>; paid listings include standard platform fee.</p>
                      <p>
                        • By paying, you agree to our{' '}
                        <a href="/privacy" className="underline text-[#1B4332] font-medium">Privacy Policy</a> and{' '}
                        <a href="/terms" className="underline text-[#1B4332] font-medium">Terms &amp; Conditions</a>. Payment details are used strictly for order verification and payout settlement.
                      </p>
                    </div>
                  </div>
                )}

                {/* Payment Submissions History */}
                {detail.payment_submissions?.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm">Payment Proof Submissions</h3>
                    {detail.payment_submissions.map((ps: any) => (
                      <div key={ps.id} className="p-3.5 rounded-xl border border-[#E3E8E5] text-xs flex flex-wrap justify-between gap-2">
                        <div>
                          <p className="font-mono font-semibold">UTR: {ps.upi_reference}</p>
                          <p className="text-[#5A6660]">
                            Amount: {formatPaise(ps.amount_paise)} • Date: {ps.payment_date}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full font-semibold capitalize bg-[#F2F7F4] text-[#1B4332] self-start">
                          {ps.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Seller Payout Status */}
                {detail.payout && (
                  <div className="p-4 rounded-xl bg-[#F2F7F4] border border-[#DCE5DF] text-xs space-y-1">
                    <p className="font-semibold text-sm text-[#1B4332]">Seller Payout Record</p>
                    <p>Amount: <strong>{formatPaise(detail.payout.payout_amount_paise)}</strong></p>
                    <p>Status: <strong className="capitalize">{detail.payout.status}</strong></p>
                    {detail.payout.transaction_reference && <p>Reference: <span className="font-mono">{detail.payout.transaction_reference}</span></p>}
                  </div>
                )}

                {/* Order Actions */}
                <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#EEF2F0]">
                  {detail.buyer_id === user?.id && detail.status === 'payment_confirmed' && (
                    <button
                      type="button"
                      onClick={() => handleComplete(detail.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Confirm Item Received &amp; Complete Order
                    </button>
                  )}
                  {['awaiting_payment', 'payment_rejected'].includes(detail.status) && (
                    <button
                      type="button"
                      onClick={() => handleCancel(detail.id)}
                      className="px-4 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold"
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
