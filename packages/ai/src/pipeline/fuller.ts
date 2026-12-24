import { describeMetric } from '../facts/catalogue';
import { formatCents, formatFact, periodPhrase } from '../facts/format';
import { isNumberFact, type Fact, type FactPack, type NumberFact } from '../facts/types';
import type { EvidenceCount } from '../run/types';
import { INSIGHT_METRICS } from '../run/engine-reader';

/**
 * S11.8.1 · The fuller answer's parts, built by fixed rules from the facts an answer says (Arnav, 30 Nov
 * 2026: "Fixed rules (Recommended)"). Nothing here works a number out: every figure is a saved fact,
 * written with the same formatting the number checker accepts. Text parts still pass the checker in
 * the pipeline before they are shown.
 */

/** One number as a tile the chat screen draws (S2.6.10). */
export interface MetricTile {
  factId: string;
  metric: string;
  /** Plain-English name, then the technical term (ground rule 7). */
  label: string;
  term?: string;
  value: number;
  unit: NumberFact['unit'];
  /** The value as said: `$91,472.09`, `November 2027`, `9.79 months`. */
  display: string;
  /** "in October 2026", "as of November 19, 2026", "on the forecast". */
  when: string;
  scenario: Fact['scenario'];
  rowsRef?: string;
  /** The saved change from the month before, when the answer says it. */
  change?: {
    factId: string;
    value: number;
    display: string;
    direction: 'up' | 'down' | 'unchanged';
    share?: string;
  };
}

const MAX_TILES = 4;

/** Facts that back a "what's missing" note (non-USD counts, the history length): not the answer's figures. */
function noteFactIds(packs: FactPack[]): Set<string> {
  return new Set(packs.flatMap((p) => p.missing.flatMap((m) => m.facts.map((f) => f.id))));
}

/** A metric's own figure: a number about the company, not a rule, a part of a breakdown, a record or a change. */
function isMetricFigure(f: Fact): f is NumberFact {
  // Amounts and months (a cash-out month is a figure too); not flags, dates or names.
  if (f.unit === 'text' || f.unit === 'date' || f.unit === 'flag') return false;
  return !f.metric.startsWith('rules.') && !f.metric.includes('.') && f.source.rowId === undefined;
}

/** A count of months is said with its word ("13 months"), as the answer says it. */
function displayOf(f: NumberFact): string {
  if (f.metric === 'projected_runway_months_from_now' && f.unit === 'count')
    return `${formatFact(f)} ${f.value === 1 ? 'month' : 'months'}`;
  return formatFact(f);
}

/** The answer's figures as tiles, in the order the answer says them. */
export function tilesFor(cited: Fact[], packs: FactPack[]): MetricTile[] {
  const notes = noteFactIds(packs);
  const tiles: MetricTile[] = [];
  for (const f of cited) {
    if (tiles.length >= MAX_TILES) break;
    if (!isMetricFigure(f) || notes.has(f.id) || tiles.some((t) => t.factId === f.id)) continue;
    const sameWhen = (c: Fact) =>
      c.scenario === f.scenario && JSON.stringify(c.period) === JSON.stringify(f.period);
    const change = cited.find((c) => c.metric === `${f.metric}.change_mom` && sameWhen(c));
    const share = cited.find((c) => c.metric === `${f.metric}.change_mom_pct` && sameWhen(c));
    tiles.push({
      factId: f.id,
      metric: f.metric,
      label: f.label,
      ...(f.term ? { term: f.term } : {}),
      value: f.value,
      unit: f.unit,
      display: displayOf(f),
      when: periodPhrase(f.period),
      scenario: f.scenario,
      ...(f.source.rowsRef ? { rowsRef: f.source.rowsRef } : {}),
      ...(change && isNumberFact(change)
        ? {
            change: {
              factId: change.id,
              value: change.value,
              display: formatFact(change),
              direction: change.value > 0 ? 'up' : change.value < 0 ? 'down' : 'unchanged',
              ...(share && isNumberFact(share) ? { share: formatFact(share) } : {}),
            },
          }
        : {}),
    });
  }
  return tiles;
}

