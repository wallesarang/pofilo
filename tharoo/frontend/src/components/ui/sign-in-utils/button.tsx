import type { ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { Button as ShadcnButton } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function Button({
  loading,
  disabled,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <ShadcnButton
      disabled={disabled || loading}
      className={cn(
        'w-full h-11 rounded-[var(--ui-radius-control)] bg-[var(--ui-accent)] text-[var(--ui-on-accent)] hover:bg-[#163829] font-semibold text-sm shadow-xs',
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-[bn-spin_0.8s_linear_infinite]" />}
      {children}
    </ShadcnButton>
  );
}
