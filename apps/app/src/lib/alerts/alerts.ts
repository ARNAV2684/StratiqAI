/**
 * The redesign, step 7 · What needs the founder, as the screens show it: Alerts, Command Center's "Action
 * required" and the menu's count all read this one list.
 *
 * - A real company's list is what the checks on its books found (`facts.alerts`, S13), in their own words.
 * - The practice company's is its made-up list (`facts.actions`).
 *
 * Pure: an amount is a saved row looked up, never worked out (rule 6).
 */
import type { OpenItem } from '@stratiq/db/action-items';
import {
  findResult,
  type ActionFact,
  type AlertFact,
  type AlertView,
  type SavedRun,
  type Scenario,
} from '@stratiq/mock-run';
import { cents } from '@stratiq/ui/nova';
import { hasRunFacts } from '@/lib/run/company-run';

/** Act now, look when you can, nothing to do but good to know, and good news. */
export type AlertLevel = 'act' | 'look' | 'note' | 'good';

export interface AlertEntry {
  id: string;
  level: AlertLevel;
  /** Its amount or count, already written; null when it has none. */
  figure: string | null;
  title: string;
  text: string;
  /** What to do about it; null when there is nothing to say. */
  next: string | null;
  /** The separate places, when several findings of one check read as one ("5 accounts"). */
  places: { id: string; title: string; text: string }[];
  /** Where to look: a page of the app, or the records behind a saved number. */
  look: { kind: 'page'; to: string; label: string } | Extract<AlertView, { kind: 'records' }> | null;
  /** The practice company's own item, for its pretend button. */
  practice: ActionFact | null;
}

const obj = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** The same pages the morning email's buttons open (`packages/jobs`, `itemLink`). */
const PAGES: Record<Extract<AlertView, { kind: 'page' }>['page'], { to: string; label: string }> = {
  connections: { to: '/connections', label: 'Open Connections' },
  cash: { to: '/forecast', label: 'Open Cash Forecast' },
  forecast: { to: '/forecast', label: 'Open Cash Forecast' },
  revenue: { to: '/revenue', label: 'Open Revenue' },
};
const SCENARIOS: readonly Scenario[] = ['', 'base', 'best', 'worst'];

/** A saved item's "look at it" target, or null when the screens don't know it. */
export function alertView(target: unknown): AlertView | null {
  const v = obj(target);
  if (v?.kind === 'page') {
    const page = (Object.keys(PAGES) as (keyof typeof PAGES)[]).find((p) => p === v.page);
    return page ? { kind: 'page', page } : null;
  }
  const scenario = SCENARIOS.find((s) => s === v?.scenario);
  if (
    v?.kind === 'records' &&
    typeof v.metric === 'string' &&
    typeof v.period === 'string' &&
    scenario !== undefined
  )
    return { kind: 'records', metric: v.metric, period: v.period, scenario };
  return null;
}

/** A saved item as the run carries it. */
export const alertFact = ({ viewTarget, ...item }: OpenItem): AlertFact => ({
  ...item,
  view: alertView(viewTarget),
});

