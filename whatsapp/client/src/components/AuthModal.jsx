import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Mail, ArrowRight, Check, RefreshCw, KeyRound, ArrowLeft } from 'lucide-react';

export default function AuthModal({ isOpen, onClose, onAuthSuccess, initialTab = 'login' }) {
  const [step, setStep] = useState('email'); // 'email' or 'otp'
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  if (!isOpen) return null;

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await api('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send OTP code.');
      }

      setStep('otp');
      setMessage(`Verification code sent to ${email.trim()}`);
      setResendCooldown(30);
    } catch (err) {
      setError(err.message || 'Error sending verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setResending(true);
    setError(null);
    try {
      const res = await api('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to resend code');
      setMessage('A fresh verification code was sent to your email.');
      setResendCooldown(30);
    } catch (err) {
      setError(err.message || 'Error resending code');
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otp || otp.trim().length < 6) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          name: name.trim()
        })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Verification failed. Please check the code.');
      }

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
    setStep('email');
    setOtp('');
    setError(null);
    setMessage(null);
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1916]/60 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleReset();
      }}
    >
      <div className="bg-white border border-[#E5E5E5] rounded-xl w-full max-w-[400px] p-8 sm:p-9 relative shadow-2xl">
        {/* Close Button */}
        <button
          onClick={handleReset}
          className="absolute top-5 right-5 text-[#8E8B82] hover:text-[#1A1916] text-xl font-sans w-7 h-7 flex items-center justify-center rounded hover:bg-[#F5F5F5] transition-colors"
        >
          ✕
        </button>

        {/* Brand */}
        <div className="text-2xl font-bold tracking-tight text-[#1A1916] mb-1">
          Whape
        </div>
        <p className="text-[13px] text-[#6B6860] mb-6">
          {step === 'email' ? 'Sign in or register with email OTP' : 'Enter verification code'}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-600 font-mono">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-4 p-3 rounded-lg bg-[#ECFBF3] border border-[rgba(37,211,102,0.3)] text-xs text-[#0F9B4B] font-mono">
            {message}
          </div>
        )}

        {/* STEP 1: ENTER EMAIL (Passwordless OTP) */}
        {step === 'email' ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="font-mono text-[11px] text-[#6B6860] block mb-1.5 uppercase tracking-wider">
                Work Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5E5E5] rounded-lg text-[#1A1916] text-[14px] outline-none focus:border-[#1A1916] transition-colors"
                autoFocus
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-50 text-white font-medium text-[13.5px] transition-all flex items-center justify-center gap-2 shadow-sm mt-3"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Sending code...</span>
                </>
              ) : (
                <>
                  <span>Send verification code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          /* STEP 2: VERIFY 6-DIGIT OTP */
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] rounded-lg p-3 text-[12.5px] text-[#6B6860] flex items-center justify-between">
              <span className="truncate max-w-[240px] font-medium text-[#1A1916]">{email}</span>
              <button
                type="button"
                onClick={() => { setStep('email'); setError(null); }}
                className="text-[11.5px] text-[#8E8B82] hover:text-[#1A1916] underline underline-offset-2"
              >
                Change
              </button>
            </div>

            <div>
              <label className="font-mono text-[11px] text-[#6B6860] block mb-1.5 uppercase tracking-wider text-center">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                className="w-full py-3 bg-white border border-[#E5E5E5] rounded-lg text-[#1A1916] text-2xl font-mono text-center tracking-[10px] outline-none focus:border-[#1A1916] transition-colors"
                autoFocus
              />
              <p className="font-mono text-[11px] text-[#8E8B82] text-center mt-1.5">
                Check your inbox or spam folder
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full py-3 rounded-lg bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-50 text-white font-medium text-[13.5px] transition-all flex items-center justify-center gap-2 shadow-sm"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Verify & Sign in</span>
                </>
              )}
            </button>

            <div className="pt-2 flex items-center justify-between text-xs font-mono text-[#8E8B82]">
              <button
                type="button"
                onClick={() => { setStep('email'); setOtp(''); setError(null); }}
                className="hover:text-[#1A1916] flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0 || resending}
                className="hover:text-[#1A1916] disabled:opacity-40"
              >
                {resending ? 'Sending...' : resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {/* Modal Footer */}
        <div className="mt-6 pt-4 border-t border-[#E5E5E5] text-center text-[11px] text-[#8E8B82]">
          By continuing you agree to our <a href="#" className="underline underline-offset-2 hover:text-[#1A1916]">Terms</a>.
        </div>
      </div>
    </div>
  );
}
