import React, { useState, useEffect, useRef } from 'react';
import { X, Mail, AlertCircle, CheckCircle, ArrowRight, RotateCw } from 'lucide-react';
import { QRWallaLogo } from './Navbar';

export default function AuthModal({
  isOpen,
  onClose,
  onAuthSuccess,
}) {
  const [otpStep, setOtpStep] = useState('email'); // 'email' | 'verify'
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(0);
  const otpInputRefs = useRef([]);

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Countdown timer for OTP resend
  useEffect(() => {
    let interval = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [resendTimer]);

  if (!isOpen) return null;

  // Resolve effective OTP base API URL (Render or Next.js API)
  const getOtpApiBase = () => {
    const renderUrl = import.meta.env.VITE_RENDER_OTP_API_URL;
    if (renderUrl && renderUrl.trim()) return renderUrl.replace(/\/$/, '');

    // In local development, call the local Next.js API server on port 3000
    if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      return 'http://localhost:3000';
    }

    const portfolioUrl = import.meta.env.VITE_PORTFOLIO_API_URL;
    if (portfolioUrl && portfolioUrl.trim()) {
      return portfolioUrl.replace(/\/api\/analytics\/visit$/, '');
    }
    return 'https://www.5araang.in';
  };

  const handleSendOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const baseUrl = getOtpApiBase();
      const res = await fetch(`${baseUrl}/api/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
        signal: AbortSignal.timeout(10000),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not send verification code. Please try again.');
      }

      setOtpStep('verify');
      setResendTimer(60);
      setSuccessMsg(data.message || `Verification code sent to ${cleanEmail}`);
      if (data.devHint) {
        setSuccessMsg(`${data.message || 'Code sent!'} (${data.devHint})`);
      }
      setTimeout(() => {
        if (otpInputRefs.current[0]) otpInputRefs.current[0].focus();
      }, 150);
    } catch (err) {
      console.warn('API send failed:', err);
      setErrorMsg(err.message || 'Failed to send verification code. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e, directOtp = null) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const cleanEmail = email.trim().toLowerCase();
    const code = directOtp || otpDigits.join('').trim();

    if (code.length < 6) {
      setErrorMsg('Please enter the complete 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const baseUrl = getOtpApiBase();
      const res = await fetch(`${baseUrl}/api/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: code }),
        signal: AbortSignal.timeout(10000),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.user) {
        throw new Error(data?.error || 'Invalid or expired verification code.');
      }

      const verifiedUser = data.user;

      // Update local storage user session
      try {
        localStorage.setItem('DICODE_USER_SESSION', JSON.stringify(verifiedUser));
      } catch {}

      setSuccessMsg('Email verified successfully! Signing you in...');
      setTimeout(() => {
        if (onAuthSuccess) onAuthSuccess(verifiedUser);
        onClose();
      }, 400);
    } catch (err) {
      console.warn('API verify failed:', err);
      setErrorMsg(err.message || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpDigitChange = (index, value) => {
    const val = value.replace(/\D/g, '');
    // Handle pasting 6 digits at once
    if (val.length > 1) {
      const digits = val.slice(0, 6).split('');
      const newOtp = [...otpDigits];
      digits.forEach((d, i) => {
        if (i < 6) newOtp[i] = d;
      });
      setOtpDigits(newOtp);
      const focusIndex = Math.min(digits.length, 5);
      if (otpInputRefs.current[focusIndex]) otpInputRefs.current[focusIndex].focus();
      if (digits.length === 6) {
        handleVerifyOtp(null, digits.join(''));
      }
      return;
    }

    const newOtp = [...otpDigits];
    newOtp[index] = val ? val[val.length - 1] : '';
    setOtpDigits(newOtp);

    // Auto-advance to next input
    if (val && index < 5 && otpInputRefs.current[index + 1]) {
      otpInputRefs.current[index + 1].focus();
    }

    // Auto-verify when all 6 digits are entered
    const completeCode = newOtp.join('');
    if (completeCode.length === 6 && !newOtp.includes('')) {
      handleVerifyOtp(null, completeCode);
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      if (otpInputRefs.current[index - 1]) otpInputRefs.current[index - 1].focus();
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.78)',
      backdropFilter: 'blur(5px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '16px',
      zIndex: 100,
    }}>
      <div
        className="surface-card auth-modal-card"
        style={{
          maxWidth: '380px',
          width: '100%',
          padding: '26px 24px',
          position: 'relative',
          borderRadius: '14px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.7)',
          border: '1px solid #27272A',
          backgroundColor: '#0E0E12',
        }}
      >
        <button
          onClick={onClose}
          type="button"
          aria-label="Close dialog"
          style={{
            position: 'absolute',
            top: '14px',
            right: '14px',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={16} />
        </button>

        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <QRWallaLogo size={22} />
            <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#FAFAFA', letterSpacing: '-0.01em' }}>
              QRWALLA
            </span>
          </div>

          <h2 style={{ fontSize: '17px', fontWeight: 700, color: '#FAFAFA', margin: '0 0 6px 0', letterSpacing: '-0.01em' }}>
            {otpStep === 'verify' ? 'Check your inbox' : 'Sign in to QRWALLA'}
          </h2>

          <p style={{ fontSize: '12px', color: '#A1A1AA', lineHeight: 1.45, margin: 0 }}>
            {otpStep === 'verify' ? (
              <span>
                Enter the 6-digit code sent to <strong style={{ color: '#FAFAFA' }}>{email}</strong>
              </span>
            ) : (
              'Enter your email to receive an instant 6-digit verification code.'
            )}
          </p>
        </div>

        {/* STEP 1: ENTER EMAIL */}
        {otpStep === 'email' ? (
          <form onSubmit={handleSendOtp}>
            <div style={{ marginBottom: '16px' }}>
              <label className="input-label" style={{ fontSize: '10px', marginBottom: '6px', color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                Email address
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Mail size={14} color="#71717A" style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }} />
                <input
                  type="email"
                  className="text-input has-icon-left"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    paddingLeft: '38px',
                    height: '42px',
                    backgroundColor: '#16161C',
                    borderColor: '#27272A',
                    color: '#FAFAFA',
                    fontSize: '13px',
                    borderRadius: '8px',
                    width: '100%',
                    boxSizing: 'border-box',
                  }}
                  autoFocus
                  required
                />
              </div>
            </div>

            {errorMsg && (
              <div style={{
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: '#EF4444',
                fontSize: '11.5px',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}>
                <AlertCircle size={14} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div style={{
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                border: '1px solid rgba(34, 197, 94, 0.28)',
                color: '#22C55E',
                fontSize: '11.5px',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}>
                <CheckCircle size={14} style={{ flexShrink: 0 }} />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{
                width: '100%',
                minHeight: '40px',
                fontSize: '13px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                borderRadius: '8px',
              }}
            >
              {loading ? (
                <>
                  <RotateCw size={14} className="spin" />
                  <span>Sending code...</span>
                </>
              ) : (
                <>
                  <span>Send 6-Digit Code</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>
        ) : (
          /* STEP 2: VERIFY 6-DIGIT OTP */
          <form onSubmit={(e) => handleVerifyOtp(e)}>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <label className="input-label" style={{ fontSize: '10px', margin: 0, color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                  Enter 6-Digit Code
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('email');
                    setOtpDigits(['', '', '', '', '', '']);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#22C55E',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Change Email
                </button>
              </div>

              {/* 6 Individual Digit Input Boxes */}
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'space-between', marginBottom: '12px' }}>
                {otpDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => (otpInputRefs.current[i] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    style={{
                      width: '44px',
                      height: '48px',
                      textAlign: 'center',
                      fontSize: '20px',
                      fontWeight: 700,
                      fontFamily: 'monospace',
                      borderRadius: '8px',
                      backgroundColor: '#16161C',
                      border: digit ? '1px solid #22C55E' : '1px solid #27272A',
                      color: '#FAFAFA',
                      outline: 'none',
                      boxShadow: digit ? '0 0 0 1px #22C55E' : 'none',
                      transition: 'all 0.15s ease',
                      boxSizing: 'border-box',
                    }}
                  />
                ))}
              </div>

              {/* Resend Timer / Action */}
              <div style={{ textAlign: 'center', marginTop: '8px' }}>
                {resendTimer > 0 ? (
                  <span style={{ fontSize: '11px', color: '#71717A' }}>
                    Resend code in <strong style={{ color: '#FAFAFA' }}>{resendTimer}s</strong>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#22C55E',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '2px 6px',
                    }}
                  >
                    Resend 6-Digit Code
                  </button>
                )}
              </div>
            </div>

            {errorMsg && (
              <div style={{
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: '#EF4444',
                fontSize: '11.5px',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}>
                <AlertCircle size={14} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div style={{
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                border: '1px solid rgba(34, 197, 94, 0.28)',
                color: '#22C55E',
                fontSize: '11.5px',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}>
                <CheckCircle size={14} style={{ flexShrink: 0 }} />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otpDigits.join('').length < 6}
              className="btn-primary"
              style={{
                width: '100%',
                minHeight: '40px',
                fontSize: '13px',
                fontWeight: 600,
                borderRadius: '8px',
              }}
            >
              {loading ? 'Verifying...' : 'Verify Code & Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
