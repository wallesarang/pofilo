import { useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@/components/ui/sign-in-utils/alert';
import Button from '@/components/ui/sign-in-utils/button';
import Checkbox from '@/components/ui/sign-in-utils/checkbox';
import Input from '@/components/ui/sign-in-utils/input';
import PasswordInput from '@/components/ui/sign-in-utils/password-input';
import AuthCard, { type Provider } from '@/components/ui/sign-in-utils/auth-card';
import { useForm } from '@/components/ui/sign-in-utils/use-form';
import { toErrors } from '@/components/ui/sign-in-utils/errors';

export interface SignInCredentials {
  email: string;
  password: string;
  remember: boolean;
}

export interface SignInProps {
  onsubmit: (credentials: SignInCredentials) => Promise<unknown> | unknown;
  providers?: Provider[];
  onprovider?: (id: string) => void;
  forgotHref?: string;
  signUpHref?: string;
  title?: string;
  description?: string;
  identifierLabel?: string;
  identifierPlaceholder?: string;
  identifierType?: 'email' | 'text';
}

export default function SignIn({
  onsubmit,
  providers,
  onprovider,
  forgotHref,
  signUpHref,
  title = 'Sign in',
  description = 'Welcome back.',
  identifierLabel = 'Mobile number or email',
  identifierPlaceholder = 'e.g. 9847000001 or name@example.com',
  identifierType = 'text',
}: SignInProps) {
  const [done, setDone] = useState(false);

  const form = useForm({
    messages: {
      email: {
        valueMissing: 'Enter your mobile number or email address.',
        typeMismatch: 'Enter a valid email address.',
      },
      password: { valueMissing: 'Enter your password.' },
    },
    async onsubmit(data) {
      setDone(false);
      try {
        await onsubmit({
          email: String(data.get('email') || '').trim(),
          password: String(data.get('password') || ''),
          remember: data.has('remember'),
        });
        setDone(true);
      } catch (e) {
        return toErrors(e);
      }
    },
  });

  return (
    <AuthCard
      title={title}
      description={description}
      providers={providers}
      onprovider={onprovider}
      busy={form.submitting}
      footer={
        signUpHref ? (
          <>
            New to THAROO? <Link to={signUpHref}>Create an account</Link>
          </>
        ) : undefined
      }
    >
      <form className="si-fields" ref={form.formRef}>
        {form.errors.form ? (
          <Alert tone="danger" title="Couldn’t sign you in" live>
            {form.errors.form}
          </Alert>
        ) : null}
        {done ? <Alert tone="success" title="You’re signed in" live /> : null}
        <Input
          label={identifierLabel}
          name="email"
          type={identifierType}
          placeholder={identifierPlaceholder}
          autoComplete="username"
          required
          error={form.errors.email}
        />
        <div className="si-password">
          <PasswordInput
            label="Password"
            name="password"
            placeholder="Enter your password"
            required
            error={form.errors.password}
          />
          {forgotHref ? (
            <Link className="si-forgot" to={forgotHref}>
              Forgot password?
            </Link>
          ) : null}
        </div>
        <Checkbox name="remember" defaultChecked>
          Keep me signed in
        </Checkbox>
        <Button type="submit" loading={form.submitting}>
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
