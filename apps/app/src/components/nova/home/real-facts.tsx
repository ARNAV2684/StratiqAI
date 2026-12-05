'use client';
/**
 * S9 piece G · Home's pieces on a real company's run, each a lookup of what the server read (rule 6):
 * - "Since yesterday" (S9.2.1): the two newest runs compared, at most three lines (Arnav, 2 Dec 2026: "Latest
 *   vs the one before", "Top 3 changes"); the change itself was worked out by the read (`sinceLastRun`).
 * - The trust line on real counts (S9.6.2): the rows behind the run and the last sync. Check counts arrive
 *   with S13's Action required, so they aren't shown.
 * - "Just landed" with nothing in it (S9.6.4): "Nothing landed this week" ("Last 5, past 7 days").
 */
import { cents, dayLong, monthCount, monthLong } from '@stratiq/ui/nova';
import { ArrowDownLeft, ArrowUpRight } from '@stratiq/ui/nova/kit';
import type { EvidenceFact, LandedFact, SinceChangeFact, SinceFact } from '@stratiq/mock-run';
import { useDataAge } from '../run-context';

const NAMES: Record<SinceChangeFact['metric'], string> = {
  available_cash: 'Cash',
  projected_runway_months_from_now: 'Runway',
  net_cash_burn: 'Net Cash Burn',
  mrr: 'MRR',
};

function ChangeLine({ c }: { c: SinceChangeFact }) {
  const name = NAMES[c.metric];
  const month = c.period === 'as-of' ? '' : ` for ${monthLong(c.period)}`;
  if (c.metric === 'projected_runway_months_from_now') {
    if (c.after === null)
      return <>Runway now lasts past the 24 months we forecast (it was {monthCount(c.before)}).</>;
    if (c.before === null) return <>Runway now runs out in {monthCount(c.after)}.</>;
    return (
      <>
        Runway went from <span className="num">{monthCount(c.before)}</span> to{' '}
        <span className="num">{monthCount(c.after)}</span>.
      </>
    );
  }
  const way = (c.change ?? 0) < 0 ? 'down' : 'up';
  return (
    <>
      {name}
      {month} went {way} <span className="num">{cents(Math.abs(c.change ?? 0))}</span> to{' '}
      <span className="num">{cents(c.after)}</span>.
    </>
  );
}

export function SinceYesterday({ since }: { since: SinceFact | null }) {
  return (
    <section data-nova="since" data-slot="since-yesterday" className="flex flex-col p-lg">
      <h2 className="text-lg">{since ? `Since ${since.previous_when}` : 'Since your last update'}</h2>
      {since === null ? (
        <p className="mt-sm text-sm text-ink-2">
          This is your first update. What changes shows here from the next one.
        </p>
      ) : since.changes.length === 0 ? (
        <p className="mt-sm text-sm text-ink-2">
          Nothing moved: cash, runway, Net Cash Burn and MRR are the same.
        </p>
      ) : (
        <ul className="mt-sm space-y-xs text-md text-ink">
          {since.changes.map((c) => (
            <li key={c.metric}>
              <ChangeLine c={c} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EvidenceLine({ evidence }: { evidence: EvidenceFact }) {
  const age = useDataAge();
  return (
    <div
      data-nova="trust"
      data-slot="evidence-line"
      className="flex flex-wrap items-center gap-x-lg gap-y-xs border-y border-rule py-sm text-sm text-muted"
    >
      {/* Review fix 6 (6 Dec 2026): these are the records behind the numbers on this page. Connections counts
          something else: every line the last sync read from QuickBooks, and the changes Stripe sent. */}
      <span title="The QuickBooks ledger lines and Stripe records these numbers are built from. Connections shows what each sync read.">
        Built from <span className="num text-ink-2">{evidence.quickbooks_rows.toLocaleString('en-US')}</span>{' '}
        QuickBooks ledger lines and{' '}
        <span className="num text-ink-2">{evidence.stripe_rows.toLocaleString('en-US')}</span> Stripe records
      </span>
      {age && <span>{age.lastSynced}</span>}
    </div>
  );
}

const SOURCE_NAME = { quickbooks: 'QuickBooks', stripe: 'Stripe' } as const;

/** Just landed on a real run: each row keyed by its stored ID (two payouts can share a day). */
export function JustLanded({ items }: { items: LandedFact[] }) {
  return (
    <section data-nova="landed" className="flex flex-col p-lg">
      <h2 className="text-lg">Just landed</h2>
      {items.length === 0 ? (
        <p className="mt-sm text-sm text-ink-2">Nothing landed this week.</p>
      ) : (
        <ul className="mt-sm divide-y divide-rule">
          {items.map((l, i) => (
            <li
              key={l.id ?? `${l.date}-${l.name}-${i}`}
              className="flex items-start justify-between gap-sm py-xs text-sm"
            >
              {/* Polish item 16: the name gets its own line (it was cut to "Forge M…"), the source under it. */}
              <span className="flex min-w-0 items-start gap-xs">
                {l.direction === 'in' ? (
                  <ArrowDownLeft size={14} aria-label="Money in" className="mt-[3px] shrink-0 text-ok" />
                ) : (
                  <ArrowUpRight size={14} aria-label="Money out" className="mt-[3px] shrink-0 text-muted" />
                )}
                <span className="min-w-0">
                  <span className="block text-ink [overflow-wrap:anywhere]">{l.name}</span>
                  <span className="block text-xs text-muted">{SOURCE_NAME[l.source]}</span>
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className={l.direction === 'in' ? 'num text-ok' : 'num text-ink'}>
                  {l.direction === 'in' ? '+' : '−'}
                  {cents(l.amount)}
                </span>
                <span className="num text-xs text-muted">{dayLong(l.date).replace(/ \d{4}$/, '')}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
