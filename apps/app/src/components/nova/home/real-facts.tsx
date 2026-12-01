'use client';
/**
 * S9 piece G · Home's pieces on a real company's run, each a lookup of what the server read (rule 6):
 * - "Since yesterday" (S9.2.1): the two newest runs compared, at most three lines (Arnav, 2 Dec 2026: "Latest
 *   vs the one before", "Top 3 changes"); the change itself was worked out by the read (`sinceLastRun`).
 * - The trust line on real counts (S9.6.2): the rows behind the run and the last sync. Check counts arrive
 *   with S13's Action required, so they aren't shown.
 * - "Just landed" with nothing in it (S9.6.4): "Nothing landed this week" ("Last 5, past 7 days").
 */
import { cents, dayLong, LandedList, monthCount, monthLong } from '@stratiq/ui/nova';
import type { EvidenceFact, LandedFact, SinceChangeFact, SinceFact } from '@stratiq/mock-run';
import { useDataAge } from '../run-context';

const NAMES: Record<SinceChangeFact['metric'], string> = {
  available_cash: 'Cash',
  projected_runway_months_from_now: 'Runway',
  net_cash_burn: 'Net Cash Burn',
  mrr: 'MRR',
};

/** "yesterday" when the earlier run was saved the day before this one, else its day ("Thu, 26 Nov 2026"). */
function sinceWhen(since: SinceFact, newestCreatedAt: string): string {
  const day = (iso: string) => iso.slice(0, 10);
  const before = new Date(`${day(newestCreatedAt)}T00:00:00Z`);
  before.setUTCDate(before.getUTCDate() - 1);
  return day(since.previous_created_at) === before.toISOString().slice(0, 10)
    ? 'yesterday'
    : dayLong(day(since.previous_created_at));
}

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

export function SinceYesterday({
  since,
  newestCreatedAt,
}: {
  since: SinceFact | null;
  newestCreatedAt: string;
}) {
  return (
    <section data-nova="since" data-slot="since-yesterday" className="flex flex-col p-lg">
      <h2 className="text-lg">
        {since ? `Since ${sinceWhen(since, newestCreatedAt)}` : 'Since your last update'}
      </h2>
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
      <span>
        Checked against{' '}
        <span className="num text-ink-2">{evidence.quickbooks_rows.toLocaleString('en-US')}</span> QuickBooks
        rows and <span className="num text-ink-2">{evidence.stripe_rows.toLocaleString('en-US')}</span> Stripe
        rows
      </span>
      {age && <span>{age.lastSynced}</span>}
    </div>
  );
}

export function JustLanded({ items }: { items: LandedFact[] }) {
  if (items.length > 0) return <LandedList items={items} />;
  return (
    <section data-nova="landed" className="flex flex-col p-lg">
      <h2 className="text-lg">Just landed</h2>
      <p className="mt-sm text-sm text-ink-2">Nothing landed this week.</p>
    </section>
  );
}
