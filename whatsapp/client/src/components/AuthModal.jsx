import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  ArrowRight,
  RefreshCw,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  AtSign
} from 'lucide-react';
import {
  detectIdentifierType,
  normalizePhoneDisplay,
  sanitizeUsernameInput,
  validateInstagramUsername,
  checkUsernameOnServer,
  lookupAccountOnServer,
  isAddressComplete
} from '../lib/usernameValidator';

export default function AuthModal({ isOpen, onClose, onAuthSuccess, initialTab = 'login' }) {
  const [step, setStep] = useState(initialTab === 'signup' ? 'profile' : 'identifier');
  const [identifier, setIdentifier] = useState('');
  const [isNewUser, setIsNewUser] = useState(initialTab === 'signup');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');
  const [resolvedEmail, setResolvedEmail] = useState('');
  const [userCheck, setUserCheck] = useState({ checking: false, valid: false, available: false, reason: '', suggestions: [] });
  const [address, setAddress] = useState({ line1: '', city: '', state: '', postalCode: '', country: 'India' });
  const [addressSkipped, setAddressSkipped] = useState(false);

  const [otp, setOtp] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [requirePhoneOtp, setRequirePhoneOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (step !== 'profile' || !username) {
      setUserCheck({ checking: false, valid: false, available: false, reason: '', suggestions: [] });
      return;
    }
    const local = validateInstagramUsername(username);
    if (!local.valid) {
      setUserCheck({ checking: false, valid: false, available: false, reason: local.reason, suggestions: [] });
      return;
    }
    setUserCheck((p) => ({ ...p, checking: true, reason: '' }));
    let cancelled = false;
    const t = setTimeout(async () => {
      const res = await checkUsernameOnServer(username);
      if (!cancelled) {
        setUserCheck({
          checking: false,
          valid: res.valid,
          available: res.available,
          reason: res.reason || '',
          suggestions: res.suggestions || []
        });
      }
    }, 320);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [username, step]);

  if (!isOpen) return null;

  const dispatchOtp = async ({ ident = identifier, targetEmail = email, targetPhone = phone, targetUsername = username, newUser = isNewUser, skipped = addressSkipped } = {}) => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: ident.trim(),
          email: targetEmail.trim().toLowerCase(),
          phone: targetPhone.trim(),
          username: targetUsername.trim().toLowerCase(),
          isNewUser: Boolean(newUser)
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to send verification code.');
      if (data.email) setResolvedEmail(data.email);
      setRequirePhoneOtp(Boolean(data.requirePhoneOtp));
      setPhoneOtp('');
      setAddressSkipped(skipped);
      setStep('otp');
      setMessage(data.message || `Verification code sent to ${data.maskedEmail || targetEmail}`);
      setResendCooldown(Number(data.cooldownSeconds) || 60);
    } catch (err) {
      setError(err.message || 'Error sending verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleIdentifierSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const raw = identifier.trim();
    const idType = detectIdentifierType(raw);
    if (idType === 'empty' || idType === 'invalid' || idType === 'invalid_email') {
      setError('Enter a valid email address or phone number.');
      return;
    }
    setLoading(true);
    const lookup = await lookupAccountOnServer(raw);
    setLoading(false);
    if (lookup.error) {
      setError(lookup.error);
      return;
    }
    if (lookup.supported && lookup.exists) {
      setIsNewUser(false);
      if (idType === 'email') setEmail(raw.toLowerCase());
      if (idType === 'phone') setPhone(normalizePhoneDisplay(raw));
      await dispatchOtp({
        ident: raw,
        targetEmail: idType === 'email' ? raw.toLowerCase() : '',
        targetPhone: idType === 'phone' ? normalizePhoneDisplay(raw) : '',
        newUser: false
      });
      return;
    }
    setIsNewUser(true);
    if (idType === 'email') setEmail(raw.toLowerCase());
    if (idType === 'phone') setPhone(normalizePhoneDisplay(raw));
    setStep('profile');
  };

  const handleProfileNext = async (e) => {
    e.preventDefault();
    setError(null);
    if (detectIdentifierType(email) !== 'email') {
      setError('Please enter a valid email address.');
      return;
    }
    if (detectIdentifierType(phone) !== 'phone') {
      setError('Please enter a valid phone number.');
      return;
    }
    setLoading(true);
    const [emailLookup, phoneLookup, check] = await Promise.all([
      lookupAccountOnServer(email.trim().toLowerCase()),
      lookupAccountOnServer(normalizePhoneDisplay(phone)),
      checkUsernameOnServer(username)
    ]);
    setLoading(false);
    if (emailLookup.supported && emailLookup.exists) {
      setError('An account already exists with this email. Second accounts are not allowed — sign in instead.');
      return;
    }
    if (phoneLookup.supported && phoneLookup.exists) {
      setError('This phone number is already linked to another account. Second accounts are not allowed.');
      return;
    }
    setUserCheck({ checking: false, valid: check.valid, available: check.available, reason: check.reason || '', suggestions: check.suggestions || [] });
    if (!check.valid || !check.available) {
      setError(check.reason || 'Choose an available username.');
      return;
    }
    setUsername(check.username);
    setPhone(normalizePhoneDisplay(phone));
    setStep('address');
  };

  const handleAddressAction = async (skip) => {
    setError(null);
    if (!skip && !isAddressComplete(address)) {
      setError('Fill street, city, and PIN code — or click Skip for now.');
      return;
    }
    await dispatchOtp({
      ident: email.trim().toLowerCase(),
      targetEmail: email.trim().toLowerCase(),
      targetPhone: normalizePhoneDisplay(phone),
      targetUsername: username.trim().toLowerCase(),
      newUser: isNewUser,
      skipped: skip
    });
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otp || otp.trim().length < 6) {
      setError('Please enter the 6-digit email verification code.');
      return;
    }
    if (requirePhoneOtp && phoneOtp.trim().length < 6) {
      setError('Please enter the 6-digit WhatsApp code sent by Whape.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetEmail = (resolvedEmail || email).trim().toLowerCase();
      const res = await api('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          email: targetEmail,
          phone: phone ? normalizePhoneDisplay(phone) : '',
          username: username.trim().toLowerCase(),
          address: addressSkipped ? {} : address,
          skipAddress: addressSkipped,
          otp: otp.trim(),
          phoneOtp: phoneOtp.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Verification failed.');
      if (data.token) {
        try {
          localStorage.setItem('wh_token', data.token);
          sessionStorage.setItem('wh_token', data.token);
        } catch { }
      }
      onAuthSuccess(data.user, data.token);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to verify OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setStep('identifier');
    setOtp('');
    setError(null);
    setMessage(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171614]/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleReset();
      }}
    >
      <div className="bg-white border border-[#EAE8E1] rounded-2xl w-full max-w-[420px] p-7 relative shadow-2xl">
        <button
          onClick={handleReset}
          className="absolute top-5 right-5 text-[#7D7A72] hover:text-[#171614] w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
        >
          ✕
        </button>

        <div className="text-xl font-bold tracking-tight text-[#171614] mb-1">
          {step === 'identifier' && 'Welcome Back'}
          {step === 'profile' && 'Create your account'}
          {step === 'address' && 'Billing address'}
          {step === 'otp' && 'Enter verification code'}
        </div>
        <p className="text-[12.5px] text-[#66635B] mb-5">
          {step === 'identifier' && 'Sign in with email or phone number'}
          {step === 'profile' && 'Add your email, phone number, and username'}
          {step === 'address' && 'Optional now — required before payment if you upgrade'}
          {step === 'otp' && 'Check your email or WhatsApp for the 6-digit code'}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && step === 'otp' && (
          <div className="mb-4 p-3 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-xs text-[#128C4A]">
            {message}
          </div>
        )}

        {step === 'identifier' && (
          <form onSubmit={handleIdentifierSubmit} className="space-y-4">
            <div>
              <label className="font-mono text-[11px] text-[#66635B] block mb-1.5 uppercase tracking-wider">
                Email or Phone Number
              </label>
              <input
                type="text"
                required
                autoFocus
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@company.com or +91 98765 43210"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D9D6CE] rounded-xl text-[#171614] text-sm outline-none focus:border-[#171614]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <><span>Continue</span><ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
        )}

        {step === 'profile' && (
          <form onSubmit={handleProfileNext} className="space-y-3.5">
            <div>
              <label className="font-mono text-[11px] text-[#66635B] block mb-1 uppercase">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl text-sm outline-none focus:border-[#171614]"
              />
            </div>
            <div>
              <label className="font-mono text-[11px] text-[#66635B] block mb-1 uppercase">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl text-sm font-mono outline-none focus:border-[#171614]"
              />
            </div>
            <div>
              <label className="font-mono text-[11px] text-[#66635B] block mb-1 uppercase">Username</label>
              <div className="relative">
                <AtSign className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(sanitizeUsernameInput(e.target.value))}
                  placeholder="your_username"
                  className="w-full pl-8 pr-8 py-2.5 border border-[#D9D6CE] rounded-xl text-sm font-mono outline-none focus:border-[#171614]"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {userCheck.checking && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A968C]" />}
                  {!userCheck.checking && username && userCheck.available && <CheckCircle2 className="w-3.5 h-3.5 text-[#128C4A]" />}
                </div>
              </div>
              {username && !userCheck.checking && userCheck.available && (
                <p className="text-[11px] text-[#128C4A] mt-1">@{username} is available</p>
              )}
              {username && !userCheck.checking && !userCheck.available && userCheck.reason && (
                <div className="mt-1 space-y-1">
                  <p className="text-[11px] text-red-600">{userCheck.reason}</p>
                  {userCheck.suggestions.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap">
                      {userCheck.suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setUsername(s)}
                          className="px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[11px] font-mono text-[#171614] cursor-pointer"
                        >
                          @{s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || userCheck.checking || (Boolean(username) && !userCheck.available)}
              className="w-full py-3 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {step === 'address' && (
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Street / Building / Area"
              value={address.line1}
              onChange={(e) => setAddress({ ...address, line1: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl text-sm outline-none focus:border-[#171614]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="City"
                value={address.city}
                onChange={(e) => setAddress({ ...address, city: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl text-sm outline-none focus:border-[#171614]"
              />
              <input
                type="text"
                placeholder="State"
                value={address.state}
                onChange={(e) => setAddress({ ...address, state: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl text-sm outline-none focus:border-[#171614]"
              />
            </div>
            <input
              type="text"
              placeholder="PIN / Postal Code"
              value={address.postalCode}
              onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl text-sm font-mono outline-none focus:border-[#171614]"
            />

            <button
              type="button"
              disabled={loading}
              onClick={() => handleAddressAction(false)}
              className="w-full py-3 rounded-xl bg-[#171614] text-white font-medium text-sm cursor-pointer"
            >
              {loading ? 'Sending code...' : 'Save Address & Send Code'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleAddressAction(true)}
              className="w-full py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614] text-xs font-medium cursor-pointer"
            >
              Skip for now
            </button>
          </div>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <input
              type="text"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="Email code"
              className="w-full py-3 bg-white border border-[#D9D6CE] rounded-xl text-[#171614] text-xl font-mono text-center tracking-[8px] outline-none focus:border-[#171614]"
              autoFocus
            />

            {requirePhoneOtp && (
              <input
                type="text"
                required
                maxLength={6}
                value={phoneOtp}
                onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="WhatsApp code"
                className="w-full py-3 bg-[#EDF9F2]/40 border border-[#CBEFD9] rounded-xl text-[#171614] text-xl font-mono text-center tracking-[8px] outline-none focus:border-[#128C4A]"
              />
            )}

            <button
              type="submit"
              disabled={loading || otp.length < 6 || (requirePhoneOtp && phoneOtp.length < 6)}
              className="w-full py-3 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>{loading ? 'Verifying...' : 'Verify & Sign in'}</span>
            </button>

            <div className="flex items-center justify-between text-xs font-mono text-[#7D7A72]">
              <button
                type="button"
                onClick={() => { setStep('identifier'); setOtp(''); setError(null); }}
                className="hover:text-[#171614] flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => dispatchOtp()}
                disabled={resendCooldown > 0 || loading}
                className="hover:text-[#171614] disabled:opacity-40 cursor-pointer"
              >
                {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
