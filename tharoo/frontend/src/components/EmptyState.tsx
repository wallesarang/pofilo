import type { ReactNode } from 'react';
import { PackageOpen } from 'lucide-react';

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="bg-white border border-dashed border-[#CBD5CF] rounded-2xl p-10 text-center max-w-xl mx-auto">
      <div className="w-12 h-12 rounded-full bg-[#F2F7F4] text-[#1B4332] flex items-center justify-center mx-auto mb-4">
        {icon || <PackageOpen className="w-6 h-6" />}
      </div>
      <h3 className="text-lg font-semibold text-[#1C2420] mb-1.5">{title}</h3>
      {description && <p className="text-sm text-[#5A6660] mb-5 leading-relaxed">{description}</p>}
      {action}
    </div>
  );
}
