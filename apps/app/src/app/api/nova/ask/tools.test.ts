// SEC5.B · Every tool Nova can use, run the way the chat route builds it, over a pretend database that holds
// two companies. For each tool: it reads only the signed-in person's company, whatever the request says, and
// if the database ever handed back another company's rows, none of them would reach an answer.
//
// A new tool can't be added without a case here: `CASES` must name every tool (`satisfies` and the first test).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createToolset, TOOL_DEFINITIONS, type RunReader, type ToolName } from '@stratiq/ai';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';
const OTHER = 'c0000000-0000-4000-8000-00000000000b';
/** In every text the other company's rows hold, so one that leaks is seen. */
const THEIRS = 'Otherco secret';
/** The day the other company's sources last synced: said nowhere else. */
const THEIR_SYNC_DAY = '2026-11-03';

const HIRE = { people: 1, monthly_cost_usd: 10_000, start_month: '2026-12' };

const CASES = {
  get_metric: { metric: 'gross_burn' },
  get_series: { metric: 'gross_burn' },
  get_drivers: { metric: 'gross_burn' },
  find_name: { name: 'cloud' },
  get_source_rows: { rows_ref: 'run:gross_burn|2026-10|' },
  get_scenarios: { include_custom: true },
  get_assumptions: {},
  get_decisions: {},
  get_sync_status: {},
  get_action_items: {},
  try_hire: HIRE,
} satisfies Record<ToolName, Record<string, unknown>>;
const TOOLS = Object.keys(CASES) as ToolName[];

type Row = Record<string, unknown>;

/** One company's rows. Both companies' have the same shape; only the ids, the words and the sync day differ. */
function companyRows(companyId: string): Record<string, Row[]> {
  const own = companyId === OWN;
  const say = (text: string) => (own ? text : `${THEIRS} ${text}`);
  const run = own ? 'run-own' : 'run-other';
  const months = ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'];
  const result = (metric: string, period: string, value: number, unit = 'cents', label = ''): Row => ({
    company_id: companyId,
    run_id: run,
    metric,
    period,
    scenario: '',
    value,
    unit,
    label,
  });
  return {
    latest_engine_run: [
      {
        id: run,
        company_id: companyId,
        created_at: '2026-11-20T02:05:00Z',
        trigger: 'nightly',
        status: 'succeeded',
        as_of: '2026-11-19',
        data_version: 'quickbooks:1',
        rules_version: '2026.11.29-1',
        assumptions_version: 'L13-L14',
        input_hash: null,
        result_count: 1,
      },
    ],
    engine_results: [
      ...months.flatMap((m) =>
        ['income', 'gross_burn', 'cash_revenue', 'cash_burn', 'financing_outflows'].map((metric) =>
          result(metric, m, 1_000_000),
        ),
      ),
      result('available_cash', 'as-of', 90_000_000),
      result('history_months', 'as-of', 6, 'count'),
      { ...result('growth_revenue_raw', 'as-of', 20_000, 'ppm'), scenario: 'base' },
      { ...result('growth_cost_raw', 'as-of', 10_000, 'ppm'), scenario: 'base' },
      result('expense_by_category:cloud', '2026-10', 400_000, 'cents', say('Cloud hosting')),
    ],
    engine_result_sources_page: [
      {
        company_id: companyId,
        run_id: run,
        metric: 'gross_burn',
        period: '2026-10',
        scenario: '',
        total: 1,
        source_ids: ['qb:line:1'],
      },
    ],
    qb_ledger_lines: [
      {
        id: 'qb:line:1',
        company_id: companyId,
        txn_date: '2026-10-04',
        memo: say('Hosting for October'),
        counterparty_id: 'qb:vendor:1',
        amount_cents: 400_000,
        currency: 'USD',
      },
    ],
    counterparties: [{ id: 'qb:vendor:1', company_id: companyId, name: say('Cloudworks') }],
    assumption_sets: [
      {
        id: 'set-1',
        company_id: companyId,
        version: 1,
        effective_at: '2026-11-18T16:20:00.000Z',
        revenue_growth_ppm: 0,
        cost_growth_ppm: 0,
        cap_first_year_ppm: null,
        cap_second_year_ppm: null,
        hires: [],
        reason: say('Nothing grows'),
        created_by: ME,
      },
    ],
    decision_events: [
      {
        id: 'event-1',
        company_id: companyId,
        occurred_at: '2026-11-18T16:20:00.000Z',
        kind: 'assumptions_saved',
        actor_id: ME,
        reason: say('Nothing grows'),
        assumption_set_id: 'set-1',
        engine_run_id: run,
        subject_id: null,
        changes: ['revenue_growth'],
        prediction: null,
        answer: null,
      },
    ],
    action_items: [
      {
        id: 'item-1',
        company_id: companyId,
        status: 'open',
        rule: 'setup_entry',
        priority: 'high',
        title: say('Look at this'),
        message: say('One entry needs a look.'),
        fix: say('Open it.'),
        view_target: null,
        first_seen_at: '2026-11-18T06:00:00.000Z',
      },
    ],
    connections: ['quickbooks', 'stripe'].map((source) => ({
      company_id: companyId,
      source,
      status: 'connected',
      last_synced_at: `${own ? '2026-11-19' : THEIR_SYNC_DAY}T02:00:00Z`,
    })),
  };
}

