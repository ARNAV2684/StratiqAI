'use client';
/**
 * Step 8 · First look (S4.2.7), as designed in S2.3.1: Home's one sentence and two tiles, then into
 * Nova's Wake and Boot (Arnav, 21 Nov 2026). Every figure is the saved run's: until S9 that is the
 * practice run for every company (as the Command Center is), so it says so.
 */
import { useFormStatus } from 'react-dom';
import { MetricTile, StatusChip, monthCount, monthLong } from '@stratiq/ui/nova';
import type { TileFact } from '@stratiq/mock-run';

function Finish() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? 'Opening…' : 'Open today’s briefing'}
    </button>
  );
}

export function FirstLook({
  runwayMonth,
  monthsFromNow,
  cash,
  mrr,
  finish,
}: {
  runwayMonth: string | number | null;
  monthsFromNow: number | null;
  cash: TileFact | null;
  /** Null when Stripe was skipped: MRR shows "Not connected". */
  mrr: TileFact | null;
  finish: () => Promise<void>;
}) {
  return (
    <div className="space-y-md">
      <StatusChip tone="arc">Practice numbers until your own books are really connected</StatusChip>
      <p className="text-2xl leading-snug text-ink">Your money lasts until {monthLong(runwayMonth)}.</p>
      <p className="text-md text-ink-2">That’s {monthCount(monthsFromNow)} from now, on the base case.</p>
      <div className="panels sm:grid-cols-2">
        {cash && <MetricTile tile={cash} />}
        {mrr ? (
          <MetricTile tile={mrr} />
        ) : (
          <div className="p-md" data-slot="mrr-not-connected">
            <div className="text-sm text-muted">MRR</div>
            <div className="text-xl text-ink">Not connected</div>
            <div className="text-xs text-muted">Connect Stripe any time from Connections.</div>
          </div>
        )}
      </div>
      <form action={finish}>
        <Finish />
      </form>
    </div>
  );
}
