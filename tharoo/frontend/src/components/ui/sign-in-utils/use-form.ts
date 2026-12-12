import { useEffect, useRef, useState } from 'react';
import type { FormErrors } from './errors';

interface UseFormOptions {
  messages?: Record<string, { valueMissing?: string; typeMismatch?: string }>;
  onsubmit: (data: FormData) => Promise<FormErrors | void> | FormErrors | void;
}

export function useForm({ messages = {}, onsubmit }: UseFormOptions) {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    form.noValidate = true;

    const handleSubmit = async (event: SubmitEvent) => {
      event.preventDefault();
      const nextErrors: FormErrors = {};

      const controls = Array.from(form.elements).filter(
        (el): el is HTMLInputElement => el instanceof HTMLInputElement && Boolean(el.name)
      );

      for (const input of controls) {
        if (!input.validity.valid) {
          const custom = messages[input.name];
          if (input.validity.valueMissing && custom?.valueMissing) {
            nextErrors[input.name] = custom.valueMissing;
          } else if (input.validity.typeMismatch && custom?.typeMismatch) {
            nextErrors[input.name] = custom.typeMismatch;
          } else {
            nextErrors[input.name] = input.validationMessage;
          }
        }
      }

      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }

      setErrors({});
      setSubmitting(true);
      try {
        const result = await onsubmit(new FormData(form));
        if (result) setErrors(result);
      } finally {
        setSubmitting(false);
      }
    };

    form.addEventListener('submit', handleSubmit);
    return () => form.removeEventListener('submit', handleSubmit);
  }, [messages, onsubmit]);

  return { formRef, errors, submitting };
}
