/**
 * S10.4.2 · The read API for what-ifs and decisions (docs/engine/assumptions.md, "The read API for
 * decisions"). Nova reads it in S11 (`get_assumptions`, `get_decisions`, `get_scenarios`), S12 reads the
 * predictions, and the scenarios screens (chunks E and F) read the versions, the history and the what-if
 * line. Read only.
 *
 * Pass the signed-in person's client: the tables' policies then decide what it can read (pgTAP 0018), and
 * every query also names the company. A row of another company is dropped even if one came back. Failures
 * name the read and the database's code, never a value.
 *
 * The what-if line is read only here (`customSeries`). Every read for cards, today's numbers, Base, Best
 * and Worst (`../engine-runs`) leaves it out (assumptions.md, "How Custom stays chart-only").
 */
import type { Unit } from '@stratiq/engine';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import type { DecisionKind, StoredHireLine } from './index';
import { parsePrediction, type Prediction } from './prediction';
import type { WhatIfChange } from './rules';

/** One saved version of the company's what-if choices. */
export interface AssumptionVersion {
  id: string;
  version: number;
  /** When it was saved and took effect. */
  effectiveAt: string;
  reason: string;
  /** Who saved it (their login). */
  createdBy: string;
  /** Null = the default: follow Base's rate, or the standard cap. */
  choices: WhatIfChange;
}

export interface CurrentAssumptions {
  /** The version in use, or null when none is saved. */
  version: AssumptionVersion | null;
  /** Its choices, or the defaults: follow Base, the standard caps, no hires. */
  choices: WhatIfChange;
}

/** One entry in the decisions history. */
export interface DecisionEvent {
  id: string;
  occurredAt: string;
  kind: DecisionKind;
  actorId: string | null;
  reason: string | null;
  /** assumptions_saved: the version it made and the run made at the save. */
  assumptionSetId: string | null;
  engineRunId: string | null;
  /** item_dismissed: the action item; bank_account_confirmed: the QuickBooks account. */
  subjectId: string | null;
  /** assumptions_saved: the inputs that changed from the version before (names, never values). */
  changes: string[] | null;
  /** assumptions_saved: Nova's prediction on the save day. */
  prediction: Prediction | null;
  /** bank_account_confirmed: the founder's answer. */
  answer: boolean | null;
}

/** Where the next page of the history starts: the oldest entry shown. */
export interface HistoryCursor {
  occurredAt: string;
  id: string;
}

export interface SavedPrediction {
  decisionEventId: string;
  occurredAt: string;
  assumptionSetId: string;
  engineRunId: string;
  reason: string;
  prediction: Prediction;
}

/** The saved what-if line of a run, for the scenarios chart only. */
export interface CustomSeries {
  /** Its runway, lowest balance, cash-flow-positive month and rates. */
  asOf: { metric: string; value: number | null; unit: Unit }[];
  /** Its forecast months, oldest first. */
  months: { metric: string; period: string; value: number | null; unit: Unit }[];
}

/** The history's page size (Arnav, 30 Nov 2026: "Everything, 20 at a time"); at most 100. */
export const DECISIONS_PAGE = 20;
const MAX_PAGE = 100;

const DEFAULT_CHOICES: WhatIfChange = {
  revenueGrowthPpm: null,
  costGrowthPpm: null,
  capFirstYearPpm: null,
  capSecondYearPpm: null,
  hires: [],
};

const VERSION_COLUMNS =
  'id, company_id, version, effective_at, revenue_growth_ppm, cost_growth_ppm, cap_first_year_ppm, cap_second_year_ppm, hires, reason, created_by';
const EVENT_COLUMNS =
  'id, company_id, occurred_at, kind, actor_id, reason, assumption_set_id, engine_run_id, subject_id, changes, prediction, answer';

/** A timestamp as Postgres gives it, and an ID: nothing that could change a query's meaning. */
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
const ID = /^[0-9A-Za-z-]{1,64}$/;

