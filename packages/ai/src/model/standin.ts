import { formatBp, formatCents, formatFact, periodPhrase } from '../facts/format';
import { describeMetric, type MetricName } from '../facts/catalogue';
import { REWRITE_MARKER } from '../checker/contract';
import { isNumberFact, type Fact, type FactPack, type NumberFact } from '../facts/types';
import { toldMeLine } from '../memory/context';
import { outcomeSentence } from '../memory/outcome';
import { hireWhatIfAsked, isWhatIf } from '../pipeline/clarify';
import { asksAboutCustom } from '../pipeline/scope';
import { recordsFor } from '../pipeline/fuller';
import { outOfCash } from '../run/reader';
import type { ToolResult } from '../tools/toolset';
import type { ModelClient, ModelEvent, ModelMessage, ModelRequest, ToolCall } from './types';

/**
 * The scripted stand-in model (ADR-0024): used in tests, in the eval, and locally when there is no
 * API key. It is not a language model. It works out what is being asked with fixed rules, calls the
 * same tools through the same loop, and writes its answer ONLY from the facts the tools returned.
 * Every answer it writes is marked `standIn: true` in the answer's metadata.
 */

export const STAND_IN_MODEL_ID = 'stand-in-v1';

interface Intent {
  metrics: MetricName[];
  change: boolean;
  /** The question is about what moved from the month before (not only what a number is made of). */
  changeAsked: boolean;
  drivers: boolean;
  series: boolean;
  rows: boolean;
  scenarios: boolean;
  scenario?: 'best' | 'worst';
  custom: boolean;
  decisions: boolean;
  sync: boolean;
  actions: boolean;
  month?: string;
  /** "What changed?" with no number named: what moved every number that has saved movers. */
  allMovers?: true;
  /** A hiring what-if with its people and each person's monthly cost (S11.8.7). */
  hire?: { people: number; monthlyCostUsd: number; startMonth?: string };
  /** Named facts (5 Dec 2026) · a customer, bank account, vendor or plan the question names, for `find_name`. */
  name?: string;
}

/**
 * Words that start a name lookup: "details of Bayview", "tell me about Acme", "look up Pier Nine"; and
 * "how much did Acme pay?", where the name must start with a capital, so "how much does hosting cost?"
 * stays a spending question.
 */
const NAME_ASKED =
  /\b(details? (?:of|on|about|for)|tell me (?:more )?about|info(?:rmation)? (?:on|about)|look up|how much (?:did|has|have|does) )\s*(?:the |my |our )?([^?.!,]{2,80}?)(?:\s+(?:pay|paid|send|sent|spend|spent|cost|charge|bring|brought|owe|have|hold|in|over|last|this|for|during)\b|[?.!,]|$)/i;
/** What a name lookup must not mistake for a name: the numbers Nova already knows by their own words. */
const NOT_A_NAME =
  /^(?:runway|burn|cash|revenue|income|spending|expenses?|costs?|mrr|arr|churn|profit|loss|customers?|vendors?|forecast|scenarios?|next|last|it|this|that|them|us|we|i)\b/i;

/** The name a question asks about, as typed; undefined when it asks about no name. */
export function nameAsked(question: string): string | undefined {
  const m = question.match(NAME_ASKED);
  const name = m?.[2]?.trim();
  if (!name || NOT_A_NAME.test(name)) return undefined;
  if (/^how much/i.test(m![1]!) && !/^[A-Z0-9]/.test(name)) return undefined;
  return name;
}

const COUNT_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  single: 1,
  two: 2,
  'a couple of': 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

/**
 * The hire a founder described, read from their own words only: how many people, what each costs a
 * month (whole dollars), and the start month if they said one. Null when the people or the cost is missing.
 */