/** Dollars, with the cents when there are any, so the amount reads as it does in the item's own sentence. */
export function exactCents(amount: number): string {
  if (Number.isInteger(amount / 100)) return cents(amount);
  const body = (Math.abs(amount) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '−' : ''}$${body}`;
}

/** The saved row that holds an item's amount. */
function amountOf(run: SavedRun, a: AlertFact): string | null {
  if (a.view?.kind !== 'records') return null;
  const metric =
    a.rule === 'revenue_gap'
      ? 'revenue_check_gap'
      : ['possible_duplicate', 'possible_double_refund', 'good_news'].includes(a.rule)
        ? a.view.metric
        : null;
  const row = metric === null ? undefined : findResult(run, metric, a.view.period, a.view.scenario);
  return row?.unit === 'cents' && row.value !== null ? exactCents(row.value) : null;
}

/**
 * The checks' advice was written for a list that can dismiss an item. This one can't yet, so the advice says
 * there's nothing to do instead of pointing at a button that isn't there.
 */
export const advice = (fix: string): string =>
  fix
    .replace(/ ?Dismiss it with a reason if you know about it\./, '')
    .replace('; dismiss this with that reason', ', and there’s nothing to do')
    .replace(/dismiss this(?: with a reason)?/, 'there’s nothing to do');

const LEVEL: Record<AlertFact['priority'], AlertLevel> = {
  high: 'act',
  medium: 'look',
  low: 'note',
  good_news: 'good',
};

/** One check's several findings, in one entry's words. The places keep their own. */
const SEVERAL: Record<string, { many: string; title: string; text: string }> = {
  rollforward_breaks: {
    many: 'accounts',
    title: 'Balances in your books don’t add up',
    text: 'The balances we read for these accounts don’t add up from one entry to the next. Numbers that use them may be off.',
  },
  pnl_tieout_mismatches: {
    many: 'lines',
    title: 'Your books don’t match QuickBooks’ own report',
    text: 'Some lines we read come out different from QuickBooks’ own profit and loss report.',
  },
  cash_tieout_mismatches: {
    many: 'months',
    title: 'Cash doesn’t match QuickBooks',
    text: 'Our cash at the end of these months is different from QuickBooks’ balance sheet.',
  },
};
const SEVERAL_FIX =
  'Press “Refresh now” on Connections first: an entry edited in QuickBooks during a sync can cause this. If it stays, check the places below in QuickBooks, and tell us.';

const lookAt = (view: AlertView | null): AlertEntry['look'] =>
  view?.kind === 'page' ? { kind: 'page', ...PAGES[view.page] } : view;

/** The check whose findings read as one entry, or null. */
const checkOf = (a: AlertFact): string | null =>
  a.rule === 'data_check_failed' && a.view?.kind === 'records' && SEVERAL[a.view.metric]
    ? a.view.metric
    : null;

function one(run: SavedRun, a: AlertFact): AlertEntry {
  const good = a.priority === 'good_news';
  return {
    id: a.id,
    level: LEVEL[a.priority],
    figure: amountOf(run, a),
    // A good-news item's title is only "Good news": its sentence is the news.
    title: good ? a.message : a.title,
    text: good ? '' : a.message,
    next: good ? null : advice(a.fix) || null,
    places: [],
    look: lookAt(a.view),
    practice: null,
  };
}

function realEntries(run: SavedRun, alerts: readonly AlertFact[]): AlertEntry[] {
  return alerts.flatMap((a) => {
    const check = checkOf(a);
    const same = check === null ? [a] : alerts.filter((b) => checkOf(b) === check);
    if (check === null || same.length === 1) return [one(run, a)];
    if (same[0] !== a) return [];
    const words = SEVERAL[check]!;
    return [
      {
        ...one(run, a),
        id: `${a.rule}:${check}`,
        figure: `${same.length} ${words.many}`,
        title: words.title,
        text: words.text,
        next: SEVERAL_FIX,
        places: same.map((b) => ({ id: b.id, title: b.title, text: b.message })),
      },
    ];
  });
}

const practiceEntry = (a: ActionFact): AlertEntry => ({
  id: a.id,
  level: a.kind === 'good_news' ? 'good' : LEVEL[a.priority],
  figure: a.amount === null ? null : cents(a.amount),
  title: a.title,
  text: a.why,
  next: a.next_step,
  places: [],
  look: null,
  practice: a,
});

/** What needs the founder, most urgent first; null when the list couldn't be read. */
export function alertEntries(run: SavedRun): AlertEntry[] | null {
  if (hasRunFacts(run)) return run.facts.actions.map(practiceEntry);
  return run.facts.alerts ? realEntries(run, run.facts.alerts) : null;
}

/** The ones that need the founder: not the notes, and not the good news. */
export const needsYou = (entries: readonly AlertEntry[]): AlertEntry[] =>
  entries.filter((e) => e.level === 'act' || e.level === 'look');
