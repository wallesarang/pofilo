import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Lock,
  ExternalLink,
  CreditCard
} from 'lucide-react';
import { API_BASE } from '../api';

function loadRazorpayCheckoutScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export default function HostedPayPage({ orderId }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!orderId) {
      setError('Invalid payment link.');
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/pay/order/${encodeURIComponent(orderId)}`);
      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        setError(data.error || 'Payment order not found or expired.');
      } else {
        setOrder(data.order);
        setError('');
      }
    } catch {
      setError('Could not connect to payment server. Please refresh.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleOpenCheckout = async () => {
    if (!order || order.status === 'paid' || paying || verifying) return;
    setError('');
    setPaying(true);

    const loaded = await loadRazorpayCheckoutScript();
    if (!loaded || !window.Razorpay) {
      setPaying(false);
      setError('Could not load Razorpay Checkout. Check your internet connection and retry.');
      return;
    }

    const rzp = new window.Razorpay({
      key: order.razorpayKeyId,
      amount: order.amountPaise,
      currency: order.currency || 'INR',
      name: order.businessName || 'Whape Merchant',
      description: `${order.description || 'Order Payment'} (${order.orderId})`,
      order_id: order.razorpayOrderId,
      prefill: {
        name: order.customerName || '',
        contact: order.phone || ''
      },
      notes: {
        whape_order_id: order.orderId
      },
      theme: {
        color: '#128C4A'
      },
      modal: {
        ondismiss: () => {
          setPaying(false);
        }
      },
      handler: async (response) => {
        setPaying(false);
        setVerifying(true);
        try {
          const vRes = await fetch(`${API_BASE}/api/pay/order/${encodeURIComponent(order.orderId)}/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            })
          });
          const vData = await vRes.json();
          if (vRes.ok && vData.success && vData.order) {
            setOrder(vData.order);
            setError('');
          } else {
            setError(vData.error || 'Payment received, verification pending. Refresh in a moment.');
          }
        } catch {
          setError('Network error while confirming payment. Refresh to see updated status.');
        } finally {
          setVerifying(false);
        }
      }
    });

    rzp.on('payment.failed', (resp) => {
      setPaying(false);
      setError(resp?.error?.description || 'Payment failed. Please try again.');
    });

    rzp.open();
  };

  const amountDisplay = order
    ? Number(order.amountINR || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : '0';

  const isPaid = order?.status === 'paid';

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#171614] flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-white border border-[#E6E3DA] rounded-3xl shadow-xl overflow-hidden">
        {/* Top Merchant Banner */}
        <div className="px-6 py-5 bg-[#171614] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-white/60">
              Whape Instant Checkout
            </div>
            <h1 className="text-lg font-semibold tracking-tight truncate mt-0.5">
              {order?.businessName || 'Merchant Checkout'}
            </h1>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-[#128C4A] flex items-center justify-center shrink-0">
            {isPaid ? <CheckCircle2 className="w-5 h-5 text-white" /> : <CreditCard className="w-5 h-5 text-white" />}
          </div>
        </div>

        <div className="p-6 space-y-5">
          {loading ? (
            <div className="py-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#128C4A] mx-auto" />
              <p className="text-xs text-[#7D7A72]">Loading payment details...</p>
            </div>
          ) : !order ? (
            <div className="py-10 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
              <h2 className="text-base font-semibold text-[#171614]">Link Unavailable</h2>
              <p className="text-xs text-[#66635B]">{error || 'This payment order could not be found.'}</p>
            </div>
          ) : (
            <>
              {/* Status Badge & Amount */}
              <div className="text-center space-y-2 py-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                    isPaid
                      ? 'bg-[#EDF9F2] text-[#128C4A] border border-[#CBEFD9]'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                  <span>{isPaid ? 'Payment Confirmed' : 'Awaiting Payment'}</span>
                </span>

                <div className="text-4xl font-bold tracking-tight text-[#171614] font-mono pt-1">
                  ₹{amountDisplay}
                </div>
                <p className="text-xs text-[#66635B]">{order.description}</p>
              </div>

              {/* Order Summary Box */}
              <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE8E1] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-[#EFECE4]">
                  <span className="text-[#7D7A72]">Order ID</span>
                  <span className="font-mono font-semibold text-[#171614]">{order.orderId}</span>
                </div>
                {order.customerName && (
                  <div className="flex items-center justify-between py-1 border-b border-[#EFECE4]">
                    <span className="text-[#7D7A72]">Customer</span>
                    <span className="font-medium text-[#171614]">{order.customerName}</span>
                  </div>
                )}
                {order.razorpayPaymentId && (
                  <div className="flex items-center justify-between py-1 border-b border-[#EFECE4]">
                    <span className="text-[#7D7A72]">Payment ID</span>
                    <span className="font-mono text-[11px] text-[#128C4A] font-semibold">{order.razorpayPaymentId}</span>
                  </div>
                )}
                <div className="flex items-center justify-between py-1">
                  <span className="text-[#7D7A72]">Confirmation</span>
                  <span className="text-[#128C4A] font-medium">Instant WhatsApp Auto-Confirm</span>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {verifying && (
                <div className="p-3.5 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A] flex items-center justify-center gap-2 font-medium">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying payment &amp; sending WhatsApp confirmation...</span>
                </div>
              )}

              {isPaid ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#0F763E] text-center leading-relaxed">
                    <strong>Payment captured!</strong> Your Order ID (<strong>{order.orderId}</strong>) confirmation has been sent automatically to your WhatsApp — <strong>no screenshot needed</strong>.
                  </div>
                  <a
                    href="https://wa.me/"
                    className="w-full py-3 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Return to WhatsApp</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={paying || verifying}
                  onClick={handleOpenCheckout}
                  className="w-full py-3.5 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{paying ? 'Opening Razorpay...' : `Pay ₹${amountDisplay} Securely`}</span>
                </button>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#8E8B82] pt-1">
                <Lock className="w-3 h-3" />
                <span>UPI · GPay · PhonePe · Cards · Secured by Razorpay</span>
              </div>
            </>
          )}
        </div>
      </div>

      <p className="text-[11px] text-[#8E8B82] mt-4">
        Powered by <span className="font-semibold text-[#171614]">Whape</span> · whape.5araang.in
      </p>
    </div>
  );
}
