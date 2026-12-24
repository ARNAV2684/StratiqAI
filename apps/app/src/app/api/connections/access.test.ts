/**
 * Security sprint SEC4.B · The Connections routes, role by role. Looking and "Refresh now" are for everyone in
 * the company and use the person's own session, so the database decides what they can read. Only a disconnect
 * uses the server's key, and only for an owner, admin or Advisor (CFO).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';

const m = vi.hoisted(() => ({
  session: null as unknown,
  createAdminClient: vi.fn(() => 'the server key'),
  load: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({ state: 'connected' })),
  refresh: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({
    status: 202,
    body: { started: true },
  })),
  connection: vi.fn<(...args: unknown[]) => Promise<null>>(async () => null),
}));
vi.mock('@/env', () => ({ env: () => ({}) }));
vi.mock('@/lib/auth/session', () => ({ getSession: async () => m.session }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: m.createAdminClient }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => 'their own session' }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/audit', () => ({ logEvent: vi.fn() }));
vi.mock('@/lib/quickbooks/load', () => ({ loadQuickBooksStatus: m.load }));
vi.mock('@/lib/stripe-data/load', () => ({ loadStripeStatus: m.load }));
vi.mock('@/lib/connections/refresh-now', () => ({ refreshNow: m.refresh }));
vi.mock('@stratiq/jobs', () => ({ quickBooksEnvironmentOf: vi.fn() }));
vi.mock('@stratiq/db/connectors', () => ({
  VaultSecretStore: class {},
  getQuickBooksConnection: m.connection,
  getStripeConnection: m.connection,
  markQuickBooksConnection: vi.fn(),
  markStripeConnection: vi.fn(),
}));

const routes = {
  quickbooks: {
    status: (await import('./quickbooks/status/route')).GET,
    refresh: (await import('./quickbooks/refresh/route')).POST,
    disconnect: (await import('./quickbooks/disconnect/route')).POST,
  },
  stripe: {
    status: (await import('./stripe/status/route')).GET,
    refresh: (await import('./stripe/refresh/route')).POST,
    disconnect: (await import('./stripe/disconnect/route')).POST,
  },
};
const ROLES = ['owner', 'advisor', 'admin', 'member', 'viewer'];
const as = (role: string) => {
  m.session = { user: { id: ME }, membership: { role, company_id: OWN, company: { id: OWN } } };
};

beforeEach(() => vi.clearAllMocks());

describe.each(['quickbooks', 'stripe'] as const)('%s', (source) => {
  const { status, refresh, disconnect } = routes[source];

  it.each(ROLES)('the %s sees its status and can refresh it, with their own session', async (role) => {
    as(role);
    expect((await status()).status).toBe(200);
    expect(m.load).toHaveBeenCalledExactlyOnceWith('their own session', OWN);
    expect((await refresh()).status).toBe(202);
    expect(m.refresh).toHaveBeenCalledExactlyOnceWith('their own session', OWN, source);
    expect(m.createAdminClient).not.toHaveBeenCalled();
  });

  it.each(['owner', 'advisor', 'admin'])('the %s may disconnect it', async (role) => {
    as(role);
    // Nothing is connected here: 409 is the answer after the role was accepted.
    expect((await disconnect()).status).toBe(409);
    expect(m.connection).toHaveBeenCalledExactlyOnceWith('the server key', OWN);
  });

  it.each(['member', 'viewer'])('a %s may not, and no key is made', async (role) => {
    as(role);
    expect((await disconnect()).status).toBe(403);
    expect(m.createAdminClient).not.toHaveBeenCalled();
  });

  it('refuses someone signed out, and someone in no company', async () => {
    m.session = null;
    for (const route of [status, refresh, disconnect]) expect((await route()).status).toBe(401);
    m.session = { user: { id: ME }, membership: null };
    for (const route of [status, refresh, disconnect]) expect((await route()).status).toBe(403);
    expect(m.createAdminClient).not.toHaveBeenCalled();
  });
});
