/**
 * S9 chunk A (part of S9.5.1) · "Not ready yet": the honest stand-in for a piece built on run facts
 * (tiles, insights, the trust line, Action required…) when the company's run doesn't carry them yet.
 * Real runs get their facts from S8.8 in chunk G; until then this shows instead of practice facts.
 * Same frame as Nova's `ArrivesLater`, so the two read as one family. The heading level is a setting (E17).
 */
import type { ReactNode } from 'react';
import { StatusChip } from '@stratiq/ui/nova';

export function NotReadyYet({
  title,
  children,
  as: Heading = 'h3',
  label = 'Not ready yet',
}: {
  title: string;
  children: ReactNode;
  as?: 'h2' | 'h3' | 'h4';
  /** The chip's words; "Coming soon" for a piece not built yet (review fix 17, 6 Dec 2026). */
  label?: string;
}) {
  return (
    <div data-slot="not-ready" className="not-ready rounded-card border border-dashed border-rule-2 p-md">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <Heading className="text-md">{title}</Heading>
        <StatusChip>{label}</StatusChip>
      </div>
      <div className="mt-2xs text-sm text-muted">{children}</div>
    </div>
  );
}