const SCENARIO_NAME: Record<string, string> = {
  base: 'Base',
  best: 'Best',
  worst: 'Worst',
  custom: 'Custom',
};

/** One step per tool call that worked, in plain English, then the check (S11.8.1: "the steps taken"). */
export function stepsFor(
  toolCalls: { name: string; input: unknown; ok: boolean }[],
  checker: { attempts: number; passedFirstTime: boolean },
): string[] {
  const steps: string[] = [];
  for (const call of toolCalls) {
    if (!call.ok) continue;
    const input = (call.input ?? {}) as Record<string, unknown>;
    const metric = typeof input.metric === 'string' ? describeMetric(input.metric) : null;
    // Plain English first, the technical term second (ground rule 7).
    const name = metric ? (metric.term ? `${metric.label} (${metric.term})` : metric.label) : 'your numbers';
    const scenario =
      typeof input.scenario === 'string' && SCENARIO_NAME[input.scenario]
        ? ` on the ${SCENARIO_NAME[input.scenario]} forecast`
        : '';
    const step = (() => {
      switch (call.name) {
        case 'get_metric':
          return `Read ${name}${scenario}.`;
        case 'get_series':
          return `Read ${name} month by month${scenario}.`;
        case 'get_drivers':
          return input.include_change === true
            ? `Looked at what moved ${name} from the month before.`
            : `Looked at what makes up ${name}.`;
        case 'get_source_rows':
          return 'Opened the records behind the number.';
        case 'get_scenarios':
          return 'Read the Base, Best and Worst forecasts side by side.';
        case 'get_assumptions':
          return 'Looked for your Custom assumptions.';
        case 'get_decisions':
          return 'Looked for your past decisions.';
        case 'get_sync_status':
          return 'Checked when your data last synced.';
        case 'get_action_items':
          return 'Looked for your action items.';
        default:
          return null;
      }
    })();
    if (step && !steps.includes(step)) steps.push(step);
  }
  if (steps.length === 0) return [];
  steps.push(
    checker.passedFirstTime
      ? 'Checked every number against your saved data.'
      : 'Checked every number against your saved data, and rewrote the answer to use only saved numbers.',
  );
  return steps;
}

/** The evidence line (S11.8.1, S8.8.2): the rows behind the answer's headline number. */
export interface Evidence extends EvidenceCount {
  /** The headline number's fact (the first tile). */
  factId: string;
  /** "Checked against 1,284 QuickBooks rows and 212 Stripe invoices."; "Built from 403 QuickBooks rows." on a forecast. */
  text: string;
  /** The count facts the text says. */
  factIds: string[];
}

const isForecast = (f: Fact) => f.period.kind === 'forecast' || f.period.kind === 'forecast_month';

/**
 * The line from a stamped evidence pack. QuickBooks rows, then Stripe invoices; Stripe records only when
 * no invoice is behind the number. Null when no row is.
 */
export function evidenceFrom(headline: Fact, pack: FactPack): Evidence | null {
  const of = (name: string) =>
    pack.facts.find(
      (f): f is NumberFact => f.metric === `${headline.metric}.evidence_${name}` && isNumberFact(f),
    );
  const qb = of('quickbooks_rows');
  const rows = of('stripe_rows');
  const invoices = of('stripe_invoices');
  if (!qb || !rows || !invoices) return null;
  const said: NumberFact[] = [];
  const part = (f: NumberFact, one: string, many: string) => {
    said.push(f);
    return `${formatFact(f)} ${f.value === 1 ? one : many}`;
  };
  const parts: string[] = [];
  if (qb.value > 0) parts.push(part(qb, 'QuickBooks row', 'QuickBooks rows'));
  if (invoices.value > 0) parts.push(part(invoices, 'Stripe invoice', 'Stripe invoices'));
  else if (rows.value > 0) parts.push(part(rows, 'Stripe record', 'Stripe records'));
  if (parts.length === 0) return null;
  return {
    factId: headline.id,
    quickbooksRows: qb.value,
    stripeRows: rows.value,
    stripeInvoices: invoices.value,
    // A forecast is built from the rows, not a check of them (Arnav, 2 Dec 2026: "\"Built from 403
    // QuickBooks rows.\""); answers about past numbers keep "Checked against".
    text: `${isForecast(headline) ? 'Built from' : 'Checked against'} ${parts.join(' and ')}.`,
    factIds: said.map((f) => f.id),
  };
}

