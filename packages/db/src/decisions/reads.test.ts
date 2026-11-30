// S10.4.2 · The read API for what-ifs and decisions, on a pretend client (S10 chunk D, Arnav's test point
// 5, "All five below"): each read returns its typed shape, the history comes 20 at a time newest first,
// and another company's rows are never returned: every query names the company, and a row of another
// company is dropped even if the database sent one. (The database's own policies are proven by pgTAP 0018.)
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { DbError } from '../queries/accounts';
import { decisionReads } from './reads';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';
const OWNER = 'a0000000-0000-4000-8000-000000000001';

type Call = [string, ...unknown[]];

/** A pretend Supabase client: it records each query's calls and answers the n-th query with `replies[n]`. */
function pretendDb(...replies: { data: unknown; error: unknown }[]) {
  const queries: Call[][] = [];
  const builder = (calls: Call[], reply: { data: unknown; error: unknown }): unknown =>
    new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === 'then') return (resolve: (v: unknown) => void) => resolve(reply);
          return (...args: unknown[]) => {
            calls.push([prop, ...args]);
            return builder(calls, reply);
          };
        },
      },
    );
  const db = {
    from: (table: string) => {
      const calls: Call[] = [['from', table]];
      const reply = replies[queries.length] ?? { data: [], error: null };
      queries.push(calls);
      return builder(calls, reply);
    },
  } as unknown as Db;
  return { db, queries };
}

const V2 = {
  id: 'set-2',
  company_id: ACME,
  version: 2,
  effective_at: '2026-11-30T10:00:00Z',
  revenue_growth_ppm: 50_000,
  cost_growth_ppm: null,
  cap_first_year_ppm: 250_000,
  cap_second_year_ppm: null,
  hires: [{ start_month: '2027-03', people: 2, monthly_cost_cents: 1_200_000 }],
  reason: 'Hiring two engineers in March if the seed closes',
  created_by: OWNER,
};
const V2_SHAPE = {
  id: 'set-2',
  version: 2,
  effectiveAt: '2026-11-30T10:00:00Z',
  reason: 'Hiring two engineers in March if the seed closes',
  createdBy: OWNER,
  choices: {
    revenueGrowthPpm: 50_000,
    costGrowthPpm: null,
    capFirstYearPpm: 250_000,
    capSecondYearPpm: null,
    hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
  },
};

const PREDICTION = {
  as_of: '2026-11-19',
  custom: {
    runway_status: 'runs_out',
    runway_month: 202709,
    runway_months_from_now: 11,
    lowest_balance_cents: -94_961_829,
    lowest_balance_month: 202810,
  },
  base: null,
};

const event = (id: string, occurredAt: string, extra: Record<string, unknown> = {}) => ({
  id,
  company_id: ACME,
  occurred_at: occurredAt,
  kind: 'assumptions_saved',
  actor_id: OWNER,
  reason: 'Hiring two engineers in March if the seed closes',
  assumption_set_id: 'set-2',
  engine_run_id: 'run-2',
  subject_id: null,
  changes: ['cap_first_year', 'hires'],
  prediction: PREDICTION,
  answer: null,
  ...extra,
});

const named = (calls: Call[], method: string) => calls.filter((c) => c[0] === method);

describe('the what-if in use', () => {
  it('is the newest version of the company, typed', async () => {
    const { db, queries } = pretendDb({ data: [V2], error: null });
    expect(await decisionReads(db).currentAssumptions(ACME)).toEqual({
      version: V2_SHAPE,
      choices: V2_SHAPE.choices,
    });
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'assumption_sets'],
        ['eq', 'company_id', ACME],
        ['order', 'version', { ascending: false }],
        ['limit', 1],
      ]),
    );
  });

  it('is the defaults when none is saved: follow Base, the standard caps, no hires', async () => {
    const { db } = pretendDb({ data: [], error: null });
    expect(await decisionReads(db).currentAssumptions(ACME)).toEqual({
      version: null,
      choices: {
        revenueGrowthPpm: null,
        costGrowthPpm: null,
        capFirstYearPpm: null,
        capSecondYearPpm: null,
        hires: [],
      },
    });
  });
});

describe('versions', () => {
  it('every version, newest first, 20 at a time, and the next page from the oldest one shown', async () => {
    const { db, queries } = pretendDb({ data: [V2], error: null }, { data: [], error: null });
    const reads = decisionReads(db);
    expect(await reads.assumptionVersions(ACME)).toEqual([V2_SHAPE]);
    await reads.assumptionVersions(ACME, { before: 21 });
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['eq', 'company_id', ACME],
        ['order', 'version', { ascending: false }],
        ['limit', 20],
      ]),
    );
    expect(named(queries[0]!, 'lt')).toEqual([]);
    expect(queries[1]).toEqual(expect.arrayContaining([['lt', 'version', 21]]));
  });

  it('one version by its number, or null', async () => {
    const { db, queries } = pretendDb({ data: [V2], error: null }, { data: [], error: null });
    const reads = decisionReads(db);
    expect(await reads.assumptionVersion(ACME, 2)).toEqual(V2_SHAPE);
    expect(await reads.assumptionVersion(ACME, 9)).toBeNull();
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['eq', 'company_id', ACME],
        ['eq', 'version', 2],
      ]),
    );
  });
});

