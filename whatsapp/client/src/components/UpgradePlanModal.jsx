import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  Check,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  MapPin
} from 'lucide-react';
import { isAddressComplete } from '../lib/usernameValidator';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export function UpgradePlanModal({
  isOpen,
  onClose,
  currentPlan,
  initialPlan = 'basic',
  onUpgradeToPro,
  onCancelPlan,
  user
}) {
  const [selectedPlan, setSelectedPlan] = useState(initialPlan === 'pro' ? 'pro' : 'basic');
  const [basicPrice, setBasicPrice] = useState(100);
  const [proPrice, setProPrice] = useState(299);
  const [cancelling, setCancelling] = useState(false);
  const [showConfirmCancel, setShowConfirmCancel] = useState(false);
  const [loadingPay, setLoadingPay] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [payError, setPayError] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // Billing address state: required at payment time if skipped during signup
  const [billingAddress, setBillingAddress] = useState(() => ({
    line1: user?.address?.line1 || '',
    city: user?.address?.city || '',
    state: user?.address?.state || '',
    postalCode: user?.address?.postalCode || '',
    country: user?.address?.country || 'India'
  }));
  const [hasSavedAddress, setHasSavedAddress] = useState(() => isAddressComplete(user?.address));
  const [editingAddress, setEditingAddress] = useState(false);

  const userHeaders = {
    ...(user?.id ? { 'x-user-id': user.id } : {}),
    ...(user?.email ? { 'x-user-email': user.email } : {})
  };

  useEffect(() => {
    if (isOpen) {
      setSelectedPlan(initialPlan === 'pro' ? 'pro' : 'basic');
    }
  }, [isOpen, initialPlan]);

  useEffect(() => {
    if (!isOpen) return;
    api('/api/payments/razorpay/config')
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          if (d.basicPrice) setBasicPrice(d.basicPrice);
          if (d.proPrice) setProPrice(d.proPrice);
        }
      })
      .catch(() => {});
    loadRazorpayScript();

    // Sync latest saved billing address from server account record
    api('/api/user/account', { headers: userHeaders })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        const addr = d?.account?.address;
        if (addr && isAddressComplete(addr)) {
          setBillingAddress({
            line1: addr.line1 || '',
            city: addr.city || '',
            state: addr.state || '',
            postalCode: addr.postalCode || '',
            country: addr.country || 'India'
          });
          setHasSavedAddress(true);
          setEditingAddress(false);
        } else {
          setHasSavedAddress(isAddressComplete(user?.address));
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setShowConfirmCancel(false);
      setPaymentSuccess(false);
      setPayError(null);
      setLoadingPay(false);
      setVerifying(false);
    }
  }, [isOpen]);

  const activePrice = selectedPlan === 'pro' ? proPrice : basicPrice;
  const activeTitle = selectedPlan === 'pro' ? 'Pro' : 'Basic';
  const isAlreadyOnSelected = currentPlan === selectedPlan;
  const isPaid = currentPlan === 'basic' || currentPlan === 'pro';

  const handleAutoPayCheckout = async () => {
    setPayError(null);

    // Require and record billing address before starting payment if skipped earlier
    if (!isAddressComplete(billingAddress)) {
      setEditingAddress(true);
      setPayError('Please enter your billing street address, city, and PIN/postal code before payment.');
      return;
    }

    setLoadingPay(true);

    try {
      // Persist billing address on server + local session before opening Razorpay
      try {
        const addrRes = await api('/api/user/account', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...userHeaders
          },
          body: JSON.stringify({ address: billingAddress })
        });
        if (addrRes.ok) {
          setHasSavedAddress(true);
          setEditingAddress(false);
          try {
            const raw = localStorage.getItem('wh_user') || sessionStorage.getItem('wh_user');
            if (raw) {
              const updated = { ...JSON.parse(raw), address: billingAddress, hasAddress: true, addressSkipped: false };
              localStorage.setItem('wh_user', JSON.stringify(updated));
              sessionStorage.setItem('wh_user', JSON.stringify(updated));
            }
          } catch { }
        }
      } catch { }

      const res = await api('/api/payments/razorpay/create-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...userHeaders
        },
        body: JSON.stringify({
          plan: selectedPlan,
          amount: activePrice,
          billingAddress
        })
      });
      const data = await res.json();

      if (!data.success) {
        setPayError(data.error || 'Failed to start checkout.');
        setLoadingPay(false);
        return;
      }

      const isLoaded = await loadRazorpayScript();
      if (!isLoaded || !window.Razorpay) {
        setPayError('Could not load Razorpay. Please check your connection.');
        setLoadingPay(false);
        return;
      }

      const options = {
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: data.name || 'Whape',
        description: `${activeTitle} Plan — ₹${activePrice}/mo`,
        prefill: { email: user?.email || '', contact: user?.phone || '' },
        theme: { color: '#1A1916' },
        handler: async function (response) {
          setVerifying(true);
          try {
            const verifyRes = await api('/api/payments/razorpay/verify-subscription', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...userHeaders
              },
              body: JSON.stringify({
                plan: selectedPlan,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id,
                razorpay_signature: response.razorpay_signature,
                billingAddress
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyData.success) {
              setPaymentSuccess(true);
              if (onUpgradeToPro) await onUpgradeToPro(selectedPlan);
            } else {
              setPayError(verifyData.error || 'Payment verification failed.');
            }
          } catch {
            setPayError('Network error verifying payment.');
          } finally {
            setVerifying(false);
          }
        },
        modal: {
          ondismiss: function () {
            setLoadingPay(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (resp) {
        setPayError(resp.error?.description || 'Payment was cancelled.');
        setLoadingPay(false);
      });
      rzp.open();
    } catch (err) {
      setPayError(err.message || 'Could not start payment.');
    } finally {
      setLoadingPay(false);
    }
  };

  if (!isOpen) return null;

  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      if (onCancelPlan) {
        const ok = await onCancelPlan();
        if (ok) {
          setShowConfirmCancel(false);
          onClose();
        }
      }
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans text-[#1A1916]">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/45 backdrop-blur-xs"
      />

      <div className="relative bg-white border border-[#E5E5E5] rounded-2xl w-full max-w-[420px] p-6 shadow-2xl z-10 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold tracking-tight text-[#1A1916]">
            {paymentSuccess ? 'Plan Activated' : 'Upgrade Plan'}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8E8B82] hover:text-[#1A1916] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {paymentSuccess ? (
          <div className="py-4 flex flex-col items-center text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#25D366] text-white flex items-center justify-center">
              <Check className="w-7 h-7 stroke-[3]" />
            </div>
            <div className="space-y-1">
              <h4 className="text-lg font-bold text-[#1A1916]">{activeTitle} Plan Active</h4>
              <p className="text-sm text-[#6B6860]">Your new daily limits are live right now.</p>
            </div>
            <button
              onClick={() => {
                setPaymentSuccess(false);
                onClose();
              }}
              className="w-full py-3 rounded-xl bg-[#1A1916] hover:bg-[#2C2B27] text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Simple Plan Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F5F5F5]">
              <button
                type="button"
                onClick={() => setSelectedPlan('basic')}
                className={`py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  selectedPlan === 'basic'
                    ? 'bg-white text-[#1A1916] shadow-xs'
                    : 'text-[#6B6860] hover:text-[#1A1916]'
                }`}
              >
                Basic · ₹{basicPrice}
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlan('pro')}
                className={`py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  selectedPlan === 'pro'
                    ? 'bg-[#1A1916] text-white shadow-xs'
                    : 'text-[#6B6860] hover:text-[#1A1916]'
                }`}
              >
                Pro · ₹{proPrice}
              </button>
            </div>

            {/* Clean Price & Limits */}
            <div className="p-5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] space-y-5">
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight text-[#1A1916]">₹{activePrice}</span>
                  <span className="text-sm text-[#8E8B82]">/ month</span>
                </div>
                {isAlreadyOnSelected && (
                  <span className="text-xs font-medium bg-[#ECFBF3] text-[#0F9B4B] px-2.5 py-1 rounded-full">
                    Active
                  </span>
                )}
              </div>

              <ul className="space-y-3 text-sm text-[#1A1916]">
                <li className="flex items-center justify-between">
                  <span className="text-[#6B6860]">Shared Gateway</span>
                  <span className="font-semibold">
                    {selectedPlan === 'pro' ? '5,000 / day' : '1,000 / day'}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-[#6B6860]">Own WhatsApp</span>
                  <span className="font-semibold text-[#0F9B4B]">
                    {selectedPlan === 'pro' ? 'Unlimited' : '5,000 / day'}
                  </span>
                </li>
              </ul>
            </div>

            {!isAlreadyOnSelected && (
              <div className="p-4 rounded-xl border border-[#EAE8E1] bg-[#FAF9F6] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#171614]">
                    <MapPin className="w-3.5 h-3.5 text-[#128C4A]" />
                    <span>Billing Address</span>
                    {!hasSavedAddress && <span className="text-[10.5px] font-normal text-amber-700">(Required)</span>}
                  </div>
                  {hasSavedAddress && !editingAddress && (
                    <button
                      type="button"
                      onClick={() => setEditingAddress(true)}
                      className="text-[11px] font-medium text-[#66635B] hover:text-[#171614] underline cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                </div>

                {hasSavedAddress && !editingAddress ? (
                  <p className="text-xs text-[#66635B] leading-relaxed">
                    {billingAddress.line1}, {billingAddress.city}
                    {billingAddress.state ? `, ${billingAddress.state}` : ''} — {billingAddress.postalCode}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Street / Building / Area *"
                      value={billingAddress.line1}
                      onChange={(e) => setBillingAddress({ ...billingAddress, line1: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#D9D6CE] text-xs outline-none focus:border-[#171614]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="City *"
                        value={billingAddress.city}
                        onChange={(e) => setBillingAddress({ ...billingAddress, city: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D9D6CE] text-xs outline-none focus:border-[#171614]"
                      />
                      <input
                        type="text"
                        placeholder="State"
                        value={billingAddress.state}
                        onChange={(e) => setBillingAddress({ ...billingAddress, state: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D9D6CE] text-xs outline-none focus:border-[#171614]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="PIN / Postal Code *"
                        value={billingAddress.postalCode}
                        onChange={(e) => setBillingAddress({ ...billingAddress, postalCode: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D9D6CE] text-xs font-mono outline-none focus:border-[#171614]"
                      />
                      <input
                        type="text"
                        placeholder="Country"
                        value={billingAddress.country}
                        onChange={(e) => setBillingAddress({ ...billingAddress, country: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#D9D6CE] text-xs outline-none focus:border-[#171614]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {payError && (
              <div className="py-2.5 px-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {payError}
              </div>
            )}

            {!isAlreadyOnSelected && (
              <button
                onClick={handleAutoPayCheckout}
                disabled={loadingPay || verifying}
                className="w-full py-3.5 rounded-xl bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-70 text-white text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loadingPay || verifying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{verifying ? 'Verifying...' : 'Opening Razorpay...'}</span>
                  </>
                ) : (
                  <span>Continue with {activeTitle} — ₹{activePrice}/mo</span>
                )}
              </button>
            )}

            {isPaid && (
              <div className="pt-1">
                {showConfirmCancel ? (
                  <div className="p-3.5 rounded-xl border border-red-200 bg-red-50/60 space-y-2.5">
                    <p className="text-xs text-red-900">
                      Cancel plan and switch back to Free?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCancelSubscription}
                        disabled={cancelling}
                        className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-lg cursor-pointer"
                      >
                        {cancelling ? 'Cancelling...' : 'Yes, cancel'}
                      </button>
                      <button
                        onClick={() => setShowConfirmCancel(false)}
                        disabled={cancelling}
                        className="px-3 py-1.5 bg-white border border-[#E5E5E5] text-xs text-[#6B6860] rounded-lg cursor-pointer"
                      >
                        Keep plan
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowConfirmCancel(true)}
                    className="w-full text-center text-xs text-[#8E8B82] hover:text-red-600 transition-colors cursor-pointer"
                  >
                    Cancel subscription
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-center gap-1.5 text-xs text-[#8E8B82]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F9B4B]" />
              <span>UPI AutoPay &amp; Cards via Razorpay</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default UpgradePlanModal;
