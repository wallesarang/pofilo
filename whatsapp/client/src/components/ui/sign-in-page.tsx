'use client'

import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowLeft,
  Loader2,
  Mail,
  Phone,
  AtSign,
  MapPin,
  CheckCircle2,
  AlertCircle,
  ArrowRight
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { META_APP_REVIEW_MODE } from '../../lib/reviewMode'
import {
  detectIdentifierType,
  normalizePhoneDisplay,
  sanitizeUsernameInput,
  validateInstagramUsername,
  checkUsernameOnServer,
  lookupAccountOnServer,
  isAddressComplete
} from '../../lib/usernameValidator'

interface LoginPageProps {
  mode?: 'login' | 'signup'
  onAuthSuccess?: (user: any, token?: string) => void
  onBack?: () => void
}

type AuthStep = 'identifier' | 'profile' | 'address' | 'otp'

export function LoginPage({ mode, onAuthSuccess, onBack }: LoginPageProps) {
  const navigate = useNavigate()

  const handleBack = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    if (typeof onBack === 'function') {
      try { onBack() } catch { }
    }
    try {
      window.history.pushState({ tab: 'home' }, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch { }
    try { navigate('/') } catch { }
    if (typeof window !== 'undefined' && !onBack) {
      window.location.href = '/'
    }
  }

  const [step, setStep] = useState<AuthStep>(mode === 'signup' ? 'profile' : 'identifier')
  const [identifier, setIdentifier] = useState('')
  const [isNewUser, setIsNewUser] = useState(mode === 'signup')

  // Account fields
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('')
  const [resolvedEmail, setResolvedEmail] = useState('')

  // Instagram username live check state
  const [userCheck, setUserCheck] = useState<{
    checking: boolean
    valid: boolean
    available: boolean
    reason: string
    suggestions: string[]
  }>({ checking: false, valid: false, available: false, reason: '', suggestions: [] })

  // Optional billing address (can be skipped during signup, required at payment)
  const [address, setAddress] = useState({
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India'
  })
  const [addressSkipped, setAddressSkipped] = useState(false)

  // OTP state (supports both Email OTP + Whape WhatsApp Phone OTP)
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', ''])
  const [phoneOtp, setPhoneOtp] = useState('')
  const [requirePhoneOtp, setRequirePhoneOtp] = useState(false)
  const [phoneOtpSent, setPhoneOtpSent] = useState(false)
  const [voiceCallOtpActive, setVoiceCallOtpActive] = useState(false)
  const [voiceCallOtpLoading, setVoiceCallOtpLoading] = useState(false)
  const [duplicateDetected, setDuplicateDetected] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const submittingRef = useRef(false)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => inputRefs.current[0]?.focus(), 100)
    }
  }, [step])

  // Debounced live Instagram-algorithm username availability check against server
  useEffect(() => {
    if (step !== 'profile') return
    if (!username) {
      setUserCheck({ checking: false, valid: false, available: false, reason: '', suggestions: [] })
      return
    }
    const local = validateInstagramUsername(username)
    if (!local.valid) {
      setUserCheck({ checking: false, valid: false, available: false, reason: local.reason, suggestions: [] })
      return
    }
    setUserCheck((prev) => ({ ...prev, checking: true, reason: '' }))
    let cancelled = false
    const timer = setTimeout(async () => {
      const res = await checkUsernameOnServer(username)
      if (!cancelled) {
        setUserCheck({
          checking: false,
          valid: res.valid,
          available: res.available,
          reason: res.reason || '',
          suggestions: res.suggestions || []
        })
      }
    }, 320)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [username, step])

  const dispatchOtp = async (opts: {
    ident?: string
    targetEmail?: string
    targetPhone?: string
    targetUsername?: string
    newUser?: boolean
    skippedAddr?: boolean
  }) => {
    if (submittingRef.current) return
    submittingRef.current = true
    setLoading(true)
    setError(null)
    try {
      const res = await api('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: opts.ident || identifier.trim(),
          email: (opts.targetEmail || email).trim().toLowerCase(),
          phone: opts.targetPhone || phone.trim(),
          username: opts.targetUsername || username.trim().toLowerCase(),
          isNewUser: Boolean(opts.newUser)
        })
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        if (data.code === 'DUPLICATE_ACCOUNT' || res.status === 409) {
          setDuplicateDetected(true)
        }
        if (res.status === 429 && data.retryAfter) {
          setResendCooldown(Number(data.retryAfter) || 60)
          setStep('otp')
          setSuccessMsg(`Code already sent. Please check your inbox or WhatsApp.`)
        }
        setError(data.error || 'Could not send verification code.')
        return false
      }
      setDuplicateDetected(false)
      if (data.email) setResolvedEmail(data.email)
      if (typeof opts.skippedAddr === 'boolean') setAddressSkipped(opts.skippedAddr)
      setRequirePhoneOtp(Boolean(data.requirePhoneOtp))
      setPhoneOtpSent(Boolean(data.phoneOtpSent))

      // If local Desktop Calling Engine is running & we have a phone number, trigger Voice Call OTP too
      const callPhone = opts.targetPhone || phone.trim() || (detectIdentifierType(opts.ident || identifier) === 'phone' ? (opts.ident || identifier).trim() : '')
      if (callPhone && !META_APP_REVIEW_MODE) {
        try {
          const callBase = localStorage.getItem('wh_local_calling_url') || 'http://localhost:3200'
          const callRes = await fetch(`${callBase.replace(/\/+$/, '')}/api/otp/call`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              phone: callPhone,
              email: (data.email || opts.targetEmail || email).trim().toLowerCase(),
              purpose: 'login verification'
            }),
            signal: AbortSignal.timeout(4000)
          })
          const callData = await callRes.json().catch(() => ({}))
          if (callRes.ok && callData.success) {
            setVoiceCallOtpActive(true)
            setSuccessMsg(
              callData.otpCall?.simulated
                ? `Voice Call OTP ready (${callData.otpCall.phone}) — preview code: ${callData.otpCall.previewCode}`
                : `WhatsApp Voice Call placed to ${callData.otpCall?.phone || callPhone} — answer to hear your 6-digit OTP!`
            )
          }
        } catch {
          /* Local Desktop Calling Engine offline — standard OTP remains active */
        }
      }
      setPhoneOtp('')
      setOtpDigits(['', '', '', '', '', ''])
      setResendCooldown(Number(data.cooldownSeconds) || 60)
      setSuccessMsg(data.message || `Verification code sent to ${data.maskedEmail || opts.targetEmail || email}`)
      setStep('otp')
      return true
    } catch (err: any) {
      setError(err?.message || 'Network error sending verification code.')
      return false
    } finally {
      setLoading(false)
      submittingRef.current = false
    }
  }

  // STEP 1: Check if Email or Phone exists on server
  const handleIdentifierSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError(null)

    const raw = identifier.trim()
    const idType = detectIdentifierType(raw)
    if (idType === 'empty' || idType === 'invalid' || idType === 'invalid_email') {
      setError('Enter a valid email address or 10+ digit phone number.')
      return
    }

    setLoading(true)
    const lookup = await lookupAccountOnServer(raw)
    setLoading(false)

    if (lookup.error) {
      setError(lookup.error)
      return
    }

    // Existing account found -> send OTP directly
    if (lookup.supported && lookup.exists) {
      setIsNewUser(false)
      if (idType === 'email') setEmail(raw.toLowerCase())
      if (idType === 'phone') setPhone(normalizePhoneDisplay(raw))
      await dispatchOtp({
        ident: raw,
        targetEmail: idType === 'email' ? raw.toLowerCase() : '',
        targetPhone: idType === 'phone' ? normalizePhoneDisplay(raw) : '',
        newUser: false
      })
      return
    }

    // New user (or server fallback for new email/phone): ask email + phone + username
    setIsNewUser(true)
    if (idType === 'email') {
      setEmail(raw.toLowerCase())
    } else if (idType === 'phone') {
      setPhone(normalizePhoneDisplay(raw))
    }
    setStep('profile')
  }

  // STEP 2: Validate New User Email + Phone + Duplicate Prevention + Instagram Username
  const handleProfileNext = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setDuplicateDetected(false)

    if (detectIdentifierType(email) !== 'email') {
      setError('Please enter a valid email address.')
      return
    }
    if (detectIdentifierType(phone) !== 'phone') {
      setError('Please enter a valid WhatsApp phone number (with country code or 10 digits).')
      return
    }

    setLoading(true)
    const [emailLookup, phoneLookup, check] = await Promise.all([
      lookupAccountOnServer(email.trim().toLowerCase()),
      lookupAccountOnServer(normalizePhoneDisplay(phone)),
      checkUsernameOnServer(username)
    ])
    setLoading(false)

    if (emailLookup.supported && emailLookup.exists) {
      setDuplicateDetected(true)
      setError('An account already exists for this email. Creating a second account is not allowed — sign in instead.')
      return
    }
    if (phoneLookup.supported && phoneLookup.exists) {
      setDuplicateDetected(true)
      setError('This phone number is already linked to an existing account. Second accounts are not allowed — sign in instead.')
      return
    }

    setUserCheck({
      checking: false,
      valid: check.valid,
      available: check.available,
      reason: check.reason || '',
      suggestions: check.suggestions || []
    })
    if (!check.valid || !check.available) {
      setError(check.reason || 'Please choose an available username.')
      return
    }

    setUsername(check.username)
    setPhone(normalizePhoneDisplay(phone))
    setStep('address')
  }

  // STEP 3: Optional Address (Save OR Skip)
  const handleAddressSubmit = async (skip: boolean) => {
    setError(null)
    if (!skip && !isAddressComplete(address)) {
      setError('Enter street address, city, and PIN/postal code — or click Skip for now.')
      return
    }
    await dispatchOtp({
      ident: email.trim().toLowerCase(),
      targetEmail: email.trim().toLowerCase(),
      targetPhone: normalizePhoneDisplay(phone),
      targetUsername: username.trim().toLowerCase(),
      newUser: isNewUser,
      skippedAddr: skip
    })
  }

  // OTP Digit Handlers
  const handleDigitChange = (index: number, val: string) => {
    setError(null)
    const clean = val.replace(/\D/g, '')
    if (clean.length > 1) {
      const slice = clean.slice(0, 6)
      const nextDigits = [...otpDigits]
      for (let i = 0; i < 6; i++) {
        if (slice[i] !== undefined) nextDigits[i] = slice[i]
      }
      setOtpDigits(nextDigits)
      inputRefs.current[Math.min(slice.length, 5)]?.focus()
      if (nextDigits.every((d) => d !== '') && !requirePhoneOtp) submitOtp(nextDigits.join(''))
      return
    }
    const digit = clean.slice(-1)
    const nextDigits = [...otpDigits]
    nextDigits[index] = digit
    setOtpDigits(nextDigits)
    if (digit && index < 5) inputRefs.current[index + 1]?.focus()
    if (digit && index === 5 && nextDigits.every((d) => d !== '') && !requirePhoneOtp) submitOtp(nextDigits.join(''))
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      setError(null)
      const nextDigits = [...otpDigits]
      if (!otpDigits[index] && index > 0) {
        nextDigits[index - 1] = ''
        setOtpDigits(nextDigits)
        inputRefs.current[index - 1]?.focus()
      } else {
        nextDigits[index] = ''
        setOtpDigits(nextDigits)
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    setError(null)
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    const nextDigits = [...otpDigits]
    for (let i = 0; i < 6; i++) nextDigits[i] = pasted[i] || ''
    setOtpDigits(nextDigits)
    inputRefs.current[Math.min(pasted.length, 5)]?.focus()
    if (pasted.length === 6 && !requirePhoneOtp) submitOtp(pasted)
  }

  // STEP 4: Verify OTP & Enter Workspace
  const submitOtp = async (codeToVerify?: string) => {
    if (submittingRef.current) return
    const fullOtp = (codeToVerify || otpDigits.join('')).replace(/\D/g, '').trim()
    if (fullOtp.length < 6) {
      setError('Please enter all 6 email verification digits.')
      return
    }
    const cleanPhoneOtp = phoneOtp.replace(/\D/g, '').trim()
    if (requirePhoneOtp && cleanPhoneOtp.length < 6) {
      setError('Please enter the 6-digit WhatsApp verification code sent by Whape.')
      return
    }

    submittingRef.current = true
    setLoading(true)
    setError(null)

    let redirected = false
    try {
      const targetEmail = (resolvedEmail || email).trim().toLowerCase()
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
          otp: fullOtp,
          phoneOtp: cleanPhoneOtp
        })
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        setError(data.error || 'Invalid verification code. Please try again.')
        setLoading(false)
        submittingRef.current = false
        return
      }

      const verifiedUser = {
        ...(data.user || { id: `usr_${Date.now()}`, email: targetEmail, plan: 'free' }),
        ...(username && !data.user?.username ? { username: username.trim().toLowerCase() } : {}),
        ...(phone && !data.user?.phone ? { phone: normalizePhoneDisplay(phone) } : {}),
        ...(!addressSkipped && isAddressComplete(address) && !data.user?.hasAddress
          ? { address, hasAddress: true, addressSkipped: false }
          : {})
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
        try { onAuthSuccess(verifiedUser, data.token) } catch { }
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

  return (
    <div className="min-h-screen w-screen bg-white flex flex-col md:flex-row font-sans">
      {/* Left Panel */}
      <div className="flex-1 relative overflow-hidden hidden md:block min-h-[400px]">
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

        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80"
            alt="Whape Visual Branding"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        </div>

        <div className="absolute bottom-8 left-8 right-8 text-white z-10">
          <h2 className="text-2xl font-bold tracking-tight">Whape</h2>
          <p className="text-white/80 text-sm mt-1">
            {META_APP_REVIEW_MODE
              ? 'Instagram Comment-to-DM & Social Automation Workspace'
              : 'WhatsApp Automation Workspace, CRM & Messaging API'}
          </p>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex items-center justify-center bg-white p-6 sm:p-12 relative min-h-screen">
        <button
          type="button"
          onClick={handleBack}
          className="md:hidden absolute top-6 left-6 z-30 p-2 rounded-full border border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
          title="Return to homepage"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="w-full max-w-md">
          {/* Dynamic Header */}
          <div className="mb-7">
            <h1 className="text-3xl font-bold text-[#171614] tracking-tight">
              {step === 'identifier' && 'Welcome Back'}
              {step === 'profile' && 'Create your account'}
              {step === 'address' && 'Billing address'}
              {step === 'otp' && 'Verify your code'}
            </h1>
            <p className="text-[#66635B] text-sm mt-1.5">
              {step === 'identifier' && 'Sign in with your email or phone number to receive a code.'}
              {step === 'profile' && 'Add your email, phone number, and a unique username.'}
              {step === 'address' && 'Optional now — required later only if you upgrade your plan.'}
              {step === 'otp' && 'Enter the 6-digit verification code we sent you.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              {duplicateDetected && (
                <button
                  type="button"
                  onClick={() => {
                    setIsNewUser(false)
                    setDuplicateDetected(false)
                    setError(null)
                    setIdentifier(email || phone)
                    setStep('identifier')
                  }}
                  className="text-xs font-semibold text-[#171614] underline underline-offset-2 pl-6 cursor-pointer"
                >
                  Sign in to existing account →
                </button>
              )}
            </div>
          )}

          {successMsg && step === 'otp' && (
            <div className="mb-6 p-3.5 rounded-xl bg-[#EDF9F2] border border-[#CBEFD9] text-[#128C4A] text-xs space-y-1">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#25D366]" />
                <span>{successMsg}</span>
              </div>
              <p className="text-[11px] text-[#128C4A]/80 pl-6">
                {META_APP_REVIEW_MODE ? (
                  <>Check your <strong>Email Inbox / Spam</strong> for your 6-digit code.</>
                ) : (
                  <>Check your <strong>Email Inbox / Spam</strong> (or WhatsApp if linked).</>
                )}
              </p>
            </div>
          )}

          {/* STEP 1: EMAIL OR PHONE NUMBER */}
          {step === 'identifier' && (
            <form onSubmit={handleIdentifierSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-2">
                  Email or Phone Number
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value)
                      setError(null)
                    }}
                    placeholder="you@company.com or +91 98765 43210"
                    className="w-full px-4 py-3 pr-10 border border-[#D9D6CE] rounded-xl focus:ring-2 focus:ring-[#171614] focus:border-[#171614] outline-none transition-all text-sm"
                  />
                  {identifier.includes('@') ? (
                    <Mail className="w-4 h-4 text-[#9A968C] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  ) : (
                    <Phone className="w-4 h-4 text-[#9A968C] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white py-3.5 px-4 rounded-xl font-medium transition-all text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Checking account...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsNewUser(true)
                    setError(null)
                    setStep('profile')
                  }}
                  className="text-xs text-[#66635B] hover:text-[#171614] cursor-pointer"
                >
                  New to Whape? <span className="font-semibold text-[#128C4A] underline underline-offset-2">Create account</span>
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: NEW USER PROFILE (EMAIL + PHONE + INSTAGRAM USERNAME CHECK) */}
          {step === 'profile' && (
            <form onSubmit={handleProfileNext} className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-3.5 py-2.5 pr-9 border border-[#D9D6CE] rounded-xl focus:border-[#171614] outline-none text-sm"
                  />
                  <Mail className="w-4 h-4 text-[#9A968C] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 pr-9 border border-[#D9D6CE] rounded-xl focus:border-[#171614] outline-none text-sm font-mono"
                  />
                  <Phone className="w-4 h-4 text-[#9A968C] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B]">
                    Username
                  </label>
                  <span className="text-[11px] text-[#9A968C]">letters, numbers, . and _</span>
                </div>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(sanitizeUsernameInput(e.target.value))}
                    placeholder="your_shop.name"
                    className={`w-full pl-9 pr-9 py-2.5 border rounded-xl outline-none text-sm font-mono ${
                      username && !userCheck.checking
                        ? userCheck.available
                          ? 'border-[#128C4A] bg-[#EDF9F2]/40'
                          : 'border-red-300 bg-red-50/30'
                        : 'border-[#D9D6CE] focus:border-[#171614]'
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {userCheck.checking && <Loader2 className="w-4 h-4 animate-spin text-[#9A968C]" />}
                    {!userCheck.checking && username && userCheck.available && (
                      <CheckCircle2 className="w-4 h-4 text-[#128C4A]" />
                    )}
                    {!userCheck.checking && username && !userCheck.available && userCheck.reason && (
                      <AlertCircle className="w-4 h-4 text-red-500" />
                    )}
                  </div>
                </div>

                {username && !userCheck.checking && userCheck.available && (
                  <p className="text-[11.5px] text-[#128C4A] mt-1.5">
                    @{username} is available
                  </p>
                )}

                {username && !userCheck.checking && !userCheck.available && userCheck.reason && (
                  <div className="mt-1.5 space-y-1.5">
                    <p className="text-[11.5px] text-red-600">{userCheck.reason}</p>
                    {userCheck.suggestions.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-[#7D7A72]">Try:</span>
                        {userCheck.suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setUsername(s)}
                            className="px-2 py-0.5 rounded-md bg-[#FAF9F6] hover:bg-[#EDF9F2] border border-[#EAE8E1] text-[11px] font-mono text-[#171614] hover:text-[#128C4A] cursor-pointer"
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
                className="w-full bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white py-3.5 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Continue</span>}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('identifier')
                  setError(null)
                }}
                className="w-full text-center text-xs text-[#66635B] hover:text-[#171614] py-1 cursor-pointer"
              >
                ← Back to sign in
              </button>
            </form>
          )}

          {/* STEP 3: OPTIONAL ADDRESS (WITH SKIP BUTTON) */}
          {step === 'address' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-1.5">
                  Street / Area / Building
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={address.line1}
                    onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                    placeholder="12 MG Road, Suite 4"
                    className="w-full px-3.5 py-2.5 pr-9 border border-[#D9D6CE] rounded-xl focus:border-[#171614] outline-none text-sm"
                  />
                  <MapPin className="w-4 h-4 text-[#9A968C] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    placeholder="Kochi"
                    className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl focus:border-[#171614] outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-1.5">
                    State
                  </label>
                  <input
                    type="text"
                    value={address.state}
                    onChange={(e) => setAddress({ ...address, state: e.target.value })}
                    placeholder="Kerala"
                    className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl focus:border-[#171614] outline-none text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-1.5">
                    PIN / Postal Code
                  </label>
                  <input
                    type="text"
                    value={address.postalCode}
                    onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                    placeholder="682001"
                    className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl focus:border-[#171614] outline-none text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B] mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    value={address.country}
                    onChange={(e) => setAddress({ ...address, country: e.target.value })}
                    placeholder="India"
                    className="w-full px-3.5 py-2.5 border border-[#D9D6CE] rounded-xl focus:border-[#171614] outline-none text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleAddressSubmit(false)}
                  className="w-full bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white py-3.5 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Save Address &amp; Send Code</span>}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleAddressSubmit(true)}
                  className="w-full bg-[#FAF9F6] hover:bg-[#F0EFEA] border border-[#EAE8E1] text-[#171614] py-3 px-4 rounded-xl font-medium text-xs transition-colors cursor-pointer"
                >
                  Skip for now
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep('profile')
                  setError(null)
                }}
                className="w-full text-center text-xs text-[#66635B] hover:text-[#171614] py-1 cursor-pointer"
              >
                ← Edit email / username
              </button>
            </div>
          )}

          {/* STEP 4: 6-DIGIT OTP VERIFICATION */}
          {step === 'otp' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitOtp()
              }}
              className="space-y-6"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#66635B]">
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setStep(isNewUser ? 'profile' : 'identifier')
                      setOtpDigits(['', '', '', '', '', ''])
                      setError(null)
                    }}
                    className="text-xs text-[#66635B] hover:text-[#171614] underline underline-offset-2 cursor-pointer"
                  >
                    Change
                  </button>
                </div>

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
                      className="w-full h-14 text-center font-mono text-2xl font-semibold text-[#171614] bg-white border border-[#D9D6CE] rounded-xl focus:border-[#171614] focus:ring-2 focus:ring-[#171614] outline-none transition-all"
                    />
                  ))}
                </div>
              </div>

              {requirePhoneOtp && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-mono uppercase tracking-wider text-[#128C4A]">
                      {META_APP_REVIEW_MODE ? 'Phone Verification Code' : 'WhatsApp Code (sent by Whape)'}
                    </label>
                    <span className="text-[11px] font-mono text-[#7D7A72]">{phone}</span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={phoneOtp}
                    onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={META_APP_REVIEW_MODE ? '6-digit verification code' : '6-digit WhatsApp code'}
                    className="w-full h-12 px-4 text-center font-mono text-xl font-semibold tracking-[8px] text-[#171614] bg-[#EDF9F2]/40 border border-[#CBEFD9] rounded-xl focus:border-[#128C4A] outline-none"
                  />
                </div>
              )}

              {!requirePhoneOtp && phoneOtpSent && !META_APP_REVIEW_MODE && (
                <p className="text-[11.5px] text-[#128C4A] text-center">
                  Also sent to your WhatsApp ({phone}) by Whape — you can enter either code above.
                </p>
              )}

              <button
                type="submit"
                disabled={loading || otpDigits.some((d) => d === '') || (requirePhoneOtp && phoneOtp.length < 6)}
                className="w-full bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-50 text-white py-3.5 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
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

              <div className="flex flex-col items-center gap-2 pt-1">
                {!META_APP_REVIEW_MODE && (
                  <button
                    type="button"
                    disabled={voiceCallOtpLoading || loading}
                    onClick={async () => {
                      const targetPhone = phone.trim() || (detectIdentifierType(identifier) === 'phone' ? identifier.trim() : '')
                      if (!targetPhone) {
                        setError('Enter your phone number to receive a WhatsApp Voice Call OTP.')
                        return
                      }
                      setVoiceCallOtpLoading(true)
                      setError(null)
                      try {
                        const callBase = localStorage.getItem('wh_local_calling_url') || 'http://localhost:3200'
                        const res = await fetch(`${callBase.replace(/\/+$/, '')}/api/otp/call`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            phone: targetPhone,
                            email: (resolvedEmail || email).trim().toLowerCase(),
                            purpose: 'login verification'
                          }),
                          signal: AbortSignal.timeout(5000)
                        })
                        const d = await res.json().catch(() => ({}))
                        if (!res.ok || !d.success) {
                          setError(d.error || 'Could not place Voice Call OTP.')
                        } else {
                          setVoiceCallOtpActive(true)
                          setSuccessMsg(
                            d.otpCall?.simulated
                              ? `Voice Call OTP preview for ${d.otpCall.phone}: ${d.otpCall.previewCode}`
                              : `Calling ${d.otpCall?.phone || targetPhone} on WhatsApp — pick up to hear your 6-digit OTP!`
                          )
                        }
                      } catch {
                        setError('Local Desktop Calling Engine (http://localhost:3200) is offline. Start it to receive Voice Call OTPs.')
                      } finally {
                        setVoiceCallOtpLoading(false)
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EDF9F2] hover:bg-[#DCF4E6] border border-[#CBEFD9] text-xs font-semibold text-[#128C4A] cursor-pointer disabled:opacity-50"
                  >
                    {voiceCallOtpLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Phone className="w-3.5 h-3.5" />}
                    <span>{voiceCallOtpActive ? 'Call Again with OTP' : 'Get OTP via WhatsApp Call'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    dispatchOtp({
                      ident: identifier.trim(),
                      targetEmail: (resolvedEmail || email).trim().toLowerCase(),
                      targetPhone: phone ? normalizePhoneDisplay(phone) : '',
                      targetUsername: username.trim().toLowerCase(),
                      newUser: isNewUser
                    })
                  }
                  disabled={loading || resendCooldown > 0}
                  className="text-xs text-[#66635B] hover:text-[#171614] disabled:text-[#A8A59C] cursor-pointer"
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
