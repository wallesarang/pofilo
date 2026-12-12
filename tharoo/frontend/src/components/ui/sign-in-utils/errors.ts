export type FormErrors = Record<string, string | undefined>;

const CODE_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Invalid mobile number/email or password. Please try again.',
  UNAUTHORIZED: 'Invalid mobile number/email or password. Please try again.',
  RATE_LIMITED: 'Too many login attempts. Please wait a few minutes and try again.',
};

export function toErrors(err: unknown): FormErrors {
  if (err && typeof err === 'object') {
    const e = err as { code?: string; message?: string };
    if (e.code && CODE_MESSAGES[e.code]) {
      return { form: CODE_MESSAGES[e.code] };
    }
    if (e.message) {
      return { form: e.message };
    }
  }
  return { form: 'Something went wrong. Please try again.' };
}