function readHire(text: string, startMonth: string | undefined): Intent['hire'] | undefined {
  const q = text.toLowerCase();
  const role =
    '(?:new\\s+)?(?:engineers?|developers?|designers?|salespe(?:rson|ople)|sales reps?|marketers?|recruiters?|people|persons?|staff|employees?|contractors?|interns?|hires?)';
  const digits = q.match(new RegExp(`\\b(\\d{1,2})\\s+${role}\\b`));
  const words = q.match(
    new RegExp(
      `\\b(a couple of|an?|one|single|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\s+${role}\\b`,
    ),
  );
  const people = digits ? Number(digits[1]) : words ? COUNT_WORDS[words[1] as string] : undefined;
  const money = q.match(
    /\$\s?(\d[\d,]*(?:\.\d+)?)\s*(k|thousand)?|\b(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|dollars?|usd)\b/,
  );
  if (!people || !money) return undefined;
  const amount = Number((money[1] ?? money[3] ?? '').replace(/,/g, ''));
  const unit = money[2] ?? money[4] ?? '';
  // The founder's own figure: "10k" is ten thousand dollars, as they wrote it.
  const monthlyCostUsd = Math.round(/^(k|thousand)$/.test(unit) ? amount * 1000 : amount);
  if (!Number.isFinite(monthlyCostUsd)) return undefined;
  return { people, monthlyCostUsd, ...(startMonth ? { startMonth } : {}) };
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

const METRIC_RULES: [RegExp, MetricName[]][] = [
  [
    /runway|how long.{0,30}(cash|money).{0,15}last|run(ning)? out of (cash|money)|when (do|will) we run out|cash[- ]out|(cash|money) (runs?|will run) out|does (our )?(cash|money) run out/,
    [
      'projected_runway_months_from_now',
      'projected_runway_month',
      'cash_flow_positive_month',
      'current_runway_months',
    ],
  ],
  [
    /lowest.{0,25}(cash|balance)|(cash|balance).{0,25}lowest|low point/,
    ['lowest_projected_balance', 'lowest_projected_balance_month'],
  ],
  [/(cash|balance|money).{0,30}(at the )?end of|month[- ]end (cash|balance)/, ['cash_month_end']],
  [/net income|profit|\bloss\b/, ['net_income']],
  [/gross burn/, ['gross_burn']],
  [/operating (net )?burn/, ['operating_net_burn']],
  [/(six|6)[- ]month average|average (net )?(cash )?burn/, ['current_runway_average_net_cash_burn']],
  [/net (cash )?burn/, ['net_cash_burn']],
  [/(?<!net )cash burn|how much (are|did|do) we spen[dt]|total spend|money (going )?out/, ['cash_burn']],
  [
    /stripe.{0,40}(mrr|recurring)|(mrr|recurring).{0,40}stripe/,
    ['mrr', 'stripe_style_mrr', 'stripe_mrr_gap'],
  ],
  [/\bmrr\b|monthly recurring|subscription revenue/, ['mrr']],
  [/\barr\b|annual recurring/, ['arr']],
  [/churn|cancel+ations?|cancel+ed/, ['mrr_churn_rate', 'customer_churn_rate', 'churned_mrr']],
  [
    /concentrat|(biggest|largest|top) customers?|top[- ](five|5)/,
    ['top_customer_concentration', 'top5_concentration'],
  ],
  [/how many (paying |active )?customers|customer count|number of customers/, ['active_customers']],
  [/expansion|upgrades?/, ['expansion_mrr']],
  [/new (mrr|recurring revenue|subscription revenue)/, ['new_mrr']],
  [/contraction|downgrades?/, ['contraction_mrr']],
  [
    /cash (in the bank|balance|on hand)|how much (cash|money) (do|have) we|bank balance|available cash/,
    ['available_cash'],
  ],
  [/growth rate|how fast (are|is) (we|revenue|spending) growing/, ['growth_revenue_raw', 'growth_cost_raw']],
];

function detect(question: string, hireText?: string): Intent {
  const q = question.toLowerCase();
  const metrics: MetricName[] = [];
  for (const [re, names] of METRIC_RULES)
    if (re.test(q)) for (const n of names) if (!metrics.includes(n)) metrics.push(n);
  if (metrics.length === 0 && /\bburn/.test(q)) metrics.push('net_cash_burn');
  if (metrics.length === 0 && /revenue|sales|money (coming |came )?in\b|came in\b/.test(q))
    metrics.push('cash_revenue', 'income');
  if (metrics.length === 0 && /spend|costs?\b|expenses?|hosting|payroll|vendors?/.test(q))
    metrics.push('cash_burn');
  const m = q.match(new RegExp(`\\b(${MONTHS.join('|')})\\s+(\\d{4})\\b`));
  const iso = q.match(/\b(\d{4})-(0[1-9]|1[0-2])\b/);
  const month = m
    ? `${m[2]}-${String(MONTHS.indexOf(m[1] as string) + 1).padStart(2, '0')}`
    : iso
      ? `${iso[1]}-${iso[2]}`
      : undefined;
  const drivers =
    /\bwhy\b|what (drove|caused|is driving|moved|changed)|what'?s (driving|behind)|behind the (increase|change|jump|rise|drop)|\b(biggest|largest|top|most)\b|break(down| it down)|made up of|which (customers?|accounts?|vendors?)/.test(
      q,
    );
  const rows =
    /transactions?|records|rows\b|line items|which (vendors?|customers?)|who (churned|cancel+ed|left)|show me the (charges|payments|bills|invoices)/.test(
      q,
    );
  const changeAsked =
    /\bwhy did\b|went (up|down)|go(es)? (up|down)|increase|decrease|higher|lower|jump|drop|rose|fell|grew|shrank|compared (to|with) last|vs\.? last|month over month|\bchange/.test(
      q,
    );
  const best = /best[- ]case|optimistic/.test(q);
  const worst = /worst[- ]case|pessimistic/.test(q);
  const intent: Intent = {
    metrics,
    change: drivers || changeAsked,
    changeAsked,
    drivers,
    // "Runway if past growth continues" is the forecast runway's name (polish item 4), not a request for a series.
    series:
      /trend(?!s continue)|over time|month by month|each month|last (few|three|six|\d+) months|history of/.test(
        q,
      ),
    rows,
    // Side by side only when the question compares them; one named case reads that case alone.
    scenarios: /scenarios?|side by side|range of outcomes/.test(q) || (best && worst),
    ...(best && !worst
      ? { scenario: 'best' as const }
      : worst && !best
        ? { scenario: 'worst' as const }
        : {}),
    // A what-if needs the Custom scenario (S10): it is read through the same tools, which say what is
    // not available yet, so the answer is honest instead of a guess from today's numbers.
    custom: asksAboutCustom(question) || isWhatIf(question),
    // S12.5.1 · "How did it turn out?", "last time we…": how a saved decision went, from get_decisions.
    decisions:
      /decision|decided|dismiss|what did (i|we) (decide|change)|\bdecide\b|\bturn(ed|s)? out\b|\blast time (i|we)\b/.test(
        q,
      ),
    sync: /up[- ]to[- ]date|\bsync|stale|fresh|how old|last updated|how current/.test(q),
    actions:
      /action (items?|required)|\balerts?\b|needs? (my |our )?attention|what should (i|we) (fix|look at)|to-?do|duplicates?|uncategori[sz]ed/.test(
        q,
      ),
    ...(month ? { month } : {}),
  };
  // "What changed last month?" names no number: read the two the engine saves movers for (S8.8.4,
  // Gross Burn and MRR), with what moved each, instead of saying "I don't have that yet" (piece K).
  if (hireText !== undefined) {
    const hire = readHire(hireText, month);
    return { ...intent, metrics: [], custom: false, scenarios: false, ...(hire ? { hire } : {}) };
  }
  const other = intent.scenarios || intent.custom || intent.decisions || intent.sync || intent.actions;
  const name = other ? undefined : nameAsked(question);
  if (name) return { ...intent, metrics: [], drivers: false, rows: false, series: false, name };
  const whatChanged =
    /\bwhat(?:'s| has| have)? (?:changed|moved|is different)\b|\bwhy did .{0,40}\bchange/.test(q);
  if (metrics.length === 0 && whatChanged && !other && !intent.rows)
    return {
      ...intent,
      metrics: ['gross_burn', 'mrr'],
      change: true,
      changeAsked: true,
      drivers: true,
      allMovers: true,
    };
  return intent;
}

let callSeq = 0;
const call = (name: string, input: Record<string, unknown>): ToolCall => ({
  id: `standin_${++callSeq}`,
  name,
  input,
});

function firstCalls(intent: Intent): ToolCall[] {
  const calls: ToolCall[] = [];
  const month = intent.month ? { month: intent.month } : {};
  if (intent.hire) {
    const { people, monthlyCostUsd, startMonth } = intent.hire;
    calls.push(
      call('try_hire', {
        people,
        monthly_cost_usd: monthlyCostUsd,
        ...(startMonth ? { start_month: startMonth } : {}),
      }),
    );
    return calls;
  }
  if (intent.custom) {
    calls.push(call('get_scenarios', { include_custom: true }), call('get_assumptions', {}));
    return calls;
  }
  if (intent.name) {
    calls.push(call('find_name', { name: intent.name }));
    return calls;
  }
  if (intent.scenarios) calls.push(call('get_scenarios', {}));
  if (intent.series && intent.metrics[0]) calls.push(call('get_series', { metric: intent.metrics[0] }));
  else {
    for (const metric of intent.metrics)
      calls.push(
        call('get_metric', {
          metric,
          ...month,
          ...(intent.scenario ? { scenario: intent.scenario } : {}),
          ...(intent.change ? { include_change: true } : {}),
        }),
      );
  }
  if ((intent.drivers || (intent.rows && !intent.metrics.includes('churned_mrr'))) && intent.metrics[0])
    for (const metric of intent.allMovers ? intent.metrics : [intent.metrics[0]])
      calls.push(
        call('get_drivers', {
          metric,
          ...month,
          ...(intent.changeAsked ? { include_change: true } : {}),
        }),
      );
  if (intent.decisions) calls.push(call('get_decisions', {}));
  if (intent.sync) calls.push(call('get_sync_status', {}));
  if (intent.actions) calls.push(call('get_action_items', { status: 'open' }));
  return calls;
}

interface Seen {
  packs: FactPack[];
  errors: string[];
}

function readResults(messages: ModelMessage[], from: number): Seen {
  const seen: Seen = { packs: [], errors: [] };
  for (const m of messages.slice(from)) {
    if (m.role !== 'tool_results') continue;
    for (const r of m.results) {
      const parsed = JSON.parse(r.content) as ToolResult;
      if (parsed.ok) seen.packs.push(parsed.pack);
      else seen.errors.push(parsed.error.message);
    }
  }
  return seen;
}

/** The second step of "show me the records": open the rows behind the item the question names. */
function followUp(question: string, intent: Intent, seen: Seen): ToolCall[] {
  if (!intent.rows || seen.packs.some((p) => p.tool === 'get_source_rows')) return [];
  const q = question.toLowerCase();
  const facts = seen.packs.flatMap((p) => p.facts);
  const withRows = facts.filter((f) => f.source.rowsRef && !/^[a-z_]+:\d{4}-\d{2}$/.test(f.source.rowsRef));
  const named = withRows.find(
    (f) =>
      f.unit === 'text' &&
      f.value
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length > 3 && q.includes(w)),
  );
  const churn = facts.find((f) => f.metric === 'churned_mrr' && f.source.rowsRef);
  const pick = named ?? churn ?? withRows[0];
  return pick?.source.rowsRef ? [call('get_source_rows', { rows_ref: pick.source.rowsRef })] : [];
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const isNumber = (f: Fact): f is NumberFact => isNumberFact(f);
const SCENARIO_NAME: Record<string, string> = {
  base: 'Base',
  best: 'Best',
  worst: 'Worst',
  custom: 'Custom',
};

function metricSentence(f: Fact, all: Fact[]): string | null {
  if (f.metric.includes('.')) return null; // change facts are folded into their metric's sentence
  // No run-out month: cash lasts past the forecast, and turns cash-flow positive (ADR-0101).
  if (f.metric === 'cash_flow_positive_month')
    return `Cash lasts 24+ months${f.scenario !== 'actual' ? ` on the ${SCENARIO_NAME[f.scenario]} forecast` : ''}${f.scenario === 'base' ? ' if past growth continues' : ''}, and it turns cash-flow positive by ${formatFact(f)}.`;
  const named = f.term ? `${cap(f.label)} (${f.term})` : cap(f.label);
  const where = f.scenario !== 'actual' ? ` on the ${SCENARIO_NAME[f.scenario]} forecast` : '';
  const when = f.period.kind === 'forecast' || f.period.kind === 'none' ? '' : ` ${periodPhrase(f.period)}`;
  const verb = f.scenario === 'actual' && f.period.kind !== 'as_of' ? 'was' : 'is';
  const months =
    f.metric === 'projected_runway_months_from_now' && f.unit === 'count'
      ? ` ${f.value === 1 ? 'month' : 'months'}`
      : '';
  let s = `${named} ${verb} ${formatFact(f)}${months}${when}${where}.`;
  const delta = all.find((c) => c.metric === `${f.metric}.change_mom` && c.scenario === f.scenario);
  const pct = all.find((c) => c.metric === `${f.metric}.change_mom_pct` && c.scenario === f.scenario);
  const samePeriod =
    delta !== undefined &&
    ((f.period.kind === 'month' && delta.period.kind === 'month' && delta.period.month === f.period.month) ||
      (f.period.kind === 'as_of' && delta.period.kind === 'as_of' && delta.period.date === f.period.date));
  if (delta && isNumber(delta) && samePeriod) {
    const dir = delta.value > 0 ? 'up' : delta.value < 0 ? 'down' : 'unchanged';
    const size = formatCents(Math.abs(delta.value));
    const share = pct && isNumber(pct) ? ` (${formatBp(Math.abs(pct.value))})` : '';
    // A figure to date is compared with the whole month before (S8.8.4: "in flight").
    const against =
      f.period.kind === 'as_of' ? ' so far this month, against the month before' : ' from the month before';
    s +=
      dir === 'unchanged'
        ? ` That is unchanged${f.period.kind === 'as_of' ? ' so far this month' : ''} from the month before.`
        : ` That is ${dir} ${size}${share}${against}.`;
  }
  return s;
}

function driverSentences(pack: FactPack): string[] {
  const out: string[] = [];
  const total = pack.facts.find((f) => f.metric.endsWith('.change_mom'));
  const compared = pack.facts.find((f) => f.metric.endsWith('.drivers.compared_to'));
  if (total && isNumber(total) && compared) {
    const dir = total.value >= 0 ? 'up' : 'down';
    // Named by its term (Gross Burn, MRR), so a "what changed?" answer about two numbers stays clear.
    const named = describeMetric(compared.metric.split('.')[0] ?? '').term ?? 'it';
    out.push(
      `Compared with ${formatFact(compared)}, ${named} went ${dir} ${formatCents(Math.abs(total.value))}.`,
    );
  }
  const items: string[] = [];
  const parts: string[] = [];
  const moverNames: string[] = [];
  const partNames: string[] = [];
  for (let i = 1; ; i++) {
    const name = pack.facts.find((f) => f.metric.endsWith(`.driver.${i}.name`));
    if (!name) break;
    const delta = pack.facts.find((f) => f.metric.endsWith(`.driver.${i}.delta`));
    const current = pack.facts.find((f) => f.metric.endsWith(`.driver.${i}.current`));
    if (delta && isNumber(delta)) moverNames.push(formatFact(name));
    else if (current && isNumber(current)) partNames.push(formatFact(name));
    if (delta && isNumber(delta))
      items.push(
        `${formatFact(name)} ${delta.value >= 0 ? 'up' : 'down'} ${formatCents(Math.abs(delta.value))}`,
      );
    // No saved change: the parts as they stand, biggest first (the engine's own figures).
    else if (current && isNumber(current)) {
      const why = current.label.match(/\(([^)]+)\)$/)?.[1];
      parts.push(`${formatFact(name)} ${formatFact(current)}${why ? ` (${why})` : ''}`);
    }
  }
  // The movers and parts are drawn as bars under the answer (fix, 5 Dec 2026): the text names the top two,
  // the chart shows each one with its amount.
  const top = (list: string[]) =>
    list.length === 1 ? list[0]! : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]!}`;
  if (moverNames.length > 0)
    out.push(`It moved most because of ${top(moverNames.slice(0, 2))}; the chart below shows each one.`);
  if (partNames.length > 0)
    out.push(`The biggest parts are ${top(partNames.slice(0, 2))}; the chart below shows each one.`);
  return out;
}

/**
 * The records are drawn as a table under the answer (fix, Arnav 5 Dec 2026: "Table with bars"), so the text
 * only points to it instead of stringing every record into one long sentence.
 */
function rowSentences(pack: FactPack): string[] {
  const shown = recordsFor([pack]);
  if (shown.length === 0) return [];
  return [
    shown.length === 1 ? 'The record behind it is below.' : 'The records behind it are below, biggest first.',
  ];
}

/**
 * A month-by-month series in two sentences: what it shows and the latest month (fix, 5 Dec 2026). Every month
 * is drawn as a bar chart under the answer instead of one sentence a month.
 */
function seriesSentences(pack: FactPack): string[] {
  const points = pack.facts.filter((f) => f.period.kind === 'month' || f.period.kind === 'forecast_month');
  if (points.length < 3)
    return pack.facts.map((f) => metricSentence(f, pack.facts)).filter((x): x is string => !!x);
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const named = first.term ? `${first.label} (${first.term})` : first.label;
  const span = (f: Fact) => periodPhrase(f.period).replace(/^(in|at the end of) /, '');
  return [
    `The chart below shows ${named} month by month, from ${span(first)} to ${span(last)}.`,
    metricSentence(last, pack.facts) ?? '',
  ].filter(Boolean);
}

function scenarioSentences(pack: FactPack): string[] {
  const out: string[] = [];
  const several = new Set(pack.facts.filter((f) => f.scenario !== 'actual').map((f) => f.scenario)).size > 1;
  for (const s of ['base', 'best', 'worst', 'custom'] as const) {
    const of = (metric: string) => pack.facts.find((f) => f.metric === metric && f.scenario === s);
    const runway = of('projected_runway_months_from_now');
    const month = of('projected_runway_month');
    const rev = of('growth_revenue_raw');
    const cost = of('growth_cost_raw');
    const lowest = of('lowest_projected_balance');
    const lowestMonth = of('lowest_projected_balance_month');
    const positive = of('cash_flow_positive_month');
    if (!rev && !runway) continue;
    const months =
      runway && isNumber(runway) ? `${formatFact(runway)} ${runway.value === 1 ? 'month' : 'months'}` : '';
    // ADR-0101 (Spec section 5): no run-out month, and cash-flow positive by a month the engine saved.
    const ifGrowth = s === 'base' ? ' if past growth continues' : '';
    const past = positive
      ? `cash lasts 24+ months${ifGrowth}; it turns cash-flow positive by ${formatFact(positive)}`
      : `cash lasts 24+ months${ifGrowth}`;
    const lasts =
      runway && month
        ? `cash lasts ${months}, until ${formatFact(month)}`
        : outOfCash(pack, `projected_runway_month (${s})`)
          ? 'cash has already run out'
          : lowest && lowestMonth
            ? `${past}; the lowest balance is ${formatFact(lowest)}, in ${formatFact(lowestMonth)}`
            : past;
    const growth =
      rev && cost
        ? `, with revenue growing ${formatFact(rev)} a month and expenses growing ${formatFact(cost)} a month`
        : '';
    // With more than one case the growth rates sit in the table under the answer (fix, 5 Dec 2026).
    out.push(`${SCENARIO_NAME[s]}: ${lasts}${several ? '' : growth}.`);
  }
  return out;
}

/** Keys like `whatif.v2` or `decision.d-103`, in the order the tool gave them (newest first). */
const keysOf = (pack: FactPack, prefix: RegExp): string[] => [
  ...new Set(pack.facts.map((f) => f.metric.match(prefix)?.[0]).filter((k): k is string => !!k)),
];

/** Fixed words (unit text) are said as they are; anything else through its format. */
const say = (f: Fact): string => (f.unit === 'text' ? f.value : formatFact(f));

/** A saved what-if, version by version (S10's store via get_assumptions): every value is a fact. */
function whatIfSentences(pack: FactPack): string[] {
  return keysOf(pack, /^whatif\.v\d+/).map((key, i) => {
    const of = (suffix: string) => pack.facts.find((f) => f.metric === `${key}.${suffix}`);
    const [version, savedOn, reason] = [of('version'), of('saved_on'), of('reason')];
    const head = `${i === 0 ? 'Your saved what-if' : 'Before that'}${version ? `, version ${formatFact(version)}` : ''}${savedOn ? `, saved on ${formatFact(savedOn)}` : ''}${reason ? `, with the reason ${formatFact(reason)}` : ''}`;
    const rate = (suffix: string, words: string) => {
      const f = of(suffix);
      if (!f) return null;
      return f.unit === 'text' ? `${words} ${f.value}` : `${words} ${formatFact(f)} a month`;
    };
    const choices = [
      rate('revenue_growth', 'revenue growth'),
      rate('cost_growth', 'expense growth'),
      rate('cap_first_year', 'first-year cap:'),
      rate('cap_second_year', 'second-year cap:'),
    ].filter((c): c is string => c !== null);
    const hires = pack.facts
      .filter((f) => f.metric.startsWith(`${key}.hire.`) && f.metric.endsWith('.people'))
      .map((people) => {
        const line = people.metric.slice(0, -'.people'.length);
        const cost = pack.facts.find((f) => f.metric === `${line}.monthly_cost`);
        const start = pack.facts.find((f) => f.metric === `${line}.start_month`);
        return `${formatFact(people)} ${isNumber(people) && people.value === 1 ? 'person' : 'people'}${cost ? ` at ${formatFact(cost)} a month each` : ''}${start ? ` from ${formatFact(start)}` : ''}`;
      });
    const noHires = of('hires');
    if (hires.length > 0) choices.push(`hiring ${hires.join(' and ')}`);
    else if (noHires) choices.push(say(noHires));
    return `${head}: ${choices.join('; ')}.`;
  });
}

/**
 * Named facts (5 Dec 2026) · each name `find_name` found: what it is, its saved yearly total when there is
 * one, its latest figure, and its months, every value a saved fact (the stand-in never adds them up).
 */
function namedSentences(pack: FactPack): string[] {
  if (pack.facts.length === 0)
    return pack.missing
      .filter((m) => m.kind === 'metric_unavailable')
      .map((m) => `${m.message}${m.fix ? ` ${m.fix}` : ''}`);
  return keysOf(pack, /^named\.\d+/).map((key) => {
    const start = pack.facts.findIndex((f) => f.metric === `${key}.name`);
    const next = pack.facts.findIndex((f, i) => i > start && /^named\.\d+\.name$/.test(f.metric));
    const own = pack.facts.slice(start, next === -1 ? undefined : next);
    const name = own.find((f) => f.metric === `${key}.name`)!;
    const kind = own.find((f) => f.metric === `${key}.kind`);
    const figures = own.filter((f) => f.metric.includes(':') && isNumber(f));
    const groups = [...new Set(figures.map((f) => f.metric.slice(0, f.metric.indexOf(':'))))];
    const parts = groups.map((family) => {
      const of = figures.filter((f) => f.metric.startsWith(`${family}:`));
      const label = (of[0]!.label.split('": ')[1] ?? of[0]!.label).replace(
        / in the month$| at the end of the month$/,
        '',
      );
      if (of.length === 1) return `${cap(label)}: ${formatFact(of[0]!)} ${periodPhrase(of[0]!.period)}`;
      const months = of
        .toReversed()
        .map((f) => `${periodPhrase(f.period)} ${formatFact(f)}`)
        .join('; ');
      return `${cap(label)}, newest first: ${months}`;
    });
    return `${formatFact(name)}${kind ? ` is ${say(kind)}` : ''}. ${parts.join('. ')}.`;
  });
}

/** A hire tried by the engine (S11.8.7): what was tried, then the line it worked out, beside Base. */
function hireSentences(pack: FactPack): string[] {
  const of = (metric: string, scenario = 'custom') =>
    pack.facts.find((f) => f.metric === metric && f.scenario === scenario);
  const people = of('hire_trial.people');
  const cost = of('hire_trial.monthly_cost');
  const start = of('hire_trial.start_month');
  if (!people || !cost) return [];
  const who = `${formatFact(people)} ${isNumber(people) && people.value === 1 ? 'person' : 'people'}`;
  const tried = `Hiring ${who} at ${formatFact(cost)} a month each${start ? ` from ${formatFact(start)}` : ''}`;
  const month = of('hire_trial.projected_runway_month');
  const months = of('hire_trial.projected_runway_months_from_now');
  const lowest = of('hire_trial.lowest_projected_balance');
  const lowestMonth = of('hire_trial.lowest_projected_balance_month');
  const positive = of('hire_trial.cash_flow_positive_month');
  const past = positive
    ? `cash would last 24+ months if past growth continues, and it would turn cash-flow positive by ${formatFact(positive)}`
    : 'cash would last 24+ months if past growth continues';
  const outcome =
    month && months
      ? `cash would run out in ${formatFact(month)}, ${formatFact(months)} ${isNumber(months) && months.value === 1 ? 'month' : 'months'} from now`
      : outOfCash(pack, 'hire_trial.projected_runway_month')
        ? 'cash has already run out'
        : lowest && lowestMonth
          ? `${past}; the lowest balance would be ${formatFact(lowest)}, in ${formatFact(lowestMonth)}`
          : 'I could not work out the line';
  const baseMonth = of('projected_runway_month', 'base');
  const basePositive = of('cash_flow_positive_month', 'base');
  const base = baseMonth
    ? ` On Base, without the hire, cash runs out in ${formatFact(baseMonth)}.`
    : basePositive
      ? ` On Base, without the hire, cash lasts 24+ months if past growth continues, and turns cash-flow positive by ${formatFact(basePositive)}.`
      : '';
  return [`${tried}: ${outcome} (a what-if, nothing saved).${base}`];
}

/** The decisions history in fixed words, newest first, each reason quoted. */
function decisionSentences(pack: FactPack): string[] {
  return keysOf(pack, /^decision\.[^.]+/).map((key) => {
    const of = (suffix: string) => pack.facts.find((f) => f.metric === `${key}.${suffix}`);
    const [date, summary, reason] = [of('date'), of('summary'), of('reason')];
    // S12.5.1 · For a saved what-if, how it turned out: every number a saved fact (`outcomeSentence`).
    const outcome = outcomeSentence(pack, key);
    return `${date ? `On ${formatFact(date)}: ` : ''}${summary ? say(summary) : 'A decision.'}${reason ? ` The reason given: ${formatFact(reason)}.` : ''}${outcome ? ` ${outcome}` : ''}`;
  });
}

/** The most items one answer says; the Alerts page shows them all. */
const ITEMS_SAID = 5;

/** What needs the founder, in the saved words, most urgent first (the order the tool gives). */
function actionSentences(pack: FactPack): string[] {
  if (pack.facts.length === 0) return [];
  const keys = keysOf(pack, /^action\.[^.]+/);
  if (keys.length === 0)
    return ['Nothing needs your attention right now: the checks on your books found nothing open.'];
  const lines = keys.slice(0, ITEMS_SAID).map((key) => {
    const of = (suffix: string) => pack.facts.find((f) => f.metric === `${key}.${suffix}`);
    const [title, message, fix] = [of('title'), of('message'), of('fix')];
    const ended = (f: Fact) => `${say(f)}${/[.?!]$/.test(say(f)) ? '' : '.'}`;
    return [title, message]
      .filter((f): f is Fact => f !== undefined)
      .map(ended)
      .concat(fix ? [`What to do: ${ended(fix)}`] : [])
      .join(' ');
  });
  return keys.length > ITEMS_SAID ? [...lines, 'The rest are on the Alerts page.'] : lines;
}

function missingSentences(packs: FactPack[], hasForecast: boolean): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of packs)
    for (const m of p.missing) {
      if (m.kind === 'metric_unavailable' || m.kind === 'no_run') continue;
      // Records not in US dollars: a bookkeeping note the card shows under the answer, not news for the
      // founder in every answer (fix, 5 Dec 2026).
      if (m.kind === 'non_usd_left_out') continue;
      if (m.kind === 'lower_confidence_months' && !hasForecast) continue;
      if (seen.has(m.message)) continue;
      seen.add(m.message);
      const backing =
        m.kind === 'lower_confidence_months'
          ? ''
          : m.facts.map((f) => `${f.label}: ${formatFact(f)}`).join('; ');
      out.push(`${m.message}${backing ? ` (${backing}.)` : ''}${m.fix ? ` ${m.fix}` : ''}`);
    }
  return out;
}

const HELP =
  'I can answer questions about your runway, burn, cash, revenue, subscriptions, churn and what changed.';

export function composeStandInAnswer(question: string, seen: Seen): string {
  const lines: string[] = [];
  for (const pack of seen.packs) {
    switch (pack.tool) {
      case 'get_metric':
        for (const f of pack.facts) {
          const s = metricSentence(f, pack.facts);
          if (s) lines.push(s);
        }
        break;
      case 'get_series':
        lines.push(...seriesSentences(pack));
        break;
      case 'get_drivers':
        lines.push(...driverSentences(pack));
        break;
      case 'get_source_rows':
        lines.push(...rowSentences(pack));
        break;
      case 'try_hire':
        lines.push(...hireSentences(pack));
        break;
      case 'find_name':
        lines.push(...namedSentences(pack));
        break;
      case 'get_scenarios':
        lines.push(...scenarioSentences(pack));
        break;
      case 'get_assumptions':
        lines.push(...whatIfSentences(pack));
        break;
      case 'get_decisions':
        lines.push(...decisionSentences(pack));
        break;
      case 'get_sync_status':
        for (const f of pack.facts) lines.push(`${cap(f.label)}: ${formatFact(f)}.`);
        break;
      case 'get_action_items':
        lines.push(...actionSentences(pack));
        break;
    }
  }
  const unique = [...new Set(lines)];
  const facts = seen.packs.flatMap((p) => p.facts);
  const hasForecast = facts.some((f) => f.scenario !== 'actual');
  const notes = missingSentences(seen.packs, hasForecast);
  if (unique.length === 0) {
    const reasons = [
      ...new Set([
        ...seen.packs.flatMap((p) => p.unavailable.map((u) => u.reason)),
        ...seen.packs.flatMap((p) =>
          p.missing.filter((m) => m.kind === 'no_run').map((m) => `${m.message} ${m.fix ?? ''}`.trim()),
        ),
        ...notes,
      ]),
    ];
    return `I don't have that yet. ${reasons.length > 0 ? reasons.join(' ') : HELP}`;
  }
  // The data's date shows on the card under the answer (fix, 5 Dec 2026), so the text no longer ends with it.
  const tail = notes.length > 0 ? ` Worth knowing: ${notes.join(' ')}` : '';
  return `${unique.join(' ')}${tail}`.trim();
}