const pageSize = (limit: number | undefined) =>
  Math.min(MAX_PAGE, Math.max(1, Math.trunc(limit ?? DECISIONS_PAGE) || 1));

type Row = Record<string, unknown>;

function toVersion(row: Row): AssumptionVersion {
  const hires = (Array.isArray(row.hires) ? row.hires : []) as StoredHireLine[];
  return {
    id: row.id as string,
    version: row.version as number,
    effectiveAt: row.effective_at as string,
    reason: row.reason as string,
    createdBy: row.created_by as string,
    choices: {
      revenueGrowthPpm: row.revenue_growth_ppm as number | null,
      costGrowthPpm: row.cost_growth_ppm as number | null,
      capFirstYearPpm: row.cap_first_year_ppm as number | null,
      capSecondYearPpm: row.cap_second_year_ppm as number | null,
      hires: hires.map((h) => ({
        people: h.people,
        monthlyCostCents: h.monthly_cost_cents,
        startMonth: h.start_month,
      })),
    },
  };
}

function toEvent(row: Row): DecisionEvent {
  return {
    id: row.id as string,
    occurredAt: row.occurred_at as string,
    kind: row.kind as DecisionKind,
    actorId: row.actor_id as string | null,
    reason: row.reason as string | null,
    assumptionSetId: row.assumption_set_id as string | null,
    engineRunId: row.engine_run_id as string | null,
    subjectId: row.subject_id as string | null,
    changes: row.changes as string[] | null,
    prediction: parsePrediction(row.prediction),
    answer: row.answer as boolean | null,
  };
}

