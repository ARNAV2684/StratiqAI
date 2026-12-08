'use client';
/**
 * MRR compared with last month, or with any saved month (Arnav, 8 Dec 2026: "It should show MRR compared to the
 * last month or compared to any month"). It takes the place of "MRR against last month · Not ready yet". Both
 * figures are saved rows that open the rows behind them; the change is the engine's `mrrChange`, worked out in
 * `lib/rooms/revenue.ts` (rule 6: this screen only shows it).
 */
import { useId, useState } from 'react';
import { bp, cents, monthLong } from '@stratiq/ui/nova';
import { ArrowDownRight, ArrowUpRight, ChevronDown, clsx } from '@stratiq/ui/nova/kit';
import { DrillSaved as Drill } from '@/components/nova/drill/drill';
import { NotReadyYet } from '@/components/nova/not-ready';
import type { Figure } from '@/lib/home/cards';
import type { MrrMonth } from '@/lib/rooms/revenue';
import { previousMonth } from '@/lib/shell/date-range';

export function MrrCompare({ now, months }: { now: Figure; months: MrrMonth[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const id = useId();
  const month = months.find((m) => m.figure.period === picked) ?? months[0];

  if (!month)
    return (
      <div className="p-lg">
        <NotReadyYet title="MRR compared" as="h2">
          This shows once two whole months of MRR are saved.
        </NotReadyYet>
      </div>
    );

  const { figure: before, change } = month;
  const Arrow = change.cents < 0 ? ArrowDownRight : ArrowUpRight;
  const lastMonth = previousMonth(now.period);

  return (
    <section data-slot="mrr-compare" className="flex flex-col p-lg" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-lg">
        MRR compared
      </h2>
      <p className="mt-2xs text-sm text-muted">{monthLong(now.period)} against a month you pick.</p>

      <label htmlFor={id} className="label mt-md text-xs">
        Compare with
      </label>
      <div className="relative mt-2xs">
        <select
          id={id}
          value={before.period}
          onChange={(e) => setPicked(e.target.value)}
          className="min-h-[40px] w-full appearance-none rounded-pill border border-rule bg-paper-3 py-0 pl-md pr-[36px] text-sm text-ink hover:border-muted focus-visible:border-accent"
        >
          {months.map(({ figure: { period } }) => (
            <option key={period} value={period}>
              {period === lastMonth ? `Last month (${monthLong(period)})` : monthLong(period)}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-sm top-1/2 -translate-y-1/2 text-muted"
        />
      </div>

      <dl className="mt-lg flex flex-wrap gap-x-xl gap-y-sm">
        {[now, before].map((f, i) => (
          <div key={i}>
            <dt className="text-xs text-muted">{monthLong(f.period)}</dt>
            <dd
              className={clsx('num mt-2xs text-2xl tracking-[-0.03em]', i === 0 ? 'text-ink' : 'text-ink-2')}
            >
              <Drill f={f} label={`MRR, ${monthLong(f.period)}`}>
                {cents(f.value)}
              </Drill>
            </dd>
          </div>
        ))}
      </dl>

      <p
        role="status"
        className={clsx(
          'mt-md flex flex-wrap items-center gap-x-2xs border-t border-rule pt-md text-sm',
          change.cents > 0 ? 'text-ok' : change.cents < 0 ? 'text-bad' : 'text-ink-2',
        )}
      >
        {change.cents === 0 ? (
          <>No change since {monthLong(before.period)}</>
        ) : (
          <>
            <Arrow size={16} aria-hidden="true" />
            <span className="num">
              {cents(change.cents, { sign: true })}
              {change.bp !== null && ` (${bp(change.bp, 1, true)})`}
            </span>
            <span>since {monthLong(before.period)}</span>
          </>
        )}
      </p>
    </section>
  );
}
