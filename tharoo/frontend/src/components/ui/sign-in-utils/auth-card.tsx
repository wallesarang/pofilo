import type { ReactNode } from 'react';
import { Separator } from '@/components/ui/separator';

export interface Provider {
  id: string;
  label: string;
  icon?: ReactNode;
}

export default function AuthCard({
  title,
  description,
  providers,
  onprovider,
  busy,
  footer,
  children,
}: {
  title: string;
  description?: string;
  providers?: Provider[];
  onprovider?: (id: string) => void;
  busy?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="w-full max-w-[420px] rounded-[var(--ui-radius)] bg-[var(--ui-surface)] border border-[var(--ui-line)] shadow-[var(--ui-shadow-card)] p-7 sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ui-fg)]">{title}</h1>
        {description && <p className="mt-1 text-sm text-[var(--ui-muted)]">{description}</p>}
      </div>

      {providers && providers.length > 0 && (
        <div className="mb-5 space-y-3">
          <div className="grid grid-cols-1 gap-2">
            {providers.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                onClick={() => onprovider?.(p.id)}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-[var(--ui-radius-control)] border border-[var(--ui-field-line)] bg-white text-sm font-medium text-[var(--ui-fg)] hover:bg-[var(--ui-subtle)] transition disabled:opacity-50"
              >
                {p.icon}
                <span>Continue with {p.label}</span>
              </button>
            ))}
          </div>
          <div className="relative flex items-center py-1">
            <Separator className="flex-1" />
            <span className="px-3 text-[11px] uppercase tracking-wider text-[var(--ui-muted)]">or</span>
            <Separator className="flex-1" />
          </div>
        </div>
      )}

      {children}

      {footer && (
        <div className="mt-6 pt-5 border-t border-[var(--ui-line)] text-center text-sm text-[var(--ui-muted)] [&_a]:font-semibold [&_a]:text-[var(--ui-accent)] [&_a:hover]:underline">
          {footer}
        </div>
      )}
    </div>
  );
}