export class StandInModel implements ModelClient {
  readonly id = STAND_IN_MODEL_ID;
  readonly standIn = true;

  async *stream(request: ModelRequest): AsyncIterable<ModelEvent> {
    const usage = { inputTokens: 0, outputTokens: 0 };
    let at = -1;
    request.messages.forEach((m, i) => {
      if (m.role === 'user' && !m.content.startsWith(REWRITE_MARKER)) at = i;
    });
    const asked = request.messages[at];
    const question = asked?.role === 'user' ? asked.content : '';
    // The conversation before this question, so a reply to "What will each person cost?" joins its hire.
    const history = request.messages
      .slice(0, Math.max(at, 0))
      .flatMap((m): { role: 'user' | 'assistant'; text: string }[] =>
        m.role === 'user'
          ? m.content.startsWith(REWRITE_MARKER)
            ? []
            : [{ role: 'user', text: m.content }]
          : m.role === 'assistant' && m.text
            ? [{ role: 'assistant', text: m.text }]
            : [],
      );
    const intent = detect(question, hireWhatIfAsked(question, history));
    const seen = readResults(request.messages, at + 1);
    const called = seen.packs.length + seen.errors.length > 0;

    const calls = called ? followUp(question, intent, seen) : firstCalls(intent);
    if (calls.length > 0) {
      for (const c of calls) yield { type: 'tool_call', call: c };
      yield { type: 'done', stop: 'tool_use', usage };
      return;
    }
    const answered = composeStandInAnswer(question, seen);
    // S12.3.4 · Arnav, 4 Dec 2026: the free stand-in shows one memory it was given ("Yes, one "You told me" line").
    const told = /^I don't have that yet/.test(answered) ? null : toldMeLine(request.system);
    const text = told ? `${answered} ${told}` : answered;
    for (const piece of text.match(/[^.!?]+[.!?]*\s*/g) ?? [text]) yield { type: 'text_delta', text: piece };
    yield { type: 'done', stop: 'end', usage };
  }
}