/** One "What you could do" line (S11.8.1): a read-only suggestion around a figure from the facts. */
export interface Suggestion {
  text: string;
  /** The facts whose figures the suggestion says. */
  factIds: string[];
}

const MAX_SUGGESTIONS = 2;

/** The breakdown facts of one `get_drivers` pack: each part's name and its saved change. */
function moversIn(pack: FactPack): { name: Fact; delta: NumberFact }[] {
  const out: { name: Fact; delta: NumberFact }[] = [];
  for (let i = 1; ; i++) {
    const name = pack.facts.find((f) => f.metric.endsWith(`.driver.${i}.name`));
    if (!name) return out;
    const delta = pack.facts.find(
      (f): f is NumberFact => f.metric.endsWith(`.driver.${i}.delta`) && isNumberFact(f),
    );
    if (delta) out.push({ name, delta });
  }
}

const driversOf = (packs: FactPack[], metrics: string[]) =>
  packs.filter(
    (p) => p.tool === 'get_drivers' && p.facts.some((f) => metrics.some((m) => f.metric.startsWith(`${m}.`))),
  );

/**
 * Fixed rules, in this order, at most two: the biggest rising cost; the biggest drop in MRR; the Base
 * cash-out month against the Worst case; spending that rose, when nothing yet says why.
 */
export function suggestionsFor(cited: Fact[], packs: FactPack[]): Suggestion[] {
  const out: Suggestion[] = [];
  const amount = (f: NumberFact) => formatCents(Math.abs(f.value));

  const costs = driversOf(packs, ['gross_burn'])
    .flatMap(moversIn)
    .filter((m) => m.delta.value > 0);
  const topCost = costs.toSorted((a, b) => b.delta.value - a.delta.value)[0];
  if (topCost)
    out.push({
      text: `Check the spending with ${formatFact(topCost.name)}: it rose ${amount(topCost.delta)} on the month before.`,
      factIds: [topCost.name.id, topCost.delta.id],
    });

  const drops = driversOf(packs, ['mrr', 'arr'])
    .flatMap(moversIn)
    .filter((m) => m.delta.value < 0);
  const topDrop = drops.toSorted((a, b) => a.delta.value - b.delta.value)[0];
  if (topDrop)
    out.push({
      text: `Check in with ${formatFact(topDrop.name)}: their MRR fell ${amount(topDrop.delta)} on the month before.`,
      factIds: [topDrop.name.id, topDrop.delta.id],
    });

  const cashOut = cited.find((f) => f.metric === 'projected_runway_month' && f.scenario === 'base');
  if (cashOut)
    out.push({
      text: `Cash runs out in ${formatFact(cashOut)} on the Base forecast: compare it with the Worst case before you plan new spending.`,
      factIds: [cashOut.id],
    });
  // ADR-0101: Base lasts past the forecast; the Worst case is still the one to check before new spending.
  const positive = cited.find((f) => f.metric === 'cash_flow_positive_month' && f.scenario === 'base');
  if (!cashOut && positive)
    out.push({
      text: `Base turns cash-flow positive by ${formatFact(positive)}: compare it with the Worst case before you plan new spending.`,
      factIds: [positive.id],
    });

  const spendingUp = cited.find(
    (f): f is NumberFact => f.metric === 'gross_burn.change_mom' && isNumberFact(f) && f.value > 0,
  );
  if (spendingUp && costs.length === 0)
    out.push({
      text: `Spending rose ${amount(spendingUp)} on the month before: ask what moved it to see why.`,
      factIds: [spendingUp.id],
    });

  return out.slice(0, MAX_SUGGESTIONS);
}

/** The one offered next step (S11.8.1): a question the founder can tap. It only ever reads. */
export interface NextStep {
  label: string;
  question: string;
}

