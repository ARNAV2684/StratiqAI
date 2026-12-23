'use client';

import { useFormStatus } from 'react-dom';
import { ArrowRight } from '@stratiq/ui/nova/kit';

/** One company in the switcher's list: the button of its own form. It says "Opening…" until that company is open. */
export function SwitchRow({ name, role, tone }: { name: string; role: string; tone: number }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="co-row" disabled={pending} aria-busy={pending || undefined}>
      <CompanyBadge name={name} tone={tone} />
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

/** A company's initial on its own colour, one of the app's blues, so a CFO can tell their clients apart. */
export function CompanyBadge({ name, tone }: { name: string; tone: number }) {
  return (
    <span className="co-badge" data-tone={tone % 4} aria-hidden>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
