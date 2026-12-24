import type { Fact, FactPack, MissingItem, Period, Scenario } from '../facts/types';
import { OUT_OF_CASH, type NotYet, type RunReader } from '../run/reader';
import type { ActionItem, AssumptionRow, DecisionEvent, NamedKind, RunHeader, RunKind } from '../run/types';
import { describeMetric } from '../facts/catalogue';
import { TOOL_DEFINITIONS, validateToolInput } from './definitions';
import type { InputError, ToolDefinition, ToolName } from './definitions';
import { dateFact, factFromMetricRow, numberFact, ruleFacts, stampOf, textFact } from './facts-from-run';
import { noRunMissing, whatsMissing } from './missing';
import { decisionOutcomeFacts } from '../memory/outcome';

/** "Not available yet": a tool whose data arrives with a later piece of work says so plainly. */
export function notYetItem(n: NotYet): MissingItem {
  return { kind: 'not_available_yet', message: n.message, ...(n.fix ? { fix: n.fix } : {}), facts: [] };
}

/** Thrown when data for another company reaches the tools. It should never happen; it is never caught. */
export class CompanyScopeError extends Error {
  constructor(what: string) {
    super(`Company scope violation: ${what}`);
    this.name = 'CompanyScopeError';
  }
}

export type ToolResult =
  | { ok: true; pack: FactPack }
  | {
      ok: false;
      error: InputError | { code: 'unknown_tool' | 'custom_not_allowed' | 'not_found'; message: string };
    };

export interface ToolsetOptions {
  /** The signed-in company. Fixed for the life of the toolset; no tool input can change it. */
  companyId: string;
  reader: RunReader;
  /** Injected clock, used only to tell whether a sync is stale. */
  now: () => Date;
  /**
   * Whether Custom scenario facts may be read. False unless the founder asked about the Custom
   * scenario, so a question about current numbers can never be answered from Custom (S11.2.5).
   */
  allowCustom?: boolean;
  /** Called when a tool input tries to name a company (for the admin log). */
  onScopeViolation?: (tool: string, input: unknown) => void;
}

export interface Toolset {
  readonly definitions: readonly ToolDefinition[];
  execute(name: string, input: unknown): Promise<ToolResult>;
  /**
   * S11.8.1 · The rows behind one fact's number (S8.8.2), as a stamped pack of counts, for the answer's
   * evidence line. Not a tool the model can call; null when the fact's run is not the latest saved run
   * or the reader can't count.
   */
  evidence(fact: Fact): Promise<FactPack | null>;
}

const FORECAST_METRICS = new Set([
  'projected_runway_months_from_now',
  'projected_runway_month',
  'lowest_projected_balance',
  'lowest_projected_balance_month',
  'cash_flow_positive_month',
  'forecast_ending_cash',
  'growth_revenue_raw',
  'growth_cost_raw',
]);

/** Base's window, in monthly changes (rules.md section 11, ADR-0111). */
const BASE_CHANGES = 12;

const SCENARIO_NAME = { base: 'Base', best: 'Best', worst: 'Worst', custom: 'Custom' } as const;

/** Most urgent first, good news last. */
const ITEM_PRIORITIES = ['high', 'medium', 'low', 'good_news'] as const;
const PRIORITY_WORDS: Record<ActionItem['priority'], string> = {
  high: 'high priority',
  medium: 'medium priority',
  low: 'low priority',
  good_news: 'good news',
};
/** The most items handed over; the counts always cover the whole list. */
const ITEMS_READ = 20;

/** S12.5.1 · At most this many saved what-ifs get their outcome read (the store's own cap). */
const OUTCOMES_READ = 20;

/** Nothing saved yet: said plainly, with where to try one (S11.1.3). Holds no numbers. */
const NO_SAVED_WHAT_IF: MissingItem = {
  kind: 'no_saved_what_if',
  message: "You haven't saved a what-if yet.",
  fix: 'You can try one in the Decision Lab and save it with a reason.',
  facts: [],
};
const NO_DECISIONS: MissingItem = {
  kind: 'no_decisions',
  message: 'No decisions are recorded yet.',
  fix: 'Saving a what-if with a reason, or confirming a bank account, adds one.',
  facts: [],
};

/** Named facts (5 Dec 2026) · what a name found by `find_name` is, in fixed words. */
const NAMED_KIND_WORDS: Record<NamedKind, string> = {
  customer_money_in: 'a customer in QuickBooks who paid money in',
  bank_account: 'a bank account',
  vendor: 'a vendor you spent money with',
  spending_category: 'a spending account in your books',
  subscription_customer: 'a subscription customer in Stripe',
  subscription_plan: 'a subscription plan in Stripe',
};
/** Nothing in the saved numbers has that name. Holds no numbers and never repeats what was typed. */
const NO_SUCH_NAME: MissingItem = {
  kind: 'metric_unavailable',
  message:
    'No customer, bank account, vendor, spending account or plan with that name is in your saved numbers.',
  fix: 'Check the spelling, or ask about it the way it is named in QuickBooks or Stripe.',
  facts: [],
};
const NAMES_NOT_YET: NotYet = {
  message: 'Looking up a name in your numbers is not available yet.',
  arrives: 'a reader that can look names up (named facts, 5 Dec 2026)',
};

