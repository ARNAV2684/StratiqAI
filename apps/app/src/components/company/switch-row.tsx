'use client';

import { useFormStatus } from 'react-dom';
import { ArrowRight } from '@stratiq/ui/nova/kit';

/** One company in the switcher's list: the button of its own form. It says "Opening…" until that company is open. */
export function SwitchRow({ name, role }: { name: string; role: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="co-row" disabled={pending} aria-busy={pending || undefined}>
      <CompanyBadge name={name} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-medium text-ink">{name}</span>
        <span className="block text-xs text-muted" aria-live="polite">
          {pending ? 'Opening…' : role}
        </span>
      </span>
      <ArrowRight aria-hidden size={16} className="co-go" />
    </button>
  );
}

/** A company's initial on a small bead of glass. */
export function CompanyBadge({ name }: { name: string }) {
  return (
    <span className="co-badge" aria-hidden>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
