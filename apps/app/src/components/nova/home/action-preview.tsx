'use client';
/**
 * Home's Action required preview (S9.2.4): the first three items the run saved, linking to the full list.
 * Arnav, 30 Nov 2026: "Practice items on the tour": the practice run shows its made-up items. A real company
 * sees what the checks on its books found (the redesign, step 7).
 */
import Link from 'next/link';
import { ArrowRight } from '@stratiq/ui/nova/kit';
import { Figures, StatusChip } from '@stratiq/ui/nova';
import { alertEntries, type AlertLevel } from '@/lib/alerts/alerts';
import { useRun } from '../run-context';
import { useViewHref } from '../shell/view-href';

const CHIP = {
  act: ['High', 'risk'],
  look: ['Medium', 'warn'],
  note: ['Low', 'mute'],
  good: ['Good news', 'gain'],
} as const satisfies Record<AlertLevel, readonly [string, string]>;

export function ActionPreview() {
  const run = useRun();
  const href = useViewHref();
  const entries = alertEntries(run);
  const items = entries?.slice(0, 3) ?? [];
  return (
    <section data-nova="action-preview" className="p-lg">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <h2 className="text-lg">Action required</h2>
        {items.length > 0 && (
          <Link
            href={href('/alerts')}
            className="inline-flex items-center gap-3xs text-sm text-ink-2 hover:text-ink"
          >
            See all <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      {items.length === 0 ? (
        <p className="mt-sm text-sm text-muted">
          {entries === null
            ? 'The list of what needs you couldn’t be read just now.'
            : 'Nothing needs you yet. When a check on your books finds something worth a look, it shows up here.'}
        </p>
      ) : (
        <ul className="mt-sm divide-y divide-rule">
          {items.map((a) => {
            const [label, tone] = CHIP[a.level];
            return (
              <li key={a.id} className="flex items-start gap-sm py-sm">
                <StatusChip tone={tone}>{label}</StatusChip>
                <div className="min-w-0">
                  <p className="text-sm text-ink">
                    <Figures text={a.title} />
                  </p>
                  {a.text && (
                    <p className="text-xs text-muted">
                      <Figures text={a.text} />
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
