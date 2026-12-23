'use client';
/**
 * The competitor study's pieces (S2.6), in Nova's look. Each shows facts from a saved run; none calculates.
 * The ideas and their sources are listed in `docs/design/components.md` (S2.6.21). How each looks is
 * Arnav's to redirect (E03).
 */
import { useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { ArrowDownLeft, ArrowDownRight, ArrowUpRight, Clock, Info, Sparkles } from 'lucide-react';
import type {
  ReadingFact,
  ActionFact,
  HonestState,
  InsightFact,
  LandedFact,
  MemoryFact,
  SourceChip as SourceChipFact,
  TileFact,
  TrustFact,
  Unit,
} from '@stratiq/mock-run';
import { Sparkline } from './charts';
import { Figures } from './figures';
import { bp, cents, count, dayLong, monthLong, monthsX100 } from './format';
import { CountUp, MathReveal, Modal, StatusChip } from './ui';

/** Any stored value, written for people by its unit. */
export function formatValue(value: number | null, unit: Unit, opts: { sign?: boolean } = {}): string {
  if (value === null) return '—';
  switch (unit) {
    case 'cents':
      return cents(value, { sign: opts.sign });
    case 'bp':
      return bp(value, 1, opts.sign);
    case 'months_x100':
      return monthsX100(value);
    case 'yyyymm':
      return monthLong(value);
    case 'count':
      return count(value);
    default:
      return String(value);
  }
}

// ---------------------------------------------------------------- honest states (S2.6.1)

/** "As of …": when the numbers were last read (S2.6.1, S2.6.13). */
export function FreshnessChip({ asOf }: { asOf: string }) {
  return (
    <span className="chip">
      <Clock size={12} aria-hidden="true" /> As of {dayLong(asOf)}
    </span>
  );
}

const STATE_TEXT: Record<Exclude<HonestState, 'final'>, string> = {
  open_month: "This month isn't closed yet, so these figures may change.",
  estimated: 'Estimated: there isn’t enough history to be sure.',
  withheld: 'Withheld: I can’t confirm this number yet.',
  not_enough_history: 'Not enough history yet.',
};

/** One honest-state line under a figure. Final figures need none. */
export function HonestNote({ state, reason }: { state: HonestState; reason?: string }) {
  if (state === 'final') return null;
  return (
    <p className={clsx('text-xs text-muted', state === 'open_month' && 'italic')}>
      {reason ?? STATE_TEXT[state]}
    </p>
  );
}

/** The badge form of an honest state, for tight places. */
export function HonestBadge({ state }: { state: HonestState }) {
  const map = {
    final: null,
    open_month: ['Month open', 'warn'],
    estimated: ['Estimated', 'warn'],
    withheld: ['Withheld', 'risk'],
    not_enough_history: ['Not enough history', 'mute'],
  } as const;
  const v = map[state];
  return v ? <StatusChip tone={v[1]}>{v[0]}</StatusChip> : null;
}

/** "Withheld: I can't confirm this number yet, because…" (S2.6.1). */
export function WithheldState({ because }: { because: string }) {
  return (
    <div className="well flex gap-xs p-md text-sm text-ink-2">
      <Info size={16} aria-hidden="true" className="mt-[2px] shrink-0 text-warn" />
      <p>
        <span className="font-medium text-ink">Withheld.</span> I can’t confirm this number yet, because{' '}
        {because}
      </p>
    </div>
  );
}

/** "Syncing" while the books are read (S2.6.1). */
export function SyncingState({ what = 'your books' }: { what?: string }) {
  return (
    <p className="flex items-center gap-xs text-sm text-muted" role="status">
      <span className="nova-dot inline-block h-1.5 w-1.5 rounded-full bg-cool" aria-hidden="true" />
      Syncing {what}…
    </p>
  );
}

/** "Nothing needs you today" (S2.6.1). */
export function NothingNeedsYou() {
  return (
    <div className="panel p-lg text-center">
      <p className="text-lg text-ink">Nothing needs you today.</p>
      <p className="mt-2xs text-sm text-muted">
        Nova checked everything overnight. It tells you first when something changes.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- source chip and trace (S2.6.4)

const SOURCE_NAME = { quickbooks: 'QuickBooks', stripe: 'Stripe', both: 'QuickBooks and Stripe' } as const;

/** "QuickBooks · 14 rows": opens the trace drawer for the figure. */
export function SourceChip({ source, onOpen }: { source: SourceChipFact; onOpen?: () => void }) {
  const text = `${SOURCE_NAME[source.source]} · ${count(source.rows)} rows`;
  return onOpen ? (
    <button
      type="button"
      className="chip chip-reading hover:border-cool"
      onClick={onOpen}
      aria-label={`${text}: see the rows behind this number`}
    >
      <Figures text={text} />
    </button>
  ) : (
    <span className="chip chip-reading">
      <Figures text={text} />
    </span>
  );
}

/** The trace drawer: the formula in words, where the rows come from, and the rows themselves (S2.6.4). */
export function TraceDrawer({
  open,
  onClose,
  title,
  plain,
  math,
  source,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  plain: string;
  math: string[];
  source: SourceChipFact;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} wide>
      <p className="-mt-xs text-md text-ink-2">{plain}.</p>
      <div className="mt-sm flex flex-wrap items-center gap-xs text-sm text-muted">
        Pulled from <SourceChip source={source} />
      </div>
      <div className="well mt-md space-y-2xs p-md text-sm text-ink-2">
        {math.map((m) => (
          <p key={m} className="num">
            {m}
          </p>
        ))}
      </div>
      <div className="mt-md rounded-card bg-paper-3 p-md text-sm text-ink-2">
        <span className="font-medium text-ink">The rows behind it arrive with the engine.</span> Each one will
        list its date, the vendor or customer, and a link to it in {SOURCE_NAME[source.source]} (S8.4.3). This
        is sample company data.
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- metric tile (S2.6.2)

/** Value, plain label, change vs the previous period, sparkline, source chip and honest state. */
export function MetricTile({ tile, nova }: { tile: TileFact; nova?: string }) {
  const [open, setOpen] = useState(false);
  const rising = (tile.change ?? 0) > 0;
  const good = tile.change === null || tile.change === 0 ? null : rising === tile.up_is_good;
  const Arrow = rising ? ArrowUpRight : ArrowDownRight;
  return (
    <article data-nova={nova} className="flex h-full flex-col p-lg">
      <div className="flex items-start justify-between gap-xs">
        <div>
          <h3 className="text-md">{tile.label}</h3>
          <p className="text-xs text-muted">{tile.plain}</p>
        </div>
        <HonestBadge state={tile.state} />
      </div>
      <div className="mt-md flex items-end justify-between gap-xs">
        <span
          className={clsx(
            'num text-3xl tracking-[-0.03em] text-ink',
            tile.state === 'open_month' && 'italic',
          )}
          data-figure
        >
          {formatValue(tile.value, tile.unit)}
        </span>
        {tile.series.length > 1 && (
          <Sparkline data={tile.series} color={good === false ? 'var(--color-warn)' : 'var(--color-cool)'} />
        )}
      </div>
      {tile.change !== null && tile.previous_period && (
        <p
          className={clsx(
            'num mt-2xs flex items-center gap-3xs text-xs',
            good ? 'text-ok' : good === false ? 'text-bad' : 'text-muted',
          )}
        >
          <Arrow size={14} aria-hidden="true" />
          {formatValue(tile.change, tile.unit, { sign: true })}
          {tile.change_bp !== null && ` (${bp(tile.change_bp, 1, true)})`} vs{' '}
          {monthLong(tile.previous_period)}
        </p>
      )}
      <div className="mt-xs">
        <HonestNote state={tile.state} reason={tile.state_reason} />
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-xs pt-sm">
        <SourceChip source={tile.source} onOpen={() => setOpen(true)} />
        <MathReveal lines={tile.math} onTrace={() => setOpen(true)} />
      </div>
      <TraceDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={tile.label}
        plain={tile.plain}
        math={tile.math}
        source={tile.source}
      />
    </article>
  );
}

// ---------------------------------------------------------------- trust line (S2.6.3)

/** "Synced 06:10, 1,284 rows matched, 22 checks passed, 3 need you" (S2.6.3). */
export function TrustLine({ trust, onNeedYou }: { trust: TrustFact; onNeedYou?: () => void }) {
  const time = new Date(trust.synced_at).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  return (
    <div
      data-nova="trust"
      className="flex flex-wrap items-center gap-x-lg gap-y-xs border-y border-rule py-sm text-sm text-muted"
    >
      <span>
        Synced <span className="num text-ink-2">{time}</span>
      </span>
      <span>
        <span className="num text-ink-2">{count(trust.rows_matched)}</span> rows matched
      </span>
      <span className="text-ok">
        <span className="num">{trust.checks_passed}</span> checks passed
      </span>
      {onNeedYou ? (
        <button type="button" className="link ml-auto" onClick={onNeedYou}>
          <span>
            <span className="num">{trust.need_you}</span> need you
          </span>
        </button>
      ) : (
        <span className="ml-auto">
          <span className="num">{trust.need_you}</span> need you
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- insight card (S2.6.5)

/** An insight as sentences: the total change, then the top movers; the screen does no maths. */
export function InsightCard({ insight, nova }: { insight: InsightFact; nova?: string }) {
  // The engine's spending total is Gross Burn (Arnav, 2 Dec 2026: "Say "on spending"").
  const area = insight.area === 'spending' ? 'on spending' : 'in MRR';
  const verb =
    insight.area === 'spending'
      ? insight.change < 0
        ? 'less'
        : 'more'
      : insight.change < 0
        ? 'less'
        : 'more';
  const subject = insight.area === 'spending' ? 'You spent' : 'You have';
  return (
    <section data-nova={nova} className="flex flex-col p-lg">
      <div className="flex items-center justify-between gap-xs">
        <h2 className="text-lg">
          {insight.area === 'spending' ? 'What changed in spending' : 'What changed in revenue'}
        </h2>
        {insight.in_flight ? <HonestBadge state="open_month" /> : <StatusChip>Books closed</StatusChip>}
      </div>
      <p className="mt-sm text-lg leading-snug text-ink">
        {subject}{' '}
        {insight.change_bp !== null ? (
          <>
            <span className="num">{bp(Math.abs(insight.change_bp))}</span> (
            <span className="num">{cents(Math.abs(insight.change))}</span>)
          </>
        ) : (
          <span className="num">{cents(Math.abs(insight.change))}</span>
        )}{' '}
        {verb} {area} than in {monthLong(insight.previous_period)}.
      </p>
      <ul className="mt-md space-y-xs">
        {insight.movers.map((m) => (
          <li key={m.name} className="flex gap-sm text-sm">
            <span
              className={clsx(
                'num w-[84px] shrink-0 text-right',
                (insight.area === 'spending' ? m.change > 0 : m.change < 0) ? 'text-bad' : 'text-ok',
              )}
            >
              {cents(m.change, { sign: true })}
            </span>
            <span className="text-ink-2">
              <span className="text-ink">{m.name}</span>
              <Figures text={m.change_bp !== null ? `, ${bp(m.change_bp, 0, true)}` : ', new this month'} />
            </span>
          </li>
        ))}
      </ul>
      {insight.in_flight && (
        <p className="mt-md text-xs italic text-muted">
          This month is in flight, so these changes may move before it closes.
        </p>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- just landed (S2.6.6)

export function LandedList({ items }: { items: LandedFact[] }) {
  return (
    <section data-nova="landed" className="flex flex-col p-lg">
      <h2 className="text-lg">Just landed</h2>
      <ul className="mt-sm divide-y divide-rule">
        {items.map((l) => (
          <li key={`${l.date}-${l.name}`} className="flex items-start justify-between gap-sm py-xs text-sm">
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
              <span className={clsx('num', l.direction === 'in' ? 'text-ok' : 'text-ink')}>
                {l.direction === 'in' ? '+' : '−'}
                {cents(l.amount)}
              </span>
              <span className="num text-xs text-muted">{dayLong(l.date).replace(/ \d{4}$/, '')}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- action card (S2.6.16)

const PRIORITY = { high: ['High', 'risk'], medium: ['Medium', 'warn'], low: ['Low', 'mute'] } as const;
const ACTION_LABEL = {
  ask_nova: 'Ask Nova',
  send_to_accountant: 'Send to my accountant',
  mark_reviewed: 'Mark reviewed',
} as const;

export function ActionCard({
  item,
  onAction,
  done = false,
}: {
  item: ActionFact;
  onAction: (item: ActionFact) => void;
  done?: boolean;
}) {
  const [label, tone] =
    item.kind === 'good_news' ? (['Good news', 'gain'] as const) : PRIORITY[item.priority];
  return (
    <article className={clsx('flex flex-col gap-sm p-lg', done && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-xs">
        <StatusChip tone={tone}>
          {item.kind === 'good_news' && <Sparkles size={12} aria-hidden="true" />} {label}
        </StatusChip>
        {item.amount !== null && <span className="num text-sm text-ink">{cents(item.amount)}</span>}
        {done && <StatusChip>Reviewed</StatusChip>}
      </div>
      <h3 className="text-lg leading-snug">
        <Figures text={item.title} />
      </h3>
      <p className="text-sm text-ink-2">
        <Figures text={item.why} />
      </p>
      <p className="text-sm text-muted">
        <span className="text-ink">Next step:</span> <Figures text={item.next_step} />
      </p>
      <div>
        <button
          type="button"
          className={clsx('btn btn-sm', item.action === 'ask_nova' && 'btn-primary')}
          onClick={() => onAction(item)}
          disabled={done}
        >
          {ACTION_LABEL[item.action]}
        </button>
      </div>
    </article>
  );
}

/** "3 need you · 1,281 fine" (S2.6.16). */
export function ExceptionHeader({ needYou, fine }: { needYou: number; fine: number }) {
  return (
    <p className="text-lg text-ink">
      <span className="num">{needYou}</span> need you
      <span className="text-muted">
        , <span className="num">{count(fine)}</span> fine
      </span>
    </p>
  );
}

// ---------------------------------------------------------------- memory and track record (S2.6.17, S2.6.18)

const ORIGIN = {
  you_told_me: 'You told me',
  nova_found: 'Nova found',
  you_confirmed: 'You confirmed',
} as const;

export function MemoryCard({
  memory,
  onWrong,
  onForget,
}: {
  memory: MemoryFact;
  onWrong: () => void;
  onForget: () => void;
}) {
  return (
    <article className="flex flex-col gap-sm p-lg">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <StatusChip tone="person">{ORIGIN[memory.origin]}</StatusChip>
        <span className="num text-xs text-muted">{dayLong(memory.decided_on)}</span>
      </div>
      <h3 className="text-lg leading-snug">
        <Figures text={memory.decision} />
      </h3>
      <dl className="grid gap-xs text-sm sm:grid-cols-[120px_1fr]">
        <dt className="text-muted">Why</dt>
        <dd className="text-ink-2">
          <Figures text={memory.reason} />
        </dd>
        <dt className="text-muted">Nova predicted</dt>
        <dd className="text-ink-2">
          <Figures text={memory.prediction} />
        </dd>
        <dt className="text-muted">What happened</dt>
        <dd className={memory.outcome ? 'text-ink' : 'italic text-muted'}>
          <Figures text={memory.outcome ?? 'Not known yet. Nova checks again each month.'} />
        </dd>
      </dl>
      <div className="flex flex-wrap gap-xs pt-xs">
        <button type="button" className="btn btn-sm" onClick={onWrong}>
          That’s wrong
        </button>
        <button type="button" className="btn btn-sm btn-quiet" onClick={onForget}>
          Forget this
        </button>
      </div>
    </article>
  );
}

/** Nova's saved cash calls (S8.8.1), newest first. Null where the run saved no number. */
export interface CashCallsRecord {
  hits: number | null;
  calls: number | null;
  /** `month`: `YYYY-MM`, the month the call was made at the end of; the cash is three months on. */
  items: { month: string; projectedCents: number | null; actualCents: number | null; hit: boolean | null }[];
}

/** "Cash calls within 10%: N of M", each call listed (S2.6.18, S8.8.1): the website's panel. */
export function TrackRecordPanel({ record }: { record: CashCallsRecord }) {
  return (
    <section data-nova="track-record" className="panel p-lg">
      <h2 className="text-lg">Nova’s track record</h2>
      <p className="mt-sm text-2xl text-ink">
        Cash calls within 10%: <span className="num">{count(record.hits)}</span> of{' '}
        <span className="num">{count(record.calls)}</span>
      </p>
      <p className="mt-2xs text-sm text-muted">
        Nova went back to the end of each past month, forecast your cash three months on, and checked it
        against what your bank then held.
      </p>
      <div
        className="relative mt-md max-h-[420px] overflow-auto"
        tabIndex={0}
        role="region"
        aria-label="Nova’s track record"
      >
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Called at the end of</th>
              <th scope="col" className="whitespace-normal">
                Nova said, three months on
              </th>
              <th scope="col">The bank held</th>
              <th scope="col">Within 10%?</th>
            </tr>
          </thead>
          <tbody>
            {record.items.map((c) => (
              <tr key={c.month}>
                <td className="num">{monthLong(c.month)}</td>
                <td className="num">{cents(c.projectedCents)}</td>
                <td className="num">{cents(c.actualCents)}</td>
                <td>
                  {c.hit === null ? (
                    'Not known'
                  ) : c.hit ? (
                    <span className="text-ok">Yes</span>
                  ) : (
                    <span className="text-bad">No</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** A placeholder for what arrives later (S2.8): says so plainly, never pretends to work. */
export function ArrivesLater({
  title,
  children,
  when,
}: {
  title: string;
  children: ReactNode;
  when: string;
}) {
  return (
    <div className="rounded-card border border-dashed border-rule-2 p-md">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <h3 className="text-md">{title}</h3>
        <StatusChip>Arrives later: {when}</StatusChip>
      </div>
      <div className="mt-2xs text-sm text-muted">{children}</div>
    </div>
  );
}

/** The floating "Ask Nova…" pill, for people who don't use the keyboard (S2.6.13). */
export function AskNovaPill({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn btn-primary shadow-[0_8px_24px_-12px_var(--color-scrim)]"
    >
      Ask Nova…
    </button>
  );
}

// ---------------------------------------------------------------- reading your books (S2.6.19)

const READING: [keyof ReadingFact, string][] = [
  ['invoices_read', 'invoices read'],
  ['customers_found', 'customers found'],
  ['accounts_mapped', 'accounts mapped'],
  ['ledger_lines', 'ledger lines checked'],
  ['months_loaded', 'months loaded'],
  ['checks_passed', 'checks passed'],
];

/**
 * "Reading your books": live counters while the first 24-month load runs (Nume; S2.6.19, S4.6.1). The counts
 * come from the load; they count up once and show the final figure straight away under reduced motion.
 */
export function ReadingBooks({ reading, done = true }: { reading: ReadingFact; done?: boolean }) {
  return (
    <section aria-label="Reading your books" className="panels grid-cols-2 sm:grid-cols-3">
      {READING.map(([key, label]) => (
        <div key={key} className="p-md">
          <div className="num text-2xl text-ink">
            <CountUp value={reading[key]} format={(n) => count(Math.round(n))} />
          </div>
          <div className="text-sm text-muted">{label}</div>
        </div>
      ))}
      <p className="col-span-full p-md text-sm text-ink-2" role="status">
        {done
          ? 'Done. Your numbers are ready.'
          : 'Still reading. It’s safe to close this page: we’ll email you when it’s ready.'}
      </p>
    </section>
  );
}