export function decisionReads(db: Db) {
  /** The rows of this company only, whatever came back. */
  const ours = (
    companyId: string,
    operation: string,
    result: { data: unknown; error: { code?: string } | null },
  ) => {
    if (result.error) throw new DbError(operation, result.error.code, 'the read failed');
    return ((result.data ?? []) as Row[]).filter((r) => r.company_id === companyId);
  };

  const versions = async (
    companyId: string,
    options: { before?: number; limit?: number; exact?: number },
  ) => {
    let query = db.from('assumption_sets').select(VERSION_COLUMNS).eq('company_id', companyId);
    if (options.exact !== undefined) query = query.eq('version', options.exact);
    if (options.before !== undefined) query = query.lt('version', options.before);
    const result = await query.order('version', { ascending: false }).limit(options.limit ?? DECISIONS_PAGE);
    return ours(companyId, 'assumptionVersions', result).map(toVersion);
  };

  const versionById = async (companyId: string, id: string) => {
    const result = await db
      .from('assumption_sets')
      .select(VERSION_COLUMNS)
      .eq('company_id', companyId)
      .eq('id', id)
      .limit(1);
    return ours(companyId, 'assumptionVersion', result).map(toVersion)[0] ?? null;
  };

  return {
    /** The version in use, or the defaults when none is saved. */
    async currentAssumptions(companyId: string): Promise<CurrentAssumptions> {
      const [latest] = await versions(companyId, { limit: 1 });
      return latest === undefined
        ? { version: null, choices: { ...DEFAULT_CHOICES, hires: [] } }
        : { version: latest, choices: latest.choices };
    },

    /** Every version, newest first, 20 at a time; `before` is the oldest version number shown. */
    async assumptionVersions(
      companyId: string,
      page: { before?: number; limit?: number } = {},
    ): Promise<AssumptionVersion[]> {
      return versions(companyId, { before: page.before, limit: pageSize(page.limit) });
    },

    /** One version by its number, for "compare two versions", or null. */
    async assumptionVersion(companyId: string, version: number): Promise<AssumptionVersion | null> {
      return (await versions(companyId, { exact: version, limit: 1 }))[0] ?? null;
    },

    /** The history, newest first, 20 at a time, by kind if asked; `next` is where the next page starts. */
    async decisionEvents(
      companyId: string,
      options: { kinds?: readonly DecisionKind[]; before?: HistoryCursor; limit?: number } = {},
    ): Promise<{ events: DecisionEvent[]; next: HistoryCursor | null }> {
      const { before } = options;
      if (before !== undefined && (!TIMESTAMP.test(before.occurredAt) || !ID.test(before.id)))
        throw new DbError('decisionEvents', undefined, 'the cursor is not one this API gave');
      const size = pageSize(options.limit);
      let query = db.from('decision_events').select(EVENT_COLUMNS).eq('company_id', companyId);
      if (options.kinds !== undefined) query = query.in('kind', [...options.kinds]);
      if (before !== undefined)
        query = query.or(
          `occurred_at.lt.${before.occurredAt},and(occurred_at.eq.${before.occurredAt},id.lt.${before.id})`,
        );
      const result = await query
        .order('occurred_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(size + 1);
      const rows = ours(companyId, 'decisionEvents', result);
      const events = rows.slice(0, size).map(toEvent);
      const last = events[events.length - 1];
      return {
        events,
        next: rows.length > size && last ? { occurredAt: last.occurredAt, id: last.id } : null,
      };
    },

    /** One entry, with the version it made (for a saved what-if) and its prediction; null if none. */
    async decisionEvent(
      companyId: string,
      id: string,
    ): Promise<(DecisionEvent & { version: AssumptionVersion | null }) | null> {
      const result = await db
        .from('decision_events')
        .select(EVENT_COLUMNS)
        .eq('company_id', companyId)
        .eq('id', id)
        .limit(1);
      const found = ours(companyId, 'decisionEvent', result).map(toEvent)[0];
      if (found === undefined) return null;
      const version =
        found.assumptionSetId === null ? null : await versionById(companyId, found.assumptionSetId);
      return { ...found, version };
    },

    /** The saved what-ifs that carry Nova's prediction, newest first, for S12.8.2. */
    async predictions(companyId: string, page: { limit?: number } = {}): Promise<SavedPrediction[]> {
      const result = await db
        .from('decision_events')
        .select(EVENT_COLUMNS)
        .eq('company_id', companyId)
        .eq('kind', 'assumptions_saved')
        .order('occurred_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(pageSize(page.limit));
      return ours(companyId, 'predictions', result)
        .map(toEvent)
        .flatMap((e) =>
          e.prediction === null || e.assumptionSetId === null || e.engineRunId === null || e.reason === null
            ? []
            : [
                {
                  decisionEventId: e.id,
                  occurredAt: e.occurredAt,
                  assumptionSetId: e.assumptionSetId,
                  engineRunId: e.engineRunId,
                  reason: e.reason,
                  prediction: e.prediction,
                },
              ],
        );
    },

    /** The saved what-if line of one run, for the scenarios chart only. Empty when the run has none. */
    async customSeries(companyId: string, runId: string): Promise<CustomSeries> {
      const result = await db
        .from('engine_results')
        .select('company_id, metric, period, scenario, value, unit, label')
        .eq('company_id', companyId)
        .eq('run_id', runId)
        .eq('scenario', 'custom')
        .order('metric')
        .order('period')
        .limit(1000);
      const rows = ours(companyId, 'customSeries', result).filter((r) => r.scenario === 'custom');
      const asOf = rows
        .filter((r) => r.period === 'as-of')
        .map((r) => ({ metric: r.metric as string, value: r.value as number | null, unit: r.unit as Unit }));
      const months = rows
        .filter((r) => r.period !== 'as-of')
        .map((r) => ({
          metric: r.metric as string,
          period: r.period as string,
          value: r.value as number | null,
          unit: r.unit as Unit,
        }))
        .sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : a.metric < b.metric ? -1 : 1));
      return { asOf, months };
    },
  };
}

export type DecisionReads = ReturnType<typeof decisionReads>;
