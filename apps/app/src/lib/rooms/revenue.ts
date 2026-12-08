/**
 * What Revenue shows (S9.3.2), looked up from the saved run (rule 6). Arnav, 30 Nov 2026:
 * - the months: the range's last whole month and this month so far ("Last whole month + this month so far"),
 *   with Compare adding the previous period's last month first;
 * - MRR growth: the engine's saved `mrr_growth` (S10 E0) for the range's last whole month, the earlier period's
 *   beside it with Compare on (Arnav, 2 Dec 2026: "A tile beside MRR");
 * - the Stripe gap: our MRR today beside Stripe's way of counting, the saved gap and each saved reason with its
 *   customer (`docs/engine/differences.md`), shown only when the two differ.
 * - MRR compared with any earlier month (Arnav, 8 Dec 2026): `mrrMonths`, every saved month before the card's own,
 *   newest first; the change itself is the engine's `mrrChange`.
 * No month is named in code: every month comes from the run's own data date and the top bar's range.
 */
import { mrrChange } from '@stratiq/engine';
import { AS_OF, keyedResults, seriesOf, type SavedRun } from '@stratiq/mock-run';
import { monthLong } from '@stratiq/ui/nova';
import { cardKit, type Beside, type Figure } from '@/lib/home/cards';
import { monthOf, type View } from '@/lib/shell/date-range';

export interface RevenueColumn {
  period: string;
  label: string;
  /** `open`: the month under way, which can still change (shown in italics). */
  kind: 'month' | 'open';
}

export interface RevenueRow {
  label: string;
  values: Figure[];
}

export interface CustomerRow {
  key: string;
  label: string;
  values: Figure[];
  /** Paying in the range's last month, with no MRR in the month so far. */
  cancelled: boolean;
  /** The first month with saved MRR for them ('YYYY-MM'). */
  since: string;
  /** That is the first month of MRR saved at all, so they may have joined earlier. */
  orEarlier: boolean;
}

/** A plan's saved MRR in each month of the plan chart (0 where none is saved). */
export interface PlanMonths {
  key: string;
  label: string;
  values: number[];
}

export interface StripeGap {
  differs: boolean;
  ours: number | null;
  /** The month our MRR is today's figure for (the as-of month). */
  oursPeriod: string;
  stripe: number | null;
  gap: number | null;
  /** Each saved part of the gap, in the gap's own terms (Stripe minus ours), keyed by its saved row. */
  reasons: { key: string; reason: string; customer: string; cents: number | null }[];
}

/** An earlier month's saved MRR, and the change from it to the card's month (the engine's `mrrChange`). */
export interface MrrMonth {
  figure: Figure;
  change: { cents: number; bp: number | null };
}

export interface RevenueView {
  columns: RevenueColumn[];
  mrr: Figure;
  arr: Figure;
  topCustomerShare: Figure;
  activeCustomers: Figure;
  /** MRR growth (month over month), saved; the earlier period's with Compare on (or "none saved"), else null. */
  growth: { figure: Figure; previous: Beside | null };
  /** Each saved month of MRR before `mrr`'s own month, newest first: what it can be compared with. */
  mrrMonths: MrrMonth[];
  movements: RevenueRow[];
  plans: { key: string; label: string; figure: Figure; previous: Figure | null }[];
  /** The months the plan chart draws: the range's, and the month so far. With each month's saved MRR and new MRR. */
  chart: { months: string[]; mrr: number[]; plans: PlanMonths[]; added: { month: string; cents: number }[] };
  customers: CustomerRow[];
  stripe: StripeGap;
  /** With Compare on, when the run saved nothing for the previous period's month: says so. */
  compareNote: string | null;
}

/** The word list's names (`docs/design/vocabulary.md`), exactly. */
const MOVEMENTS: [string, string][] = [
  ['New MRR', 'new_mrr'],
  ['Expansion MRR', 'expansion_mrr'],
  ['Contraction MRR', 'contraction_mrr'],
  ['Churned MRR', 'churned_mrr'],
  ['Customer churn rate', 'customer_churn_rate'],
  ['MRR churn rate', 'mrr_churn_rate'],
];

/** The reasons as `docs/engine/differences.md` names them. */
const GAP_REASONS: Record<string, string> = {
  discount: 'A discount',
  price: 'The price differs from the invoice',
  no_invoice: 'No invoice yet',
  ended: 'Ended',
};

/** Biggest first; equal amounts by name, then by ID, so the order never changes between loads. */
const biggestFirst = (
  a: { label: string; key: string; v: number },
  b: { label: string; key: string; v: number },
) => (b.v > a.v ? 1 : b.v < a.v ? -1 : 0) || a.label.localeCompare(b.label) || a.key.localeCompare(b.key);