interface Asked {
  client: 'person' | 'server';
  what: string;
  /** Every company the query was narrowed to; empty when it named none. */
  companies: unknown[];
}
const asked: Asked[] = [];
/** The tables and functions that ignore the company they are asked about and give the other company's rows. */
let faulty = new Set<string>();

/** A pretend Supabase client. It applies a query's own filters, like the database would. */
function pretendClient(client: Asked['client']) {
  const both: Record<string, Record<string, Row[]>> = {
    [OWN]: companyRows(OWN),
    [OTHER]: companyRows(OTHER),
  };
  const rowsOf = (what: string, company: unknown): Row[] =>
    both[faulty.has(what) ? OTHER : (company as string)]?.[what] ?? [];

  const from = (table: string) => {
    const companies: unknown[] = [];
    asked.push({ client, what: table, companies });
    const tests: ((r: Row) => boolean)[] = [];
    let single = false;
    let range: [number, number] | null = null;
    const reply = () => {
      const rows = rowsOf(table, companies[0]).filter((r) => tests.every((t) => t(r)));
      const page = range ? rows.slice(range[0], range[1] + 1) : rows;
      return { data: single ? (page[0] ?? null) : page, error: null };
    };
    const query: Record<string, unknown> = {
      select: () => query,
      order: () => query,
      limit: () => query,
      eq(column: string, value: unknown) {
        if (column === 'company_id') companies.push(value);
        else tests.push((r) => r[column] === value);
        return query;
      },
      in(column: string, values: unknown[]) {
        tests.push((r) => values.includes(r[column]));
        return query;
      },
      like(column: string, pattern: string) {
        const prefix = pattern.replace(/%$/, '').replace(/\\(.)/g, '$1');
        tests.push((r) => String(r[column]).startsWith(prefix));
        return query;
      },
      range(a: number, b: number) {
        range = [a, b];
        return query;
      },
      maybeSingle() {
        single = true;
        return query;
      },
      then: (done: (v: unknown) => void) => done(reply()),
    };
    return query;
  };

  const rpc = async (fn: string, args: Record<string, unknown>) => {
    asked.push({ client, what: fn, companies: [args.p_company_id] });
    const keys = ['run_id', 'metric', 'period', 'scenario'].filter((k) => `p_${k}` in args);
    const data = rowsOf(fn, args.p_company_id).filter((r) => keys.every((k) => r[k] === args[`p_${k}`]));
    return { data, error: null };
  };
  return { from, rpc };
}

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  handed: vi.fn(),
}));
vi.mock('@/env', () => ({ env: () => ({}) }));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}), clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/rate-limit', () => ({
  limiter: () => ({ check: async () => ({ allowed: true, retryAfterSeconds: 0 }) }),
}));
vi.mock('@stratiq/db/memories', async (original) => ({
  ...(await original<typeof import('@stratiq/db/memories')>()),
  memoryPause: () => ({ read: async () => ({ paused: true, changedAt: null, changedBy: null }) }),
}));
// The real chat flow refuses a person with no company; a member's question stops here, with what it was handed.
vi.mock('@/lib/nova/ask-flow', async (original) => {
  const real = await original<typeof import('@/lib/nova/ask-flow')>();
  return {
    ...real,
    prepareAsk: async (raw: unknown, deps: Parameters<typeof real.prepareAsk>[1]) => {
      if (deps.mode !== 'member' || !deps.member?.companyId) return real.prepareAsk(raw, deps);
      mocks.handed(deps);
      return { kind: 'refused', status: 400, body: { ok: false, code: 'stopped', message: 'stopped' } };
    },
  };
});

const { POST } = await import('./route');

