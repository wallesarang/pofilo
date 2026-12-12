import { useId, useState, type ReactNode } from 'react';
import { Checkbox as ShadcnCheckbox } from '@/components/ui/checkbox';

export default function Checkbox({
  name,
  defaultChecked = false,
  children,
}: {
  name?: string;
  defaultChecked?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const [checked, setChecked] = useState(defaultChecked);

  return (
    <label htmlFor={id} className="inline-flex items-center gap-2.5 text-xs font-medium text-[var(--ui-muted)] cursor-pointer select-none">
      <ShadcnCheckbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => setChecked(v === true)}
        className="border-[var(--ui-control-line)] data-[state=checked]:bg-[var(--ui-accent)] data-[state=checked]:border-[var(--ui-accent)]"
      />
      {name && checked && <input type="hidden" name={name} value="on" />}
      <span>{children}</span>
    </label>
  );
}
