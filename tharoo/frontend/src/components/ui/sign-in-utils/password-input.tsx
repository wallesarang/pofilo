import { useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input as ShadcnInput } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function PasswordInput({
  label,
  error,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-[var(--ui-fg)]">
        {label}
      </label>
      <div className="relative">
        <ShadcnInput
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete="current-password"
          aria-invalid={Boolean(error)}
          className={cn(
            'h-10.5 pr-10 rounded-[var(--ui-radius-control)] border-[var(--ui-field-line)] bg-white text-sm focus-visible:ring-[var(--ui-accent)]',
            error && 'border-red-500 focus-visible:ring-red-500',
            className
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ui-muted)] hover:text-[var(--ui-fg)] transition"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="text-xs text-[var(--ui-danger)]">{error}</p>}
    </div>
  );
}