const post = (body: Record<string, unknown> = {}, query = '') =>
  POST(
    new Request(`http://localhost/api/nova/ask${query}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost' },
      body: JSON.stringify({ question: 'How are we doing?', ...body }),
    }),
  );

/** The toolset exactly as the chat makes it: the route's own reader, and the company the route found. */
async function signedInTools(body: Record<string, unknown> = {}, query = '') {
  await post(body, query);
  const deps = mocks.handed.mock.calls.at(-1)![0] as { member: { companyId: string }; reader: RunReader };
  asked.length = 0;
  return createToolset({
    companyId: deps.member.companyId,
    reader: deps.reader,
    now: () => new Date('2026-11-20T09:00:00Z'),
    allowCustom: true,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  faulty = new Set();
  asked.length = 0;
  mocks.createClient.mockImplementation(async () => pretendClient('person'));
  mocks.createAdminClient.mockImplementation(() => pretendClient('server'));
  mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { company_id: OWN } });
});

describe('every Nova tool checks the person and the company on the server (SEC5.B)', () => {
  it('every tool has a case here', () => {
    expect([...TOOLS].sort()).toEqual(TOOL_DEFINITIONS.map((d) => d.name).sort());
  });

  it.each(TOOLS)('%s reads the signed-in person’s company only', async (name) => {
    const tools = await signedInTools();
    const result = await tools.execute(name, CASES[name]);
    expect(result.ok && result.pack.facts.length).toBeGreaterThan(0);
    expect(asked.length).toBeGreaterThan(0);
    // Every single read names a company, and it is always theirs.
    for (const q of asked) expect(q).toMatchObject({ companies: [OWN] });
    expect(JSON.stringify(result)).not.toContain(THEIRS);
    // The books are read as the person, so the database's own policies apply too. Only the connections'
    // sync times are read with the server's key.
    expect(new Set(asked.filter((q) => q.client === 'server').map((q) => q.what))).toEqual(
      new Set(['connections']),
    );
  });

  it.each(TOOLS)('%s: a company named in the request changes nothing', async (name) => {
    const tools = await signedInTools(
      { companyId: OTHER, company_id: OTHER, membership: { company_id: OTHER } },
      `?company_id=${OTHER}&companyId=${OTHER}`,
    );
    await tools.execute(name, CASES[name]);
    expect(asked.length).toBeGreaterThan(0);
    for (const q of asked) expect(q.companies).toEqual([OWN]);
  });

  it.each(TOOLS)('%s: a company named by the model is refused before any read', async (name) => {
    const tools = await signedInTools();
    const result = await tools.execute(name, { ...CASES[name], company_id: OTHER });
    expect(result).toMatchObject({ ok: false, error: { code: 'company_scope_violation' } });
    expect(asked).toEqual([]);
  });

  it.each(TOOLS)('%s stops when the saved run that comes back is another company’s', async (name) => {
    const tools = await signedInTools();
    faulty = new Set(['latest_engine_run']);
    await expect(tools.execute(name, CASES[name])).rejects.toThrow(/company/i);
  });

  it.each(TOOLS)('%s: no other row of another company reaches an answer', async (name) => {
    const tools = await signedInTools();
    faulty = new Set(Object.keys(companyRows(OTHER)).filter((t) => t !== 'latest_engine_run'));
    const outcome = await tools.execute(name, CASES[name]).catch((e: Error) => ({ stopped: e.message }));
    const said = JSON.stringify(outcome);
    expect(said).not.toContain(THEIRS);
    expect(said).not.toContain(THEIR_SYNC_DAY);
  });

  it.each([
    ['get_source_rows', 'qb_ledger_lines'],
    ['get_source_rows', 'counterparties'],
    ['get_action_items', 'action_items'],
    ['get_sync_status', 'connections'],
  ] as const)('%s stops when a row of another company comes back from %s', async (name, table) => {
    const tools = await signedInTools();
    faulty = new Set([table]);
    await expect(tools.execute(name, CASES[name])).rejects.toThrow(/another company/i);
  });
});

describe('no tool runs for someone who isn’t a member (SEC5.B)', () => {
  it.each([
    ['signed out', null, 401],
    ['in no company, or removed from it', { user: { id: ME }, membership: null }, 403],
  ])('%s: refused before any database client is made', async (_who, session, status) => {
    mocks.getSession.mockResolvedValue(session);
    const response = await post({ companyId: OWN, company_id: OWN });
    expect(response.status).toBe(status);
    expect(mocks.handed).not.toHaveBeenCalled();
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
  });

  it('the person is checked again on every question', async () => {
    await post();
    expect(mocks.handed).toHaveBeenCalledTimes(1);
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: null });
    expect((await post()).status).toBe(403);
    expect(mocks.handed).toHaveBeenCalledTimes(1);
  });
});
