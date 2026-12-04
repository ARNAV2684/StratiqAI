// S12.8.3 · The track record's door: read as the signed-in person, for their own company only; the run's own
// saved rows and counts, nothing worked out; a failed outcomes read leaves that part empty, never a failed panel;
// the practice tour and the practice company read nothing; a failed run read names no value.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';
const userDb = { pretend: 'the person’s own client' };

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  engineOn: vi.fn(),
  outcomesOn: vi.fn(),
  latestRun: vi.fn(),
  results: vi.fn(),
  list: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => userDb }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@stratiq/db/engine-runs', async (original) => ({
  ...(await original<typeof import('@stratiq/db/engine-runs')>()),
  supabaseEngineReadSource: (db: unknown) => {
    mocks.engineOn(db);
    return { latestRun: mocks.latestRun, results: mocks.results };
  },
}));
vi.mock('@stratiq/db/memories', async (original) => ({
  ...(await original<typeof import('@stratiq/db/memories')>()),
  decisionOutcomes: (db: unknown) => {
    mocks.outcomesOn(db);
    return { list: mocks.list };
  },
}));

const { PRACTICE_CO_ID: PRACTICE } = await import('@/lib/run/company-run');
const { GET } = await import('./route');

const get = (practice = false) =>
  GET(new Request(`http://localhost/api/memory/track-record${practice ? '?practice=1' : ''}`));

const run = { id: 'run-1', companyId: OWN, asOf: '2026-10-31' };
const ROWS = [
  { metric: 'track_record_calls', period: 'as-of', scenario: 'actual', value: 1, unit: 'count', label: '' },
  { metric: 'track_record_hits', period: 'as-of', scenario: 'actual', value: 1, unit: 'count', label: '' },
  {
    metric: 'track_record_projected_cash',
    period: '2026-07',
    scenario: 'actual',
    value: 5,
    unit: 'cents',
    label: '',
  },
  {
    metric: 'track_record_actual_cash',
    period: '2026-07',
    scenario: 'actual',
    value: 5,
    unit: 'cents',
    label: '',
  },
  { metric: 'track_record_hit', period: '2026-07', scenario: 'actual', value: 1, unit: 'flag', label: '' },
];
const OUTCOME = {
  decisionEventId: 'd1',
  occurredAt: '2026-05-03T10:00:00Z',
  reason: 'Hire two engineers',
  prediction: {},
  saveRunId: 'run-0',
  laterRun: { id: 'run-1', asOf: '2026-10-31' },
  checks: [{ month: '2026-10', predictedCents: 10, actualCents: 9, close: true }],
};

describe('GET /api/memory/track-record (S12.8.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: { id: ME },
      membership: { company: { id: OWN }, role: 'member' },
    });
    mocks.latestRun.mockResolvedValue(run);
    mocks.results.mockResolvedValue(ROWS);
    mocks.list.mockResolvedValue({ outcomes: [OUTCOME] });
  });

  it('reads as the person, for their own company: the run’s own rows and counts, and each saved what-if', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(mocks.engineOn).toHaveBeenCalledWith(userDb);
    expect(mocks.outcomesOn).toHaveBeenCalledWith(userDb);
    expect(mocks.latestRun).toHaveBeenCalledWith(OWN);
    expect(mocks.results).toHaveBeenCalledWith(OWN, 'run-1', { metricPrefix: 'track_record_' });
    expect(mocks.list).toHaveBeenCalledWith(OWN);
    expect(await res.json()).toEqual({
      ok: true,
      practice: false,
      asOf: '2026-10-31',
      calls: 1,
      hits: 1,
      items: [{ month: '2026-07', projectedCents: 5, actualCents: 5, hit: true }],
      decisions: [
        {
          decisionEventId: 'd1',
          savedOn: '2026-05-03',
          reason: 'Hire two engineers',
          check: { month: '2026-10', predictedCents: 10, actualCents: 9, close: true },
        },
      ],
    });
  });

  it('a failed outcomes read leaves the decisions empty, never a failed panel', async () => {
    mocks.list.mockRejectedValue(new Error('predictions failed (57014): the read failed'));
    const res = await get();
    expect(res.status).toBe(200);
    expect((await res.json()).decisions).toEqual([]);
  });

  it('a company with no run yet: no calls, no as-of', async () => {
    mocks.latestRun.mockResolvedValue(null);
    const body = await (await get()).json();
    expect(body).toMatchObject({ ok: true, asOf: null, calls: null, hits: null, items: [] });
    expect(mocks.results).not.toHaveBeenCalled();
  });

  it('a run of another company is never read', async () => {
    mocks.latestRun.mockResolvedValue({ ...run, companyId: 'c0000000-0000-4000-8000-00000000000b' });
    const body = await (await get()).json();
    expect(body).toMatchObject({ asOf: null, items: [] });
    expect(mocks.results).not.toHaveBeenCalled();
  });

  it('a failed run read is a 500 that names no value', async () => {
    mocks.latestRun.mockRejectedValue(new Error('latestEngineRun failed (42501): the read failed'));
    const res = await get();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(JSON.stringify(body)).not.toMatch(/42501|latestEngineRun/);
  });

  it('the practice tour and the practice company read nothing', async () => {
    for (const practice of [true, false]) {
      vi.clearAllMocks();
      mocks.getSession.mockResolvedValue({
        user: { id: ME },
        membership: { company: { id: PRACTICE }, role: 'member' },
      });
      const body = await (await get(practice)).json();
      expect(body).toEqual({ ok: true, practice: true });
      expect(mocks.engineOn).not.toHaveBeenCalled();
      expect(mocks.outcomesOn).not.toHaveBeenCalled();
    }
  });

  it('someone signed out is refused', async () => {
    mocks.getSession.mockResolvedValue(null);
    expect((await get()).status).toBe(401);
    expect(mocks.engineOn).not.toHaveBeenCalled();
  });
});
