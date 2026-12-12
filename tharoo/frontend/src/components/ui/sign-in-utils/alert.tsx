import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { Alert as ShadcnAlert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

export default function Alert({
  tone = 'info',
  title,
  children,
  live,
}: {
  tone?: 'danger' | 'success' | 'info';
  title?: string;
  children?: ReactNode;
  live?: boolean;
}) {
  const Icon = tone === 'danger' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <ShadcnAlert
      variant={tone === 'danger' ? 'destructive' : 'default'}
      aria-live={live ? 'polite' : undefined}
      className={cn(
        'rounded-xl py-3 px-3.5 text-xs',
        tone === 'danger' && 'bg-red-50 border-red-200 text-red-800 [&>svg]:text-red-600',
        tone === 'success' && 'bg-emerald-50 border-emerald-200 text-emerald-900 [&>svg]:text-emerald-700',
        tone === 'info' && 'bg-[#F2F7F4] border-[#DCE5DF] text-[#1B4332]'
      )}
    >
      <Icon className="h-4 w-4" />
      {title && <AlertTitle className="text-xs font-semibold mb-0.5">{title}</AlertTitle>}
      {children && <AlertDescription className="text-xs">{children}</AlertDescription>}
    </ShadcnAlert>
  );
}
