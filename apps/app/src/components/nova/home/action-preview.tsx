'use client';
/**
 * Home's Action required preview (S9.2.4): the first three items the run saved, linking to the full list.
 * Arnav, 30 Nov 2026: "Practice items on the tour": the practice run shows its made-up items; a real company
 * sees an honest "nothing yet" until S13 builds the checks that find them.
 */
import Link from 'next/link';
import { ArrowRight } from '@stratiq/ui/nova/kit';
import { Figures, StatusChip } from '@stratiq/ui/nova';
import type { ActionFact } from '@stratiq/mock-run';
import { useRun } from '../run-context';
import { useViewHref } from '../shell/view-href';

const CHIP = {
  high: ['High', 'risk'],
  medium: ['Medium', 'warn'],
  low: ['Low', 'mute'],
} as const;

const chip = (a: ActionFact) =>
  a.kind === 'good_news' ? (['Good news', 'gain'] as const) : CHIP[a.priority];

export function ActionPreview() {
  const run = useRun();
  const href = useViewHref();
  const items = run.facts.actions.slice(0, 3);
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
          Nothing needs you yet. When a check on your books finds something worth a look, it shows up here.
        </p>
      ) : (
        <ul className="mt-sm divide-y divide-rule">
          {items.map((a) => {
            const [label, tone] = chip(a);
            return (
              <li key={a.id} className="flex items-start gap-sm py-sm">
                <StatusChip tone={tone}>{label}</StatusChip>
                <div className="min-w-0">
                  <p className="text-sm text-ink">
                    <Figures text={a.title} />
                  </p>
                  <p className="text-xs text-muted">
                    <Figures text={a.why} />
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
