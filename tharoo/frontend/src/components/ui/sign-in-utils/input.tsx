import { useId, type InputHTMLAttributes } from 'react';
import { Input as ShadcnInput } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function Input({
  label,
  error,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-[var(--ui-fg)]">
        {label}
      </label>
      <ShadcnInput
        id={id}
        aria-invalid={Boolean(error)}
        className={cn(
          'h-10.5 rounded-[var(--ui-radius-control)] border-[var(--ui-field-line)] bg-white text-sm focus-visible:ring-[var(--ui-accent)]',
          error && 'border-red-500 focus-visible:ring-red-500',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-[var(--ui-danger)]">{error}</p>}
    </div>
  );
}