/**
 * Fixed rules, the first that applies: after a Base forecast figure, the worst case (unless it was
 * read); after only a Worst or Best figure, the Base forecast; after a figure from the books, the
 * records behind it (unless they were opened); then what changed, for the two metrics whose change the
 * engine saves (unless it was read).
 */
export function nextStepFor(cited: Fact[], packs: FactPack[]): NextStep | null {
  const read = packs.flatMap((p) => p.facts);
  const forecast = cited.filter((f) => f.scenario !== 'actual' && !f.metric.startsWith('rules.'));
  if (forecast.some((f) => f.scenario === 'base') && !read.some((f) => f.scenario === 'worst'))
    return { label: 'See the worst case', question: 'When does cash run out in the worst case?' };
  if (forecast.length > 0 && !read.some((f) => f.scenario === 'base'))
    return { label: 'See the Base forecast', question: 'How long is my runway?' };
  const headline = tilesFor(cited, packs)[0];
  if (!headline || headline.scenario !== 'actual') return null;
  // The founder's own question, so it names the number as the chat does: by its term.
  const name = headline.term ?? headline.label;
  if (headline.rowsRef && !packs.some((p) => p.tool === 'get_source_rows')) {
    const when = headline.when.startsWith('in ') ? ` ${headline.when}` : '';
    return { label: 'Show the records behind it', question: `Show me the records behind our ${name}${when}` };
  }
  if (
    INSIGHT_METRICS.includes(headline.metric) &&
    !read.some((f) => f.metric.startsWith(`${headline.metric}.change`))
  )
    return { label: 'See what changed', question: `Why did our ${name} change?` };
  return null;
}

/**
 * One record behind an answer, as a row of the answer card's table (fix, Arnav 5 Dec 2026: "Table with
 * bars": the records are drawn as a table, never strung into a paragraph). Like a tile, every part is a
 * saved fact in the checker's own format; nothing is worked out.
 */
export interface AnswerRecord {
  rowId: string;
  rowsRef?: string;
  /** The vendor or customer, as the books give it; empty when the record names nobody. */
  who: string;
  /** The description on the record ("Expense", "Sales Receipt"). */
  what: string;
  /** "November 1, 2026"; empty when the record has no date. */
  date: string;
  /** The amount in cents; null when the record isn't in US dollars (shown, but left out of totals). */
  amount: number | null;
  /** "$4,800.00", or null with the amount. */
  display: string | null;
}

const MAX_RECORDS = 12;

/**
 * The records the answer read (`get_source_rows`), biggest amount first. Records of $0 are left out: they
 * say nothing a founder can act on. At most twelve.
 */
export function recordsFor(packs: FactPack[]): AnswerRecord[] {
  const byRow = new Map<string, Fact[]>();
  for (const p of packs) {
    if (p.tool !== 'get_source_rows') continue;
    for (const f of p.facts) {
      const id = f.source.rowId;
      if (!id) continue;
      byRow.set(id, [...(byRow.get(id) ?? []), f]);
    }
  }
  const rows: AnswerRecord[] = [];
  for (const [rowId, facts] of byRow) {
    const of = (suffix: string) => facts.find((f) => f.metric.endsWith(suffix));
    const [who, what, when, amount] = [of('.counterparty'), of('.description'), of('.date'), of('.amount')];
    const cents = amount && isNumberFact(amount) ? amount.value : null;
    if (cents === 0) continue;
    const rowsRef = facts.find((f) => f.source.rowsRef)?.source.rowsRef;
    rows.push({
      rowId,
      ...(rowsRef ? { rowsRef } : {}),
      who: who && who.unit === 'text' ? who.value : '',
      what: what && what.unit === 'text' ? what.value : '',
      date: when ? formatFact(when) : '',
      amount: cents,
      display: amount && cents !== null ? formatFact(amount) : null,
    });
  }
  return rows.sort((a, b) => Math.abs(b.amount ?? 0) - Math.abs(a.amount ?? 0)).slice(0, MAX_RECORDS);
}