describe('the decisions history', () => {
  it('comes newest first, 20 at a time, with a cursor for the next page', async () => {
    const twentyOne = Array.from({ length: 21 }, (_, i) =>
      event(`event-${21 - i}`, `2026-11-${String(30 - i).padStart(2, '0')}T09:00:00Z`),
    );
    const { db, queries } = pretendDb({ data: twentyOne, error: null });
    const page = await decisionReads(db).decisionEvents(ACME);
    expect(page.events).toHaveLength(20);
    expect(page.events[0]!.id).toBe('event-21');
    expect(page.next).toEqual({ occurredAt: '2026-11-11T09:00:00Z', id: 'event-2' });
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'decision_events'],
        ['eq', 'company_id', ACME],
        ['order', 'occurred_at', { ascending: false }],
        ['order', 'id', { ascending: false }],
        // One more than the page, to know whether there is a next one.
        ['limit', 21],
      ]),
    );
  });

  it('the last page has no cursor', async () => {
    const { db } = pretendDb({ data: [event('event-1', '2026-11-30T09:00:00Z')], error: null });
    expect((await decisionReads(db).decisionEvents(ACME)).next).toBeNull();
  });

  it('a page after a cursor, filtered by kind', async () => {
    const { db, queries } = pretendDb({ data: [], error: null });
    await decisionReads(db).decisionEvents(ACME, {
      kinds: ['assumptions_saved', 'bank_account_confirmed'],
      before: { occurredAt: '2026-11-11T09:00:00Z', id: 'event-2' },
      limit: 5,
    });
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['in', 'kind', ['assumptions_saved', 'bank_account_confirmed']],
        ['or', 'occurred_at.lt.2026-11-11T09:00:00Z,and(occurred_at.eq.2026-11-11T09:00:00Z,id.lt.event-2)'],
        ['limit', 6],
      ]),
    );
  });

  it('refuses a cursor that isn’t one, rather than putting it in a query', async () => {
    const { db, queries } = pretendDb();
    await expect(
      decisionReads(db).decisionEvents(ACME, { before: { occurredAt: 'x),id.gt.(0', id: 'event-2' } }),
    ).rejects.toThrow('decisionEvents: the cursor is not one this API gave');
    expect(queries).toEqual([]);
  });

  it.each(['event-2),occurred_at.gt.(2000', 'a.b', 'x,y'])(
    'refuses a cursor ID that could change the query (%s)',
    async (id) => {
      const { db, queries } = pretendDb();
      await expect(
        decisionReads(db).decisionEvents(ACME, { before: { occurredAt: '2026-11-11T09:00:00Z', id } }),
      ).rejects.toThrow('decisionEvents: the cursor is not one this API gave');
      expect(queries).toEqual([]);
    },
  );

  it('keeps a page between 1 and 100', async () => {
    const { db, queries } = pretendDb({ data: [], error: null }, { data: [], error: null });
    await decisionReads(db).decisionEvents(ACME, { limit: 0 });
    await decisionReads(db).decisionEvents(ACME, { limit: 5000 });
    expect(named(queries[0]!, 'limit')).toEqual([['limit', 2]]);
    expect(named(queries[1]!, 'limit')).toEqual([['limit', 101]]);
  });

  it('each entry is typed, its prediction read as one', async () => {
    const { db } = pretendDb({ data: [event('event-1', '2026-11-30T09:00:00Z')], error: null });
    expect((await decisionReads(db).decisionEvents(ACME)).events[0]).toEqual({
      id: 'event-1',
      occurredAt: '2026-11-30T09:00:00Z',
      kind: 'assumptions_saved',
      actorId: OWNER,
      reason: 'Hiring two engineers in March if the seed closes',
      assumptionSetId: 'set-2',
      engineRunId: 'run-2',
      subjectId: null,
      changes: ['cap_first_year', 'hires'],
      prediction: {
        asOf: '2026-11-19',
        custom: {
          runwayStatus: 'runs_out',
          runwayMonth: 202709,
          runwayMonthsFromNow: 11,
          lowestBalanceCents: -94_961_829,
          lowestBalanceMonth: 202810,
        },
        base: null,
      },
      answer: null,
    });
  });

  it('one entry with the version it made', async () => {
    const { db, queries } = pretendDb(
      { data: [event('event-1', '2026-11-30T09:00:00Z')], error: null },
      { data: [V2], error: null },
    );
    const found = await decisionReads(db).decisionEvent(ACME, 'event-1');
    expect(found?.version).toEqual(V2_SHAPE);
    expect(found?.prediction?.custom.runwayMonth).toBe(202709);
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['eq', 'company_id', ACME],
        ['eq', 'id', 'event-1'],
      ]),
    );
    expect(queries[1]).toEqual(
      expect.arrayContaining([
        ['from', 'assumption_sets'],
        ['eq', 'company_id', ACME],
        ['eq', 'id', 'set-2'],
      ]),
    );
  });

  it('a bank-account confirmation has no version', async () => {
    const { db, queries } = pretendDb({
      data: [
        event('event-9', '2026-11-30T09:00:00Z', {
          kind: 'bank_account_confirmed',
          reason: null,
          assumption_set_id: null,
          engine_run_id: null,
          subject_id: 'qb:account:35',
          changes: null,
          prediction: null,
          answer: true,
        }),
      ],
      error: null,
    });
    const found = await decisionReads(db).decisionEvent(ACME, 'event-9');
    expect(found).toMatchObject({
      kind: 'bank_account_confirmed',
      answer: true,
      version: null,
      prediction: null,
    });
    expect(queries).toHaveLength(1);
  });

  it('predictions: only the saved what-ifs that carry one, newest first', async () => {
    const { db, queries } = pretendDb({ data: [event('event-1', '2026-11-30T09:00:00Z')], error: null });
    expect(await decisionReads(db).predictions(ACME)).toEqual([
      {
        decisionEventId: 'event-1',
        occurredAt: '2026-11-30T09:00:00Z',
        assumptionSetId: 'set-2',
        engineRunId: 'run-2',
        reason: 'Hiring two engineers in March if the seed closes',
        prediction: expect.objectContaining({ asOf: '2026-11-19' }),
      },
    ]);
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['eq', 'company_id', ACME],
        ['eq', 'kind', 'assumptions_saved'],
        ['order', 'occurred_at', { ascending: false }],
      ]),
    );
  });
});