export function revenueView(run: SavedRun, view: View): RevenueView {
  const kit = cardKit(run, view);
  const { range } = kit;
  const asOfMonth = monthOf(run.company.data_as_of);
  const open = asOfMonth > range.to ? asOfMonth : null;
  const columns: RevenueColumn[] = [
    ...(view.compare
      ? [{ period: range.previous.to, label: monthLong(range.previous.to), kind: 'month' as const }]
      : []),
    { period: range.to, label: monthLong(range.to), kind: 'month' },
    ...(open ? [{ period: open, label: `${monthLong(open)} so far`, kind: 'open' as const }] : []),
  ];
  const across = (metric: string) => columns.map((c) => kit.figure(metric, c.period));

  // Customers paying in the range's last month or in the month so far, each with its saved MRR per column.
  const last = keyedResults(run, 'mrr_by_customer', range.to);
  const now = open ? keyedResults(run, 'mrr_by_customer', open) : [];
  const names = new Map([...last, ...now].map((c) => [c.key, c.label]));
  const lastBy = new Map(last.map((c) => [c.key, c.row.value]));
  const nowKeys = new Set(now.map((c) => c.key));
  const firstSaved = seriesOf(run, 'mrr')[0]?.period ?? range.to;
  const firstPaid = new Map<string, string>();
  for (const r of run.results) {
    if (!r.metric.startsWith('mrr_by_customer:') || !r.value) continue;
    const key = r.metric.slice('mrr_by_customer:'.length);
    const known = firstPaid.get(key);
    if (!known || r.period < known) firstPaid.set(key, r.period);
  }
  const customers = [...names]
    .map(([key, label]) => ({ key, label, v: lastBy.get(key) ?? 0 }))
    .sort(biggestFirst)
    .map(({ key, label }) => ({
      key,
      label,
      values: columns.map((c) => kit.figure(`mrr_by_customer:${key}`, c.period)),
      cancelled: open !== null && lastBy.has(key) && !nowKeys.has(key),
      since: firstPaid.get(key) ?? range.to,
      orEarlier: firstPaid.get(key) === firstSaved,
    }));

  const plans = keyedResults(run, 'mrr_by_plan', range.to)
    .map((p) => ({ key: p.key, label: p.label, v: p.row.value ?? 0 }))
    .sort(biggestFirst)
    .map(({ key, label }) => ({
      key,
      label,
      figure: kit.figure(`mrr_by_plan:${key}`, range.to),
      previous: view.compare ? kit.figure(`mrr_by_plan:${key}`, range.previous.to) : null,
    }));

  const inChart = seriesOf(run, 'mrr').filter(
    (r) => r.period >= range.from && r.period <= (open ?? range.to),
  );
  // Every plan with MRR in those months: today's first, biggest first, then the ones that ended.
  const planNames = new Map([
    ...plans.map((p) => [p.key, p.label] as const),
    ...inChart.flatMap((m) =>
      keyedResults(run, 'mrr_by_plan', m.period).map((p) => [p.key, p.label] as const),
    ),
  ]);
  const chart = {
    months: inChart.map((r) => r.period),
    mrr: inChart.map((r) => r.value ?? 0),
    plans: [...planNames].map(([key, label]) => ({
      key,
      label,
      values: inChart.map((r) => kit.figure(`mrr_by_plan:${key}`, r.period).value ?? 0),
    })),
    added: seriesOf(run, 'new_mrr')
      .filter((r) => r.period >= range.from && r.period <= range.to)
      .flatMap((r) => (r.value === null ? [] : [{ month: r.period, cents: r.value }])),
  };

  const ours = kit.figure('mrr', asOfMonth).value;
  const stripe = kit.figure('stripe_style_mrr', AS_OF).value;
  const gap = kit.figure('stripe_mrr_gap', AS_OF).value;
  const reasons = run.results
    .filter((r) => r.period === AS_OF && /^stripe_mrr_gap_[a-z_]+:/.test(r.metric))
    .map((r) => ({
      key: r.metric,
      reason: GAP_REASONS[r.metric.slice('stripe_mrr_gap_'.length).split(':')[0]!] ?? 'Another reason',
      customer: r.label,
      cents: r.value,
    }));

  const mrr = kit.at('mrr');
  const mrrMonths = seriesOf(run, 'mrr')
    .filter((r) => r.period < range.to)
    .reverse()
    .flatMap((r) =>
      mrr.value === null || r.value === null
        ? []
        : [{ figure: kit.figure('mrr', r.period), change: mrrChange(mrr.value, r.value) }],
    );

  return {
    columns,
    mrr,
    arr: kit.at('arr'),
    topCustomerShare: kit.at('top_customer_concentration'),
    activeCustomers: kit.at('active_customers'),
    growth: {
      figure: kit.at('mrr_growth'),
      previous: kit.beside('mrr_growth'),
    },
    mrrMonths,
    movements: MOVEMENTS.map(([label, metric]) => ({ label, values: across(metric) })),
    plans,
    chart,
    customers,
    stripe: { differs: gap !== null && gap !== 0, ours, oursPeriod: asOfMonth, stripe, gap, reasons },
    compareNote:
      view.compare && kit.figure('mrr', range.previous.to).value === null
        ? `Nothing is saved for ${monthLong(range.previous.to)}: your numbers start later.`
        : null,
  };
}
