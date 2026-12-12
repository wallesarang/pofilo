'use client'

import React, { useState, useRef, useEffect } from 'react'
import { ArrowLeft, Loader2, Mail, CheckCircle2, AlertCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'

interface LoginPageProps {
  mode?: 'login' | 'signup'
  onAuthSuccess?: (user: { id: string; email: string; plan: string; name?: string }) => void
  onBack?: () => void
}

export function LoginPage({ mode, onAuthSuccess, onBack }: LoginPageProps) {
  const navigate = useNavigate()

  const handleBack = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    if (typeof onBack === 'function') {
      try {
        onBack()
      } catch (err) {
        console.error('onBack error:', err)
      }
    }
    try {
      window.history.pushState({ tab: 'home' }, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch (_) {}
    try {
      navigate('/')
    } catch (_) {}
    // If not redirected via onBack or router, fallback to direct location
    if (typeof window !== 'undefined' && !onBack) {
      window.location.href = '/'
    }
  }
  const [email, setEmail] = useState('')
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', ''])
  const [step, setStep] = useState<'email' | 'otp'>('email')
  const [loading, setLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Mutex lock to prevent duplicate concurrent submissions (auto-submit + button click)
  const submittingRef = useRef(false)

  // 6 refs for individual digit inputs
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Cooldown countdown effect for rate limiting OTP resends
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => {
      setResendCooldown(prev => Math.max(0, prev - 1))
    }, 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  // Auto-focus first digit on entering OTP step
  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => {
        inputRefs.current[0]?.focus()
      }, 100)
    }
  }, [step])

  // Step 1: Send OTP (with client + server rate-limit cooldown)
  const handleSendOtp = async (e?: React.FormEvent, isResend = false) => {
    if (e) e.preventDefault()
    if (submittingRef.current || loading) return
    if (isResend && resendCooldown > 0) return

    if (!email || !email.includes('@')) {
      setError('Please provide a valid work email.')
      return
    }

    submittingRef.current = true
    setLoading(true)
    setError(null)

    try {
      const res = await api('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        if (res.status === 429 && data.retryAfter) {
          setResendCooldown(Number(data.retryAfter) || 60)
          // If code was already sent recently, still allow user to enter it on OTP screen
          if (step !== 'otp') {
            setStep('otp')
            setSuccessMsg(`Code already sent to ${email.trim()}. Please check your inbox.`)
          }
        }
        setError(data.error || 'Failed to dispatch email. Please check your address.')
        return
      }

      setStep('otp')
      setOtpDigits(['', '', '', '', '', ''])
      setResendCooldown(Number(data.cooldownSeconds) || 60)
      setSuccessMsg(`Verification code sent to ${email.trim()}`)
    } catch (err: any) {
      setError(err?.message || 'Network error sending verification code. Please try again.')
    } finally {
      setLoading(false)
      submittingRef.current = false
    }
  }

  // Handle single digit typing (or multi-digit autofill)
  const handleDigitChange = (index: number, val: string) => {
    setError(null)
    const clean = val.replace(/\D/g, '')

    // If user pasted or browser autofilled multiple digits into a single box
    if (clean.length > 1) {
      const slice = clean.slice(0, 6)
      const nextDigits = [...otpDigits]
      for (let i = 0; i < 6; i++) {
        if (slice[i] !== undefined) nextDigits[i] = slice[i]
      }
      setOtpDigits(nextDigits)
      const focusIdx = Math.min(slice.length, 5)
      inputRefs.current[focusIdx]?.focus()
      if (nextDigits.every(d => d !== '')) {
        submitOtp(nextDigits.join(''))
      }
      return
    }

    const digit = clean.slice(-1)
    const nextDigits = [...otpDigits]
    nextDigits[index] = digit
    setOtpDigits(nextDigits)

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }

    // Auto submit if all 6 filled
    if (digit && index === 5 && nextDigits.every(d => d !== '')) {
      submitOtp(nextDigits.join(''))
    }
  }

  // Handle Backspace and Arrow navigation
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      setError(null)
      if (!otpDigits[index] && index > 0) {
        const nextDigits = [...otpDigits]
        nextDigits[index - 1] = ''
        setOtpDigits(nextDigits)
        inputRefs.current[index - 1]?.focus()
      } else {
        const nextDigits = [...otpDigits]
        nextDigits[index] = ''
        setOtpDigits(nextDigits)
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  // Handle Paste event across all 6 inputs
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    setError(null)
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return

    const nextDigits = [...otpDigits]
    for (let i = 0; i < 6; i++) {
      nextDigits[i] = pasted[i] || ''
    }
    setOtpDigits(nextDigits)

    const focusIdx = Math.min(pasted.length, 5)
    inputRefs.current[focusIdx]?.focus()

    if (pasted.length === 6) {
      submitOtp(pasted)
    }
  }

  // Step 2: Verify OTP (protected by submittingRef mutex against double-submit)
  const submitOtp = async (codeToVerify?: string) => {
    if (submittingRef.current) return
    const fullOtp = (codeToVerify || otpDigits.join('')).replace(/\D/g, '').trim()
    if (fullOtp.length < 6) {
      setError('Please enter all 6 digits.')
      return
    }

    submittingRef.current = true
    setLoading(true)
    setError(null)

    let redirected = false
    try {
      const res = await api('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: fullOtp
        })
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        setError(data.error || 'Invalid verification code. Please try again.')
        setLoading(false)
        submittingRef.current = false
        return
      }

      const verifiedUser = data.user || {
        id: `usr_${Date.now()}`,
        email: email.trim().toLowerCase(),
        plan: 'free'
      }

      try {
        sessionStorage.removeItem('wh_stats')
        sessionStorage.removeItem('wh_keys')
        sessionStorage.removeItem('wh_logs')
        localStorage.setItem('wh_user', JSON.stringify(verifiedUser))
        sessionStorage.setItem('wh_user', JSON.stringify(verifiedUser))
        if (data.token) {
          localStorage.setItem('wh_token', data.token)
          sessionStorage.setItem('wh_token', data.token)
        }
      } catch { }

      if (onAuthSuccess) {
        try {
          onAuthSuccess(verifiedUser, data.token)
        } catch (_) {}
      }

      redirected = true
      if (typeof window !== 'undefined') {
        window.location.href = '/workspace'
      }
    } catch {
      setError('Network connection error. Please verify and try again.')
    } finally {
      if (!redirected) {
        setLoading(false)
        submittingRef.current = false
      }
    }
  }

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault()
    submitOtp()
  }

  return (
    <div className="min-h-screen w-screen bg-white flex flex-col md:flex-row font-sans">
      {/* Left Panel - Hero Visual Asset */}
      <div className="flex-1 relative overflow-hidden hidden md:block min-h-[400px]">
        {/* Back Button */}
        <div className="absolute top-6 left-6 z-30">
          <button
            type="button"
            onClick={handleBack}
            className="w-10 h-10 bg-black/30 hover:bg-black/50 backdrop-blur-md rounded-full flex items-center justify-center transition-all shadow-md group cursor-pointer"
            title="Return to homepage"
          >
            <ArrowLeft className="w-5 h-5 text-white group-hover:-translate-x-0.5 transition-transform" />
          </button>
        </div>

        {/* High Resolution Modern Wallpaper */}
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80"
            alt="Whape Visual Branding"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        </div>

        {/* Bottom Branding */}
        <div className="absolute bottom-8 left-8 right-8 text-white z-10">
          <h2 className="text-2xl font-bold tracking-tight">Whape</h2>
          <p className="text-white/80 text-sm mt-1">
            Direct Developer WhatsApp Gateway &amp; Messaging API
          </p>
        </div>
      </div>

      {/* Right Panel - Form Section */}
      <div className="flex-1 flex items-center justify-center bg-white p-6 sm:p-12 relative min-h-screen">
        {/* Mobile Back Button */}
        <button
          type="button"
          onClick={handleBack}
          className="md:hidden absolute top-6 left-6 z-30 p-2 rounded-full border border-gray-200 text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors cursor-pointer shadow-xs"
          title="Return to homepage"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="w-full max-w-md">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Welcome Back
            </h1>
            <p className="text-gray-500 text-sm mt-1.5">
              Enter your work email to receive a verification code.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Banner */}
          {successMsg && step === 'otp' && (
            <div className="mb-6 p-3.5 rounded-xl bg-[#ECFBF3] border border-[#25D366]/30 text-[#0F9B4B] text-xs space-y-1">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#25D366]" />
                <span>{successMsg}</span>
              </div>
              <p className="text-[11px] text-[#0F9B4B]/80 pl-6">
                Please check your <strong>Inbox</strong> or <strong>Spam / Junk</strong> folder.
              </p>
            </div>
          )}

          {/* Step 1: Email Input */}
          {step === 'email' ? (
            <form onSubmit={handleSendOtp} className="space-y-5">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-gray-700 mb-2">
                  Work Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1A1916] focus:border-[#1A1916] outline-none transition-all text-sm font-sans"
                  />
                  <Mail className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-60 text-white py-3.5 px-4 rounded-xl font-medium transition-all shadow-sm text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending code...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>
            </form>
          ) : (
            /* Step 2: 6 Individual Digits Input Boxes */
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-xs font-mono uppercase tracking-wider text-gray-700">
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    onClick={() => { setStep('email'); setOtpDigits(['', '', '', '', '', '']); setError(null); }}
                    className="text-xs text-gray-600 hover:text-black underline underline-offset-2 cursor-pointer"
                  >
                    Change email
                  </button>
                </div>

                {/* 6 Individual Digit Boxes */}
                <div className="grid grid-cols-6 gap-2.5 sm:gap-3">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => { inputRefs.current[idx] = el }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      value={digit}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      onPaste={handlePaste}
                      className="w-full h-14 text-center font-mono text-2xl font-semibold text-gray-900 bg-white border border-gray-300 rounded-xl focus:border-[#1A1916] focus:ring-2 focus:ring-[#1A1916] outline-none transition-all shadow-2xs"
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otpDigits.some(d => d === '')}
                className="w-full bg-[#1A1916] hover:bg-[#2C2B27] disabled:opacity-50 text-white py-3.5 px-4 rounded-xl font-medium transition-all shadow-sm text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <span>Verify &amp; Enter Workspace</span>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => handleSendOtp(undefined, true)}
                  disabled={loading || resendCooldown > 0}
                  className="text-xs text-gray-500 hover:text-gray-900 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors py-1 cursor-pointer"
                >
                  {resendCooldown > 0
                    ? `Resend code available in ${resendCooldown}s`
                    : "Didn't get a code? Resend"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default LoginPage