describe('the saved what-if line', () => {
  it('only the run’s custom rows: the months oldest first, the as-of numbers apart', async () => {
    const row = (metric: string, period: string, value: number, unit = 'cents') => ({
      company_id: ACME,
      metric,
      period,
      scenario: 'custom',
      value,
      unit,
      label: '',
    });
    const { db, queries } = pretendDb({
      data: [
        row('forecast_ending_cash', '2026-12', 63_784_627),
        row('projected_runway_month', 'as-of', 202709, 'yyyymm'),
        row('forecast_ending_cash', '2026-11', 71_000_375),
      ],
      error: null,
    });
    expect(await decisionReads(db).customSeries(ACME, 'run-2')).toEqual({
      asOf: [{ metric: 'projected_runway_month', value: 202709, unit: 'yyyymm' }],
      months: [
        { metric: 'forecast_ending_cash', period: '2026-11', value: 71_000_375, unit: 'cents' },
        { metric: 'forecast_ending_cash', period: '2026-12', value: 63_784_627, unit: 'cents' },
      ],
    });
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'engine_results'],
        ['eq', 'company_id', ACME],
        ['eq', 'run_id', 'run-2'],
        ['eq', 'scenario', 'custom'],
      ]),
    );
  });
});

describe('one company never reads another’s', () => {
  it('every query names the company', async () => {
    const { db, queries } = pretendDb(
      { data: [V2], error: null },
      { data: [V2], error: null },
      { data: [V2], error: null },
      { data: [event('event-1', '2026-11-30T09:00:00Z')], error: null },
      { data: [event('event-1', '2026-11-30T09:00:00Z')], error: null },
      { data: [V2], error: null },
      { data: [], error: null },
      { data: [], error: null },
    );
    const reads = decisionReads(db);
    await reads.currentAssumptions(ACME);
    await reads.assumptionVersions(ACME);
    await reads.assumptionVersion(ACME, 2);
    await reads.decisionEvents(ACME);
    await reads.decisionEvent(ACME, 'event-1');
    await reads.predictions(ACME);
    await reads.customSeries(ACME, 'run-2');
    expect(queries).toHaveLength(8);
    for (const calls of queries) expect(calls).toContainEqual(['eq', 'company_id', ACME]);
  });

  it('a row of another company is dropped, even if the database sent one', async () => {
    const theirs = { ...V2, company_id: GLOBEX };
    const { db } = pretendDb(
      { data: [theirs], error: null },
      { data: [theirs], error: null },
      { data: [event('event-1', '2026-11-30T09:00:00Z', { company_id: GLOBEX })], error: null },
      {
        data: [
          {
            company_id: GLOBEX,
            metric: 'forecast_ending_cash',
            period: '2026-11',
            scenario: 'custom',
            value: 1,
            unit: 'cents',
            label: '',
          },
        ],
        error: null,
      },
    );
    const reads = decisionReads(db);
    expect((await reads.currentAssumptions(ACME)).version).toBeNull();
    expect(await reads.assumptionVersions(ACME)).toEqual([]);
    expect((await reads.decisionEvents(ACME)).events).toEqual([]);
    expect(await reads.customSeries(ACME, 'run-2')).toEqual({ asOf: [], months: [] });
  });

  it('a failed read names the read and the database code, never a value', async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'reason "Hiring two" denied' } });
    const failure = decisionReads(db).decisionEvents(ACME);
    await expect(failure).rejects.toBeInstanceOf(DbError);
    await expect(failure).rejects.toThrow('decisionEvents: the read failed');
  });
});
