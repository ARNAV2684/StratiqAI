/** "Client health" in the admin console (24 Dec 2026): what staff see about a client's data, and who needs help. */
import { describe, expect, it } from 'vitest';
import {
  attentionList,
  sourceHealth,
  type AttentionInput,
  type ConnectionRow,
  type SyncRow,
} from './client-health';

const NOW = Date.parse('2026-12-24T12:00:00Z');
const ago = (hours: number) => new Date(NOW - hours * 3600_000).toISOString();

const connection = (over: Partial<ConnectionRow> = {}): ConnectionRow => ({
  company_id: 'co-1',
  source: 'quickbooks',
  status: 'connected',
  last_synced_at: ago(5),
  disconnected_at: null,
  refresh_token_expires_at: ago(-24 * 80),
  ...over,
});
const run = (over: Partial<SyncRow> = {}): SyncRow => ({
  id: 'run-1',
  company_id: 'co-1',
  source: 'quickbooks',
  kind: 'nightly',
  status: 'succeeded',
  counts: {},
  error: null,
  started_at: ago(5),
  finished_at: ago(5),
  ...over,
});
const health = (c: Partial<ConnectionRow> | null, r: Partial<SyncRow> | null = {}) =>
  sourceHealth('quickbooks', c && connection(c), r && run(r), NOW);

describe("one source's health", () => {
  it('is fine after a good sync', () => {
    expect(health({})).toMatchObject({ label: 'Connected', problem: null, canRefresh: true });
  });

  it('a failed sync is a problem staff can retry', () => {
    const h = health({}, { status: 'failed', error: 'The sync stopped: timeout' });
    expect(h).toMatchObject({ tone: 'red', canRefresh: true });
    expect(h.problem).toMatch(/last QuickBooks sync failed/);
  });

  it('nothing read for more than a day is a problem', () => {
    expect(health({ last_synced_at: ago(40) }).problem).toMatch(/more than a day/);
  });

  it.each(['quickbooks', 'stripe'] as const)(
    'a lost %s connection needs the client, not a retry',
    (source) => {
      const h = sourceHealth(source, connection({ source, status: 'error' }), null, NOW);
      expect(h).toMatchObject({ label: 'Needs reconnecting', canRefresh: false });
      expect(h.problem).toMatch(/client/);
    },
  );

  it('a disconnected source says so', () => {
    expect(health({ status: 'disconnected' })).toMatchObject({ canRefresh: false, label: 'Disconnected' });
    expect(health({ status: 'disconnected' }).problem).toMatch(/disconnected/i);
  });

  it('a sync running for hours is stuck; a fresh one is not', () => {
    expect(health({}, { status: 'running', started_at: ago(4) }).problem).toMatch(/still running/);
    expect(health({}, { status: 'running', started_at: ago(0.1) }).problem).toBeNull();
  });

  it('warns before Intuit’s approval runs out', () => {
    expect(health({ refresh_token_expires_at: ago(-24 * 5) }).problem).toMatch(/approval/);
  });

  it('never connected is not a problem by itself', () => {
    expect(health(null, null)).toMatchObject({ label: 'Not connected', problem: null, canRefresh: false });
  });
});

const company = (over: object = {}) => ({
  id: 'co-1',
  name: 'Acme',
  status: 'active',
  onboarding_completed_at: ago(500),
  ...over,
});
const input = (over: Partial<AttentionInput> = {}): AttentionInput => ({
  companies: [company()],
  connections: [connection()],
  runs: [run()],
  invites: [],
  progress: [],
  leads: [],
  ...over,
});
const progress = {
  company_id: 'co-1',
  welcome_seen_at: ago(100),
  details_saved_at: ago(100),
  quickbooks_status: 'pending',
  stripe_status: 'pending',
  first_sync_status: 'pending',
  first_look_at: null,
  updated_at: ago(100),
};
const invite = (over: object = {}) => ({
  id: 'inv-1',
  email: 'ada@example.com',
  company_id: 'co-1',
  status: 'pending',
  expires_at: ago(1),
  sent_at: ago(170),
  created_at: ago(170),
  company: { id: 'co-1', name: 'Acme' },
  ...over,
});
const list = (over: Partial<AttentionInput>) => attentionList(input(over), NOW);

describe('who needs attention', () => {
  it('is empty when all is well', () => {
    expect(list({})).toEqual([]);
  });

  it('uses the newest sync: a failure that later worked is over', () => {
    const failed = run({ id: 'old', status: 'failed', started_at: ago(9) });
    expect(list({ runs: [failed, run()] })).toEqual([]);
    expect(list({ runs: [run({ started_at: ago(9) }), { ...failed, started_at: ago(5) }] })).toMatchObject([
      { who: 'Acme', href: '/admin/clients/co-1', what: expect.stringMatching(/QuickBooks.*failed/) },
    ]);
  });

  it.each(['paused', 'closed'])('leaves a %s client out', (status) => {
    const over = { connections: [connection({ status: 'error' })], invites: [invite()] };
    expect(list(over)).toHaveLength(2);
    expect(list({ ...over, companies: [company({ status })] })).toEqual([]);
  });

  it('an invite that ran out or was never sent, unless a newer one replaced it', () => {
    expect(list({ invites: [invite()] })[0]?.what).toMatch(/ada@example.com ran out/);
    expect(list({ invites: [invite({ sent_at: null, expires_at: ago(-9) })] })[0]?.what).toMatch(
      /wasn’t sent/,
    );
    const newer = invite({ id: 'inv-2', status: 'accepted', created_at: ago(2) });
    expect(list({ invites: [invite(), newer] })).toEqual([]);
  });

  it('a client who stopped part-way through onboarding for three days', () => {
    const companies = [company({ status: 'onboarding', onboarding_completed_at: null })];
    const quiet = { companies, connections: [], runs: [] };
    expect(list({ ...quiet, progress: [progress] })[0]?.what).toMatch(/Step 4 of 7 · QuickBooks/);
    expect(list({ ...quiet, progress: [{ ...progress, updated_at: ago(20) }] })).toEqual([]);
  });

  it('a new lead nobody answered for three days', () => {
    const lead = { id: 'l1', name: 'Bo', company: 'Bo Co', status: 'new', created_at: ago(80) };
    expect(list({ leads: [lead] })).toMatchObject([{ who: 'Bo Co', href: '/admin/leads/l1' }]);
    expect(list({ leads: [{ ...lead, status: 'contacted' }] })).toEqual([]);
    expect(list({ leads: [{ ...lead, created_at: ago(5) }] })).toEqual([]);
  });

  it('puts broken data first', () => {
    const lead = { id: 'l1', name: 'Bo', company: 'Bo Co', status: 'new', created_at: ago(900) };
    const items = list({
      leads: [lead],
      invites: [invite()],
      connections: [connection({ status: 'error' })],
    });
    expect(items.map((i) => i.tone)).toEqual(['red', 'amber', 'blue']);
  });
});
