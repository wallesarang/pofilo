import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { KERALA_DISTRICTS, getKeralaDistrictByPin, useLocationContext } from '../context/LocationContext';
import AuthCard from '@/components/ui/sign-in-utils/auth-card';
import Alert from '@/components/ui/sign-in-utils/alert';
import Button from '@/components/ui/sign-in-utils/button';
import Input from '@/components/ui/sign-in-utils/input';

function MobilePasswordlessAuth({ mode }: { mode: 'login' | 'register' }) {
  const { refreshUser } = useAuth();
  const { district: detectedDistrict, setDistrict: setGlobalDistrict } = useLocationContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/dashboard';

  const [stage, setStage] = useState<'phone' | 'verify' | 'profile'>('phone');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [onboardingToken, setOnboardingToken] = useState('');
  const [profile, setProfile] = useState({
    full_name: '',
    email: '',
    mobile_number: '',
    upi_id: '',
    house_building: '',
    street_area: '',
    pin_code: '',
    district: detectedDistrict || 'Ernakulam',
    state: 'Kerala',
  });

  useEffect(() => {
    if (detectedDistrict && !profile.pin_code) {
      setProfile((p) => ({ ...p, district: detectedDistrict }));
    }
  }, [detectedDistrict]);

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isEmailInput = identifier.trim().includes('@');

  const handlePinChange = (rawPin: string) => {
    const cleanPin = rawPin.replace(/[^0-9]/g, '').slice(0, 6);
    const matchedDistrict = getKeralaDistrictByPin(cleanPin);
    setProfile((p) => ({
      ...p,
      pin_code: cleanPin,
      district: matchedDistrict || p.district,
    }));
    if (matchedDistrict) {
      setGlobalDistrict(matchedDistrict);
    }
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const cleanId = identifier.trim();
      const res = await apiRequest<{
        exists: boolean;
        channel: 'email' | 'whatsapp';
        delivery: string;
      }>('/auth/request-code', {
        method: 'POST',
        body: JSON.stringify({ identifier: cleanId }),
      });

      // Never display the login code on screen — it must only arrive via email / WhatsApp
      setInfo(res.channel === 'email' ? 'Code sent to your email.' : 'Code sent to WhatsApp.');
      setStage('verify');
    } catch (err: any) {
      setError(err.message || 'Could not continue. Check your number or email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const cleanId = identifier.trim();
      const res = await apiRequest<{
        status: 'logged_in' | 'needs_profile';
        onboarding_token?: string;
      }>('/auth/verify-code', {
        method: 'POST',
        body: JSON.stringify({ identifier: cleanId, code: code.trim() }),
      });

      if (res.status === 'logged_in') {
        await refreshUser();
        navigate(nextPath);
        return;
      }

      setOnboardingToken(res.onboarding_token || '');
      setProfile((p) => ({
        ...p,
        email: cleanId.includes('@') ? cleanId.toLowerCase() : p.email,
        mobile_number: !cleanId.includes('@') ? cleanId : p.mobile_number,
      }));
      setStage('profile');
    } catch (err: any) {
      setError(err.message || 'Incorrect code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fullAddress = [profile.house_building.trim(), profile.street_area.trim()]
        .filter(Boolean)
        .join(', ');

      await apiRequest('/auth/complete-profile', {
        method: 'POST',
        body: JSON.stringify({
          onboarding_token: onboardingToken,
          full_name: profile.full_name,
          email: profile.email,
          mobile_number: profile.mobile_number,
          upi_id: profile.upi_id.trim(),
          full_address: fullAddress,
          pin_code: profile.pin_code,
          district: profile.district,
          state: 'Kerala',
        }),
      });
      setGlobalDistrict(profile.district);
      await refreshUser();
      navigate(nextPath);
    } catch (err: any) {
      setError(err.message || 'Could not save details.');
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    stage === 'phone'
      ? mode === 'register'
        ? 'Get started'
        : 'Sign in'
      : stage === 'verify'
        ? 'Enter code'
        : 'Your details';

  const description =
    stage === 'phone'
      ? 'Enter your mobile number or email.'
      : stage === 'verify'
        ? `Sent to ${identifier}`
        : undefined;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] w-full items-center justify-center bg-[var(--ui-bg)] px-4 py-10">
      <AuthCard title={title} description={description} busy={submitting}>
        {stage === 'phone' && (
          <form onSubmit={handleRequestCode} className="si-fields">
            {error && (
              <Alert tone="danger" live>
                {error}
              </Alert>
            )}
            <Input
              label="Mobile Number or Email"
              name="identifier"
              type="text"
              required
              autoComplete="username"
              placeholder="10-digit mobile or email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
            <Button type="submit" loading={submitting}>
              Continue
            </Button>
          </form>
        )}

        {stage === 'verify' && (
          <form onSubmit={handleVerifyCode} className="si-fields">
            {error && (
              <Alert tone="danger" live>
                {error}
              </Alert>
            )}
            {info && (
              <Alert tone="info" live>
                {info}
              </Alert>
            )}
            <Input
              label="6-Digit Code"
              name="code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              placeholder="6 digits"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            />
            <Button type="submit" loading={submitting}>
              Continue
            </Button>
            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStage('phone');
                  setCode('');
                  setError('');
                }}
                className="inline-flex items-center gap-1 text-[var(--ui-muted)] hover:text-[var(--ui-fg)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleRequestCode}
                className="font-semibold text-[var(--ui-accent)] hover:underline"
              >
                Send again
              </button>
            </div>
          </form>
        )}

        {stage === 'profile' && (
          <form onSubmit={handleCompleteProfile} className="si-fields">
            {error && (
              <Alert tone="danger" live>
                {error}
              </Alert>
            )}
            <Input
              label="Name"
              name="full_name"
              autoComplete="name"
              required
              placeholder="Your full name"
              value={profile.full_name}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
            />
            {isEmailInput ? (
              <Input
                label="Mobile Number"
                name="mobile_number"
                type="tel"
                autoComplete="tel"
                required
                placeholder="10-digit WhatsApp number"
                value={profile.mobile_number}
                onChange={(e) => setProfile({ ...profile, mobile_number: e.target.value })}
              />
            ) : (
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@example.com"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              />
            )}
            <Input
              label="UPI ID (Required for payouts)"
              name="upi_id"
              type="text"
              required
              placeholder="yourname@okaxis"
              value={profile.upi_id}
              onChange={(e) => setProfile({ ...profile, upi_id: e.target.value })}
            />
            <Input
              label="House / Building"
              name="address-line1"
              autoComplete="address-line1"
              required
              placeholder="House name, flat, or shop no."
              value={profile.house_building}
              onChange={(e) => setProfile({ ...profile, house_building: e.target.value })}
            />
            <Input
              label="Street / Area"
              name="address-line2"
              autoComplete="address-line2"
              required
              placeholder="Road, locality, or landmark"
              value={profile.street_area}
              onChange={(e) => setProfile({ ...profile, street_area: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="PIN Code"
                name="postal-code"
                autoComplete="postal-code"
                inputMode="numeric"
                maxLength={6}
                pattern="[0-9]{6}"
                required
                placeholder="673007"
                value={profile.pin_code}
                onChange={(e) => handlePinChange(e.target.value)}
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ui-fg)]">District</label>
                <select
                  value={profile.district}
                  onChange={(e) => setProfile({ ...profile, district: e.target.value })}
                  className="w-full h-10.5 px-3 rounded-[var(--ui-radius-control)] border border-[var(--ui-field-line)] bg-white text-sm"
                >
                  {KERALA_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--ui-fg)]">State</label>
              <select
                value={profile.state}
                onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                className="w-full h-10.5 px-3 rounded-[var(--ui-radius-control)] border border-[var(--ui-field-line)] bg-white text-sm"
              >
                <option value="Kerala">Kerala</option>
                <option value="" disabled>
                  Other States (Coming Soon)
                </option>
              </select>
            </div>
            <Button type="submit" loading={submitting}>
              Finish
            </Button>
          </form>
        )}
      </AuthCard>
    </div>
  );
}

export function LoginPage() {
  return <MobilePasswordlessAuth mode="login" />;
}

export function RegisterPage() {
  return <MobilePasswordlessAuth mode="register" />;
}

export function ForgotPasswordPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] w-full items-center justify-center bg-[var(--ui-bg)] px-4 py-10">
      <AuthCard
        title="No password needed"
        description="Sign in directly with your mobile number or email."
      >
        <div className="space-y-4">
          <Link
            to="/login"
            className="flex h-11 w-full items-center justify-center rounded-[var(--ui-radius-control)] bg-[var(--ui-accent)] text-white text-sm font-semibold hover:bg-[#163829] transition"
          >
            Continue to Sign in
          </Link>
        </div>
      </AuthCard>
    </div>
  );
}
