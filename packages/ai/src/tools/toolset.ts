import type { Fact, FactPack, MissingItem, Period, Scenario } from '../facts/types';
import type { NotYet, RunReader } from '../run/reader';
import type { RunHeader, RunKind } from '../run/types';
import { TOOL_DEFINITIONS, validateToolInput } from './definitions';
import type { InputError, ToolDefinition, ToolName } from './definitions';
import { dateFact, factFromMetricRow, numberFact, ruleFacts, stampOf, textFact } from './facts-from-run';
import { noRunMissing, whatsMissing } from './missing';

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
  'forecast_ending_cash',
  'growth_revenue_raw',
  'growth_cost_raw',
]);

const SCENARIO_NAME = { base: 'Base', best: 'Best', worst: 'Worst', custom: 'Custom' } as const;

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
      const extraMissing: MissingItem[] =
        kept.length === 0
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
        const x = { period, ...(item.rowsRef ? { rowsRef: item.rowsRef } : {}) };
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
      if (v.include_custom === true) {
        const custom = await runFor('custom');
        if (custom)
          sources.push([
            custom,
            (await reader.scenarios(companyId, custom.runId)).filter((s) => s.scenario === 'custom'),
          ]);
      }
      const facts: Fact[] = [];
      const unavailable: FactPack['unavailable'] = [];
      const notes: MissingItem[] = [];
      for (const [from, list] of sources) {
        for (const s of list) {
          const x = {
            scenario: s.scenario,
            period: { kind: 'forecast', months: from.rules.forecastHorizonMonths } as const,
          };
          const revenue = numberFact(from, 'growth_revenue_raw', 'ppm', s.revenueGrowthPpm, x);
          const cost = numberFact(from, 'growth_cost_raw', 'ppm', s.costGrowthPpm, x);
          facts.push(revenue, cost);
          if (s.runwayMonthsFromNow !== null && s.runwayMonth !== null) {
            facts.push(
              numberFact(from, 'projected_runway_months_from_now', 'count', s.runwayMonthsFromNow, x),
              numberFact(from, 'projected_runway_month', 'yyyymm', s.runwayMonth, x),
            );
          } else {
            unavailable.push({
              metric: `projected_runway_month (${s.scenario})`,
              reason: `Cash does not run out within the ${from.rules.forecastHorizonMonths}-month forecast in this scenario.`,
            });
          }
          if (s.lowestBalanceCents !== null)
            facts.push(numberFact(from, 'lowest_projected_balance', 'cents', s.lowestBalanceCents, x));
          if (s.lowestBalanceMonth !== null)
            facts.push(numberFact(from, 'lowest_projected_balance_month', 'yyyymm', s.lowestBalanceMonth, x));
          // Arnav, 19 Nov 2026 (ADR-0054): a rate taken from the whole history is said in plain English.
          if (s.scenario !== 'custom' && s.scenario !== 'base') {
            const name = SCENARIO_NAME[s.scenario];
            if (s.revenueWindow === 'full')
              notes.push({
                kind: 'full_history_rate',
                message: `${name} assumes your early growth pace continues: its revenue growth is the average over your whole history, which can be high for a young company.`,
                facts: [revenue],
              });
            if (s.costWindow === 'full')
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
      const run = await runFor('custom');
      if (!run) return emptyPack('get_assumptions');
      const rows = await reader.assumptions(companyId, run.runId);
      const facts: Fact[] = rows.flatMap((a) => {
        const key = `assumption.${a.id}`;
        const x = { scenario: 'custom' as const };
        return [
          numberFact(run, `${key}.value`, 'ppm', a.valuePpm, {
            ...x,
            label: `the Custom assumption "${a.name}"`,
          }),
          numberFact(run, `${key}.version`, 'count', a.version, {
            ...x,
            label: 'the version of the assumption',
          }),
          dateFact(run, `${key}.saved_on`, a.savedAt.slice(0, 10), { ...x, label: 'when it was saved' }),
          textFact(run, `${key}.reason`, a.reason, { ...x, label: `the reason given by ${a.author}` }),
        ];
      });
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
      const facts: Fact[] = events.flatMap((d) => {
        const key = `decision.${d.id}`;
        const x = { period: { kind: 'as_of', date: d.at.slice(0, 10) } as const };
        const out: Fact[] = [
          dateFact(run, `${key}.date`, d.at.slice(0, 10), { ...x, label: `when it was decided (${d.kind})` }),
          textFact(run, `${key}.summary`, d.summary, { ...x, label: `what was decided, by ${d.author}` }),
        ];
        if (d.reason) out.push(textFact(run, `${key}.reason`, d.reason, { ...x, label: 'the reason given' }));
        if (d.amountCents !== undefined)
          out.push(
            numberFact(run, `${key}.amount`, 'cents', d.amountCents, { ...x, label: 'the amount involved' }),
          );
        if (d.valuePpm !== undefined)
          out.push(
            numberFact(run, `${key}.value`, 'ppm', d.valuePpm, { ...x, label: 'the rate that was set' }),
          );
        return out;
      });
      return pack('get_decisions', run, facts);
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
      const items = own(
        await reader.actionItems(companyId, { ...(v.status ? { status: v.status as never } : {}) }),
        'action items',
      );
      const facts: Fact[] = items.flatMap((a) => {
        const key = `action.${a.id}`;
        const x = {
          period: { kind: 'as_of', date: a.createdAt.slice(0, 10) } as const,
          ...(a.rowsRef ? { rowsRef: a.rowsRef } : {}),
        };
        const out: Fact[] = [
          textFact(run, `${key}.message`, a.message, {
            ...x,
            label: `action item (${a.priority} priority, ${a.status})`,
          }),
          dateFact(run, `${key}.raised_on`, a.createdAt.slice(0, 10), { ...x, label: 'when it was raised' }),
        ];
        if (a.count !== undefined)
          out.push(numberFact(run, `${key}.count`, 'count', a.count, { ...x, label: 'records involved' }));
        return out;
      });
      return pack('get_action_items', run, facts);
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