/** The inputs a what-if may change, in the founder's words (S10.1.3). */
const INPUT_WORDS: Record<string, string> = {
  revenue_growth: 'revenue growth',
  cost_growth: 'expense growth',
  cap_first_year: 'the first-year growth cap',
  cap_second_year: 'the second-year growth cap',
  hires: 'hires',
};

const listWords = (items: string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** One history entry in fixed words, never the model's. Holds no number but the version. */
function decisionSummary(d: DecisionEvent, version: number | undefined): string {
  switch (d.kind) {
    case 'assumptions_saved': {
      const changed = (d.changes ?? []).map((c) => INPUT_WORDS[c] ?? 'another input');
      const v = version === undefined ? '' : ` (version ${version})`;
      return `Saved a what-if${v}${changed.length > 0 ? `, changing ${listWords(changed)}` : ''}.`;
    }
    case 'item_dismissed':
      return 'Dismissed an item in Action required.';
    case 'bank_account_confirmed':
      return d.answer === false
        ? "Said a bank account is not the company's."
        : "Confirmed a bank account as the company's own.";
  }
}

/**
 * A saved what-if version as facts, scenario Custom: its number, date and reason, and each choice. A
 * choice left out is said in words ("the same as Base", "the standard cap"), never as a number.
 */
function whatIfFacts(run: RunHeader, a: AssumptionRow, inUse: boolean): Fact[] {
  const key = `whatif.v${a.version}`;
  const x = { scenario: 'custom' as const };
  const which = inUse ? 'your saved what-if' : `what-if version ${a.version}`;
  const rate = (name: string, value: number | null, words: string, otherwise: string): Fact =>
    value === null
      ? textFact(run, `${key}.${name}`, otherwise, { ...x, label: `${words} in ${which}` })
      : numberFact(run, `${key}.${name}`, 'ppm', value, { ...x, label: `${words} a month in ${which}` });
  const c = a.choices;
  const out: Fact[] = [
    numberFact(run, `${key}.version`, 'count', a.version, {
      ...x,
      label: inUse ? 'the version in use' : 'an earlier version',
    }),
    dateFact(run, `${key}.saved_on`, a.effectiveAt.slice(0, 10), { ...x, label: 'when it was saved' }),
    textFact(run, `${key}.reason`, a.reason, { ...x, label: 'the reason given' }),
    rate('revenue_growth', c.revenueGrowthPpm, 'revenue growth', 'the same as Base'),
    rate('cost_growth', c.costGrowthPpm, 'expense growth', 'the same as Base'),
    rate('cap_first_year', c.capFirstYearPpm, 'the first-year growth cap', 'the standard cap'),
    rate('cap_second_year', c.capSecondYearPpm, 'the second-year growth cap', 'the standard cap'),
  ];
  if (c.hires.length === 0)
    out.push(textFact(run, `${key}.hires`, 'no hires', { ...x, label: `hires in ${which}` }));
  c.hires.forEach((h, i) => {
    const line = `${key}.hire.${i + 1}`;
    out.push(
      numberFact(run, `${line}.people`, 'count', h.people, { ...x, label: `people in hire line ${i + 1}` }),
      numberFact(run, `${line}.monthly_cost`, 'cents', h.monthlyCostCents, {
        ...x,
        label: `the monthly cost of each person in hire line ${i + 1}`,
      }),
      // `YYYY-MM` as the engine's yyyymm number: the same month, written without its dash.
      numberFact(run, `${line}.start_month`, 'yyyymm', Number(h.startMonth.replace('-', '')), {
        ...x,
        label: `the month hire line ${i + 1} starts`,
      }),
    );
  });
  return out;
}

/**
 * Which forecast month a `yyyymm` month is (1 = the month the run's data ends in, where the forecast
 * starts): a position on the calendar, never a business number.
 */
function forecastIndex(run: RunHeader, yyyymm: number): number {
  const [y, m] = run.dataAsOf.split('-').map(Number) as [number, number];
  return (Math.trunc(yyyymm / 100) - y) * 12 + ((yyyymm % 100) - m) + 1;
}

/** The month after the run's data ends (`YYYY-MM`): "next month" for a hire with no start month. */
function nextMonth(run: RunHeader): string {
  const [y, m] = run.dataAsOf.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

const ASSUMED_START: MissingItem = {
  kind: 'assumed_start_month',
  message: "You didn't say when they start, so I used next month.",
  facts: [],
};

const TRIAL_FAILED: MissingItem = {
  kind: 'metric_unavailable',
  message: "I couldn't try that hire on your numbers.",
  facts: [],
};

const CUSTOM_REFUSED =
  'Custom scenario numbers are only available when the founder asks about the Custom scenario. ' +
  'Answer questions about current numbers from the actual and Base figures.';

export function createToolset(options: ToolsetOptions): Toolset {
  const { companyId, reader, now } = options;
  const allowCustom = options.allowCustom === true;

  const own = <T extends { companyId: string }>(rows: T[], what: string): T[] => {
    for (const r of rows) if (r.companyId !== companyId) throw new CompanyScopeError(what);
    return rows;
  };

  async function runFor(kind: RunKind): Promise<RunHeader | null> {
    const run = await reader.latestRun(companyId, kind);
    if (run && run.companyId !== companyId) throw new CompanyScopeError('run header');
    return run;
  }

  async function pack(
    tool: ToolName,
    run: RunHeader,
    facts: Fact[],
    extra: Partial<Pick<FactPack, 'unavailable' | 'page'>> & { extraMissing?: MissingItem[] } = {},
  ): Promise<ToolResult> {
    const sync = await reader.syncStatus(companyId);
    const forecast = facts.some((f) => f.scenario !== 'actual' || FORECAST_METRICS.has(f.metric));
    return {
      ok: true,
      pack: {
        tool,
        companyScope: 'bound',
        stamp: stampOf(run),
        facts,
        rules: ruleFacts(run),
        unavailable: extra.unavailable ?? [],
        missing: [
          ...whatsMissing({
            run,
            sync,
            now: now(),
            forecast,
            scenarios: new Set(facts.map((f) => f.scenario)),
          }),
          ...(extra.extraMissing ?? []),
        ],
        ...(extra.page ? { page: extra.page } : {}),
      },
    };
  }

  const emptyPack = (tool: ToolName): ToolResult => ({
    ok: true,
    pack: {
      tool,
      companyScope: 'bound',
      stamp: null,
      facts: [],
      rules: [],
      unavailable: [],
      missing: [noRunMissing()],
    },
  });

  /** Which run a scenario reads from; Custom needs permission. */
  async function runForScenario(s: Scenario | undefined): Promise<RunHeader | null | 'custom_refused'> {
    if (s === 'custom') return allowCustom ? runFor('custom') : 'custom_refused';
    return runFor('standard');
  }

  const withheld = (run: RunHeader, metric: string) => run.unavailable.filter((u) => u.metric === metric);

  const handlers: Record<ToolName, (v: Record<string, string | number | boolean>) => Promise<ToolResult>> = {
    async get_metric(v) {
      const scenario = v.scenario as Scenario | undefined;
      const run = await runForScenario(scenario);
      if (run === 'custom_refused')
        return { ok: false, error: { code: 'custom_not_allowed', message: CUSTOM_REFUSED } };
      if (!run) return emptyPack('get_metric');
      const metric = String(v.metric);
      const rows = await reader.metrics(companyId, run.runId, {
        metric,
        ...(v.month ? { month: String(v.month) } : {}),
        ...(scenario ? { scenario } : {}),
        includeChange: v.include_change === true,
      });
      const kept = scenario ? rows : rows.filter((r) => r.scenario === 'actual' || r.scenario === 'base');
      const unavailable = withheld(run, metric);
      // No cash-flow-positive month is an answer, not a gap: the runway numbers say how the case ends.
      const noPositiveMonth =
        kept.length === 0 && metric === 'cash_flow_positive_month' && unavailable.length === 0;
      if (noPositiveMonth)
        unavailable.push({
          metric,
          reason: 'No month in the forecast has more coming in than going out.',
        });
      const extraMissing: MissingItem[] =
        kept.length === 0 && !noPositiveMonth
          ? [
              {
                kind: 'metric_unavailable',
                message: unavailable[0]?.reason ?? 'That number is not in the latest saved run.',
                facts: [],
              },
            ]
          : [];
      // A change asked for and not saved is said to be missing, never worked out (S11.8.1).
      const changeSaved = kept.some((r) => r.metric.startsWith(`${metric}.`));
      if (
        v.include_change === true &&
        kept.length > 0 &&
        !changeSaved &&
        reader.notAvailableYet?.change_from_last_month
      )
        extraMissing.push(notYetItem(reader.notAvailableYet.change_from_last_month));
      return pack(
        'get_metric',
        run,
        kept.map((r) => factFromMetricRow(run, r)),
        { unavailable, extraMissing },
      );
    },

    async get_series(v) {
      const scenario = v.scenario as Scenario | undefined;
      const run = await runForScenario(scenario);
      if (run === 'custom_refused')
        return { ok: false, error: { code: 'custom_not_allowed', message: CUSTOM_REFUSED } };
      if (!run) return emptyPack('get_series');
      const metric = String(v.metric);
      const series = await reader.series(companyId, run.runId, {
        metric,
        ...(scenario ? { scenario } : {}),
        ...(v.from_month ? { fromMonth: String(v.from_month) } : {}),
        ...(v.to_month ? { toMonth: String(v.to_month) } : {}),
      });
      if (!series || (series.scenario === 'custom' && !allowCustom))
        return pack('get_series', run, [], {
          unavailable: withheld(run, metric),
          extraMissing: [
            {
              kind: 'metric_unavailable',
              message: 'There is no saved month-by-month series for that.',
              facts: [],
            },
          ],
        });
      const facts = series.points.map((p) =>
        numberFact(run, series.metric, series.unit, p.value, {
          period: p.period,
          scenario: series.scenario,
          ...(p.confidence ? { confidence: p.confidence } : {}),
        }),
      );
      return pack('get_series', run, facts);
    },

    async get_drivers(v) {
      const run = await runFor('standard');
      if (!run) return emptyPack('get_drivers');
      const metric = String(v.metric);
      const set = await reader.drivers(companyId, run.runId, {
        metric,
        ...(v.month ? { month: String(v.month) } : {}),
        ...(v.include_change === true ? { includeChange: true } : {}),
      });
      if (!set)
        return pack('get_drivers', run, [], {
          extraMissing: [
            {
              kind: 'metric_unavailable',
              message: 'There is no saved breakdown of what moved that number.',
              facts: [],
            },
          ],
        });
      const period: Period = set.period ?? { kind: 'month', month: set.month };
      const facts: Fact[] = [];
      // The change from the month before is said only when the engine saved it (the AI never subtracts).
      if (set.totalDeltaCents !== undefined)
        facts.push(
          numberFact(run, `${metric}.change_mom`, 'cents', set.totalDeltaCents, {
            period,
            ...(set.totalRowsRef ? { rowsRef: set.totalRowsRef } : {}),
          }),
        );
      if (set.comparedTo !== undefined)
        facts.push(
          dateFact(run, `${metric}.drivers.compared_to`, set.comparedTo, {
            period,
            label: 'the month it is compared with',
          }),
        );
      const when = period.kind === 'as_of' ? 'on the as-of date' : 'this month';
      set.items.forEach((item, i) => {
        const key = `${metric}.driver.${i + 1}`;
        const x = { period, quotedData: true as const, ...(item.rowsRef ? { rowsRef: item.rowsRef } : {}) };
        const why = item.reason ? ` (${item.reason})` : '';
        facts.push(
          textFact(run, `${key}.name`, item.name, {
            ...x,
            label: 'the account, customer or vendor, as named in the books',
          }),
        );
        if (item.deltaCents !== undefined)
          facts.push(
            numberFact(run, `${key}.delta`, 'cents', item.deltaCents, {
              ...x,
              label: `the change in "${item.name}"`,
            }),
          );
        facts.push(
          numberFact(run, `${key}.current`, 'cents', item.currentCents, {
            ...x,
            label: `"${item.name}" ${when}${why}`,
          }),
        );
        if (item.priorCents !== undefined)
          facts.push(
            numberFact(run, `${key}.prior`, 'cents', item.priorCents, {
              ...x,
              label: `"${item.name}" the month before`,
            }),
          );
      });
      const noChange: MissingItem[] =
        v.include_change === true &&
        set.totalDeltaCents === undefined &&
        reader.notAvailableYet?.change_from_last_month
          ? [notYetItem(reader.notAvailableYet.change_from_last_month)]
          : [];
      return pack('get_drivers', run, facts, { extraMissing: noChange });
    },

    async find_name(v) {
      const run = await runFor('standard');
      if (!run) return emptyPack('find_name');
      if (!reader.named) return pack('find_name', run, [], { extraMissing: [notYetItem(NAMES_NOT_YET)] });
      const matches = await reader.named(companyId, run.runId, {
        name: String(v.name),
        ...(v.from_month ? { fromMonth: String(v.from_month) } : {}),
        ...(v.to_month ? { toMonth: String(v.to_month) } : {}),
      });
      if (matches.length === 0) return pack('find_name', run, [], { extraMissing: [NO_SUCH_NAME] });
      const facts: Fact[] = [];
      matches.forEach((m, i) => {
        const key = `named.${i + 1}`;
        facts.push(
          textFact(run, `${key}.name`, m.name, { label: 'the name, as the books give it' }),
          textFact(run, `${key}.kind`, NAMED_KIND_WORDS[m.kind], { label: `what "${m.name}" is` }),
        );
        for (const f of m.figures) {
          const info = describeMetric(f.metric);
          const yearly = f.family === 'cash_revenue_by_customer_12m';
          const label =
            yearly && m.yearMonths !== undefined && m.yearMonths < 12
              ? 'money in from this customer over every complete month so far'
              : info.label;
          facts.push(
            numberFact(run, f.metric, 'cents', f.valueCents, {
              period: f.period,
              label: `"${m.name}": ${label}`,
              quotedData: true,
              ...(info.term ? { term: info.term } : {}),
              ...(f.rowsRef ? { rowsRef: f.rowsRef } : {}),
            }),
          );
        }
        if (m.yearMonths !== undefined)
          facts.push(
            numberFact(run, `${key}.year_months`, 'count', m.yearMonths, {
              period: { kind: 'as_of', date: run.dataAsOf },
              label: 'the complete months the yearly total covers',
            }),
          );
      });
      return pack('find_name', run, facts);
    },

    async get_source_rows(v) {
      const run = await runFor('standard');
      if (!run) return emptyPack('get_source_rows');
      const page = typeof v.page === 'number' ? v.page : 1;
      const pageSize = typeof v.page_size === 'number' ? v.page_size : 20;
      const { rows, totalRows } = await reader.sourceRows(companyId, run.runId, {
        rowsRef: String(v.rows_ref),
        page,
        pageSize,
      });
      own(rows, 'source rows');
      const facts: Fact[] = rows.flatMap((r) => {
        const key = `row.${r.id}`;
        const x = {
          rowId: r.id,
          rowsRef: String(v.rows_ref),
          period: { kind: 'as_of', date: r.date } as const,
        };
        const out: Fact[] = [
          dateFact(run, `${key}.date`, r.date, { ...x, label: 'the date of the record' }),
          textFact(run, `${key}.counterparty`, r.counterparty, {
            ...x,
            label: `the vendor or customer (${r.source})`,
          }),
          textFact(run, `${key}.description`, r.description, {
            ...x,
            label: 'the description on the record',
          }),
        ];
        // Non-USD rows are stored and shown, but their amounts are never facts in dollars.
        if (r.currency === 'USD' && r.amountCents !== null)
          out.push(
            numberFact(run, `${key}.amount`, 'cents', r.amountCents, {
              ...x,
              label: 'the amount of the record',
            }),
          );
        return out;
      });
      return pack('get_source_rows', run, facts, {
        page: { page, pageSize, hasMore: page * pageSize < totalRows, totalRows },
      });
    },

    async get_scenarios(v) {
      const run = await runFor('standard');
      if (!run) return emptyPack('get_scenarios');
      if (v.include_custom === true && !allowCustom)
        return { ok: false, error: { code: 'custom_not_allowed', message: CUSTOM_REFUSED } };
      const rows = (await reader.scenarios(companyId, run.runId)).filter((s) => s.scenario !== 'custom');
      const sources: [RunHeader, typeof rows][] = [[run, rows]];
      const notes: MissingItem[] = [];
      if (v.include_custom === true) {
        const waiting = reader.notAvailableYet?.get_assumptions;
        const custom = waiting ? null : await runFor('custom');
        const line = custom
          ? (await reader.scenarios(companyId, custom.runId)).filter((s) => s.scenario === 'custom')
          : [];
        if (custom && line.length > 0) sources.push([custom, line]);
        else notes.push(waiting ? notYetItem(waiting) : NO_SAVED_WHAT_IF);
      }
      const facts: Fact[] = [];
      const unavailable: FactPack['unavailable'] = [];
      for (const [from, list] of sources) {
        for (const s of list) {
          const x = {
            scenario: s.scenario,
            period: { kind: 'forecast', months: from.rules.forecastHorizonMonths } as const,
          };
          const revenue = numberFact(from, 'growth_revenue_raw', 'ppm', s.revenueGrowthPpm, x);
          const cost = numberFact(from, 'growth_cost_raw', 'ppm', s.costGrowthPpm, x);
          facts.push(revenue, cost);
          // A month that lands in the forecast's second year is lower confidence, as get_metric marks it.
          const late = (month: number | null) =>
            month !== null && forecastIndex(from, month) >= from.rules.lowerConfidenceFromMonth
              ? { ...x, confidence: 'lower' as const }
              : x;
          // Only Base follows past growth; Best and Worst hold one month's pace.
          const ifGrowth = s.scenario === 'base' ? ' if past growth continues' : '';
          if (s.runwayMonthsFromNow !== null && s.runwayMonth !== null) {
            facts.push(
              numberFact(
                from,
                'projected_runway_months_from_now',
                'count',
                s.runwayMonthsFromNow,
                late(s.runwayMonth),
              ),
              numberFact(from, 'projected_runway_month', 'yyyymm', s.runwayMonth, late(s.runwayMonth)),
            );
          } else if (s.outOfCashNow) {
            unavailable.push({ metric: `projected_runway_month (${s.scenario})`, reason: OUT_OF_CASH });
          } else if (s.cashFlowPositiveMonth != null) {
            // ADR-0101 (Spec section 5): it turns cash-flow positive; the month is a fact.
            facts.push(
              numberFact(
                from,
                'cash_flow_positive_month',
                'yyyymm',
                s.cashFlowPositiveMonth,
                late(s.cashFlowPositiveMonth),
              ),
            );
            unavailable.push({
              metric: `projected_runway_month (${s.scenario})`,
              reason: `Cash lasts 24+ months in this scenario${ifGrowth}: it turns cash-flow positive (more coming in than going out).`,
            });
          } else {
            unavailable.push({
              metric: `projected_runway_month (${s.scenario})`,
              reason: `Cash lasts 24+ months in this scenario${ifGrowth}.`,
            });
          }
          if (s.lowestBalanceCents !== null)
            facts.push(
              numberFact(
                from,
                'lowest_projected_balance',
                'cents',
                s.lowestBalanceCents,
                late(s.lowestBalanceMonth),
              ),
            );
          if (s.lowestBalanceMonth !== null)
            facts.push(
              numberFact(
                from,
                'lowest_projected_balance_month',
                'yyyymm',
                s.lowestBalanceMonth,
                late(s.lowestBalanceMonth),
              ),
            );
          // What Base assumes, in plain English, so a run-out month never comes without it: the last 12
          // changes (ADR-0111), or the whole history on a run saved before 24 Dec 2026 (ADR-0101).
          if (s.scenario === 'base') {
            const { baseChanges } = s;
            const months = from.flags.historyMonths;
            const over =
              baseChanges == null
                ? null
                : baseChanges >= BASE_CHANGES
                  ? {
                      words: `from the last ${BASE_CHANGES} months`,
                      fact: numberFact(from, 'growth_base_changes', 'count', baseChanges, {
                        label: 'how many monthly changes the Base rate averages',
                      }),
                    }
                  : months !== null
                    ? {
                        words: `over your ${months} months of history`,
                        fact: numberFact(from, 'history_months', 'count', months, {
                          label: 'complete months of history used',
                        }),
                      }
                    : null;
            if (over && s.revenueWindow === 'last12')
              notes.push({
                kind: 'base_rate',
                message: `Base assumes your revenue keeps growing at its average rate ${over.words}.`,
                facts: [revenue, over.fact],
              });
            if (over && s.costWindow === 'last12')
              notes.push({
                kind: 'base_rate',
                message: `Base assumes your spending keeps growing at its average rate ${over.words}.`,
                facts: [cost, over.fact],
              });
            if (s.revenueWindow === 'full')
              notes.push({
                kind: 'full_history_rate',
                message:
                  'Base assumes your revenue keeps growing at its average pace over your whole history, which can be high for a company that grew fast early on.',
                facts: [revenue],
              });
            if (s.costWindow === 'full')
              notes.push({
                kind: 'full_history_rate',
                message:
                  'Base assumes your spending keeps growing at its average pace over your whole history.',
                facts: [cost],
              });
          }
          // Arnav, 19 Nov 2026 (ADR-0054): a rate taken from the whole history is said in plain English.
          if (s.scenario !== 'custom' && s.scenario !== 'base') {
            const name = SCENARIO_NAME[s.scenario];
            // Polish item 15 (rules.md section 11, since 4 Dec 2026): Worst and Best repeat a single month's pace.
            // No "one month" in these words: the number checker would read it as a length of time.
            const which = s.scenario === 'best' ? 'best' : 'hardest';
            if (s.revenueMonth)
              notes.push({
                kind: 'single_month_rate',
                message: `${name} repeats the revenue growth of your ${which} month in the last six complete months, for every month ahead. It is a bound, not a forecast.`,
                facts: [revenue],
              });
            if (s.costMonth)
              notes.push({
                kind: 'single_month_rate',
                message: `${name} repeats the spending growth of your ${which} month in the last six complete months, for every month ahead.`,
                facts: [cost],
              });
            // A guard gave it Base's rate (rules.md section 11): no month of the last six did better (or worse), or
            // too few of them had a usable change. The rows read here don't say which, so neither does Nova.
            if (s.revenueWindow === 'last12' && !s.revenueMonth)
              notes.push({
                kind: 'base_rate',
                message: `${name} grows your revenue at the same rate as Base.`,
                facts: [revenue],
              });
            if (s.costWindow === 'last12' && !s.costMonth)
              notes.push({
                kind: 'base_rate',
                message: `${name} grows your spending at the same rate as Base.`,
                facts: [cost],
              });
            if (s.revenueWindow === 'full' && !s.revenueMonth)
              notes.push({
                kind: 'full_history_rate',
                message: `${name} assumes your early growth pace continues: its revenue growth is the average over your whole history, which can be high for a young company.`,
                facts: [revenue],
              });
            if (s.costWindow === 'full' && !s.costMonth)
              notes.push({
                kind: 'full_history_rate',
                message: `${name} assumes your spending keeps growing at its whole-history pace.`,
                facts: [cost],
              });
          }
        }
      }
      return pack('get_scenarios', run, facts, { unavailable, extraMissing: notes });
    },

    async get_assumptions() {
      if (!allowCustom) return { ok: false, error: { code: 'custom_not_allowed', message: CUSTOM_REFUSED } };
      const run = await runFor('standard');
      if (!run) return emptyPack('get_assumptions');
      // The version in use (the newest) and the two before it.
      const versions = own(await reader.assumptions(companyId, { limit: 3 }), 'assumptions');
      if (versions.length === 0)
        return pack('get_assumptions', run, [], { extraMissing: [NO_SAVED_WHAT_IF] });
      const facts = versions.flatMap((a, i) => whatIfFacts(run, a, i === 0));
      return pack('get_assumptions', run, facts);
    },

    async get_decisions(v) {
      const run = await runFor('standard');
      if (!run) return emptyPack('get_decisions');
      const events = own(
        await reader.decisions(companyId, {
          ...(v.kind ? { kind: v.kind as never } : {}),
          limit: typeof v.limit === 'number' ? v.limit : 10,
        }),
        'decisions',
      );
      if (events.length === 0) return pack('get_decisions', run, [], { extraMissing: [NO_DECISIONS] });
      const versions = new Map(
        own(await reader.assumptions(companyId, { limit: 50 }), 'assumptions').map((a) => [a.id, a.version]),
      );
      // S12.5.1 · Each saved what-if's call against what happened since: read only here, only when the history
      // holds a saved what-if, at most OUTCOMES_READ. A failed read gives no outcome facts, never a failed tool.
      const outcomes =
        reader.decisionOutcomes && events.some((d) => d.kind === 'assumptions_saved')
          ? own(
              await reader.decisionOutcomes(companyId, { limit: OUTCOMES_READ }).catch(() => []),
              'outcomes',
            )
          : [];
      const facts: Fact[] = events.flatMap((d) => {
        const key = `decision.${d.id}`;
        const day = d.occurredAt.slice(0, 10);
        const x = { period: { kind: 'as_of', date: day } as const };
        const version = d.assumptionSetId === null ? undefined : versions.get(d.assumptionSetId);
        const out: Fact[] = [
          dateFact(run, `${key}.date`, day, { ...x, label: 'when it was decided' }),
          textFact(run, `${key}.summary`, decisionSummary(d, version), { ...x, label: 'what was decided' }),
        ];
        if (version !== undefined)
          out.push(
            numberFact(run, `${key}.version`, 'count', version, { ...x, label: 'the what-if version' }),
          );
        if (d.reason) out.push(textFact(run, `${key}.reason`, d.reason, { ...x, label: 'the reason given' }));
        if (d.kind === 'assumptions_saved')
          out.push(
            ...decisionOutcomeFacts(
              run,
              key,
              outcomes.find((o) => o.decisionEventId === d.id),
            ),
          );
        return out;
      });
      return pack('get_decisions', run, facts);
    },

    // S11.8.7 · "Can I afford two engineers?": the engine's own trial on the latest saved run (S10's
    // `trialRun`, passed in by the server), nothing saved. Nova says what was tried and the line the engine
    // worked out, beside Base, all labelled Custom; it adds, subtracts and compares nothing itself.
    async try_hire(v) {
      if (!allowCustom) return { ok: false, error: { code: 'custom_not_allowed', message: CUSTOM_REFUSED } };
      const run = await runFor('standard');
      if (!run || !reader.tryWhatIf) return emptyPack('try_hire');
      const assumed = typeof v.start_month !== 'string';
      const hire = {
        people: Number(v.people),
        // The founder's own figure, in whole dollars, written in the engine's unit (cents).
        monthlyCostCents: Number(v.monthly_cost_usd) * 100,
        startMonth: assumed ? nextMonth(run) : String(v.start_month),
      };
      const trial = await reader.tryWhatIf(companyId, { hires: [hire] });
      const x = {
        scenario: 'custom' as const,
        period: { kind: 'forecast', months: run.rules.forecastHorizonMonths } as const,
      };
      const late = (month: string | null) =>
        month !== null &&
        forecastIndex(run, Number(month.replace('-', ''))) >= run.rules.lowerConfidenceFromMonth
          ? { ...x, confidence: 'lower' as const }
          : x;
      const tried: Fact[] = [
        numberFact(run, 'hire_trial.people', 'count', hire.people, {
          ...x,
          label: 'people in the hire you asked about',
        }),
        numberFact(run, 'hire_trial.monthly_cost', 'cents', hire.monthlyCostCents, {
          ...x,
          label: 'what each person costs a month',
        }),
        numberFact(run, 'hire_trial.start_month', 'yyyymm', Number(hire.startMonth.replace('-', '')), {
          ...x,
          label: 'the month they start',
        }),
      ];
      const notes: MissingItem[] = assumed ? [ASSUMED_START] : [];
      if (!trial.ok || trial.line === null)
        return pack('try_hire', run, tried, { extraMissing: [...notes, TRIAL_FAILED] });
      const { projectedRunway: runway, lowestBalance, hires, cashFlowPositiveMonth } = trial.line;
      const facts: Fact[] = [...tried];
      const unavailable: FactPack['unavailable'] = [];
      if (runway.month !== null && runway.monthsFromNow !== null) {
        facts.push(
          numberFact(
            run,
            'hire_trial.projected_runway_month',
            'yyyymm',
            Number(runway.month.replace('-', '')),
            {
              ...late(runway.month),
              label: 'the month cash would run out with the hire',
            },
          ),
          numberFact(run, 'hire_trial.projected_runway_months_from_now', 'count', runway.monthsFromNow, {
            ...late(runway.month),
            label: 'how many months the cash would last with the hire',
          }),
        );
      } else {
        // ADR-0101 (Spec section 5): no run-out month; when the line turns cash-flow positive, its month.
        const positive = runway.status === 'cash_flow_positive' ? cashFlowPositiveMonth : null;
        unavailable.push({
          metric: 'hire_trial.projected_runway_month',
          reason:
            runway.status === 'out_of_cash_now'
              ? OUT_OF_CASH
              : positive !== null
                ? 'With this hire, cash lasts 24+ months if past growth continues, and it turns cash-flow positive (more coming in than going out).'
                : 'With this hire, cash lasts 24+ months if past growth continues.',
        });
        if (positive !== null)
          facts.push(
            numberFact(
              run,
              'hire_trial.cash_flow_positive_month',
              'yyyymm',
              Number(positive.replace('-', '')),
              { ...late(positive), label: 'the month the line turns cash-flow positive with the hire' },
            ),
          );
        facts.push(
          numberFact(run, 'hire_trial.lowest_projected_balance', 'cents', lowestBalance.cents, {
            ...late(lowestBalance.month),
            label: 'the lowest cash balance with the hire',
          }),
          numberFact(
            run,
            'hire_trial.lowest_projected_balance_month',
            'yyyymm',
            Number(lowestBalance.month.replace('-', '')),
            {
              ...late(lowestBalance.month),
              label: 'the month cash is lowest with the hire',
            },
          ),
        );
      }
      if (hires[0]?.startsBeforeForecast)
        notes.push({
          kind: 'assumed_start_month',
          message: 'That start month is before the forecast begins, so the cost counts from its first month.',
          facts: [],
        });
      if (hires[0]?.startsAfterForecast)
        notes.push({
          kind: 'assumed_start_month',
          message: 'That start month is after the forecast ends, so it changes nothing here.',
          facts: [],
        });
      // Base beside it, read from the saved run as get_scenarios reads it.
      const base = (await reader.scenarios(companyId, run.runId)).find((r) => r.scenario === 'base');
      if (base) {
        const bx = { scenario: 'base' as const, period: x.period };
        const baseLate = (month: number | null) =>
          month !== null && forecastIndex(run, month) >= run.rules.lowerConfidenceFromMonth
            ? { ...bx, confidence: 'lower' as const }
            : bx;
        if (base.runwayMonth !== null && base.runwayMonthsFromNow !== null)
          facts.push(
            numberFact(
              run,
              'projected_runway_months_from_now',
              'count',
              base.runwayMonthsFromNow,
              baseLate(base.runwayMonth),
            ),
            numberFact(run, 'projected_runway_month', 'yyyymm', base.runwayMonth, baseLate(base.runwayMonth)),
          );
        else if (base.outOfCashNow)
          unavailable.push({ metric: 'projected_runway_month (base)', reason: OUT_OF_CASH });
        else if (base.cashFlowPositiveMonth != null)
          facts.push(
            numberFact(
              run,
              'cash_flow_positive_month',
              'yyyymm',
              base.cashFlowPositiveMonth,
              baseLate(base.cashFlowPositiveMonth),
            ),
          );
      }
      return pack('try_hire', run, facts, { extraMissing: notes, unavailable });
    },

    async get_sync_status() {
      const run = await runFor('standard');
      if (!run) return emptyPack('get_sync_status');
      const sync = await reader.syncStatus(companyId);
      const facts: Fact[] = sync
        .filter((s) => s.lastSyncedAt !== null)
        .map((s) =>
          dateFact(run, `sync.${s.source}.last_synced_on`, String(s.lastSyncedAt).slice(0, 10), {
            label: `the last ${s.source === 'stripe' ? 'Stripe' : 'QuickBooks'} sync (status: ${s.status})`,
          }),
        );
      facts.push(dateFact(run, 'data_as_of', run.dataAsOf, { label: 'the last day these numbers cover' }));
      return pack('get_sync_status', run, facts);
    },

    async get_action_items(v) {
      const run = await runFor('standard');
      if (!run) return emptyPack('get_action_items');
      const status = v.status === 'dismissed' ? 'dismissed' : 'open';
      const items = own(await reader.actionItems(companyId, { status }), 'action items');
      const counts: Fact[] = ITEM_PRIORITIES.map((p) =>
        numberFact(run, `action_items.${p}`, 'count', items.filter((a) => a.priority === p).length, {
          label: `how many ${status} items (${PRIORITY_WORDS[p]})`,
        }),
      );
      const facts: Fact[] = ITEM_PRIORITIES.flatMap((p) => items.filter((a) => a.priority === p))
        .slice(0, ITEMS_READ)
        .flatMap((a) => {
          const key = `action.${a.id}`;
          const raisedOn = a.createdAt?.slice(0, 10) ?? null;
          const x = {
            period: { kind: 'as_of', date: raisedOn ?? run.dataAsOf } as const,
            ...(a.rowsRef ? { rowsRef: a.rowsRef } : {}),
          };
          const label = `action item (${PRIORITY_WORDS[a.priority]}, ${a.status})`;
          // Written by the checks' own rules, which may name a customer or an account in them.
          const ours = { ...x, ours: true as const };
          const out: Fact[] = [];
          if (a.title) out.push(textFact(run, `${key}.title`, a.title, { ...ours, label }));
          out.push(textFact(run, `${key}.message`, a.message, { ...ours, label }));
          if (a.fix) out.push(textFact(run, `${key}.fix`, a.fix, { ...ours, label: 'what to do about it' }));
          if (raisedOn)
            out.push(dateFact(run, `${key}.raised_on`, raisedOn, { ...x, label: 'when it was raised' }));
          if (a.count !== undefined)
            out.push(numberFact(run, `${key}.count`, 'count', a.count, { ...x, label: 'records involved' }));
          return out;
        });
      return pack('get_action_items', run, [...counts, ...facts]);
    },
  };

  return {
    definitions: TOOL_DEFINITIONS,

    async evidence(fact) {
      const rowsRef = fact.source.rowsRef;
      if (!rowsRef || !reader.evidence || fact.scenario === 'custom') return null;
      const run = await runFor('standard');
      if (!run || run.runId !== fact.source.runId) return null;
      const counts = await reader.evidence(companyId, run.runId, rowsRef);
      if (!counts) return null;
      const x = { period: fact.period, scenario: fact.scenario };
      const count = (name: string, value: number, label: string) =>
        numberFact(run, `${fact.metric}.evidence_${name}`, 'count', value, { ...x, label });
      return {
        tool: 'evidence',
        companyScope: 'bound',
        stamp: stampOf(run),
        facts: [
          count('quickbooks_rows', counts.quickbooksRows, 'QuickBooks rows behind the number'),
          count('stripe_rows', counts.stripeRows, 'Stripe records behind the number'),
          count('stripe_invoices', counts.stripeInvoices, 'Stripe invoices behind the number'),
        ],
        rules: [],
        unavailable: [],
        missing: [],
      };
    },

    async execute(name, input) {
      const def = TOOL_DEFINITIONS.find((d) => d.name === name);
      if (!def)
        return { ok: false, error: { code: 'unknown_tool', message: `There is no tool called "${name}".` } };
      const checked = validateToolInput(def.input_schema, input);
      if (!checked.ok) {
        if (checked.error.code === 'company_scope_violation') options.onScopeViolation?.(name, input);
        return { ok: false, error: checked.error };
      }
      const waiting = reader.notAvailableYet?.[def.name];
      if (waiting) {
        const run = await runFor('standard');
        return {
          ok: true,
          pack: {
            tool: def.name,
            companyScope: 'bound',
            stamp: run ? stampOf(run) : null,
            facts: [],
            rules: [],
            unavailable: [],
            missing: [notYetItem(waiting)],
          },
        };
      }
      return handlers[def.name](checked.value);
    },
  };
}
