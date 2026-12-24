/**
 * Security sprint SEC4.B · Coming back from Intuit or Stripe. The role is checked again on the way back, not
 * only when the person left: someone who may no longer connect a source connects nothing.
 */
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';

const m = vi.hoisted(() => ({
  session: null as unknown,
  createAdminClient: vi.fn(() => 'the server key'),
  finish: vi.fn(),
  saveRow: vi.fn(),
  outcome: vi.fn(),
  send: vi.fn(),
}));
vi.mock('@/env', () => ({ env: () => ({ APP_URL: 'https://app.example' }) }));
vi.mock('@/lib/auth/session', () => ({ getSession: async () => m.session }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: m.createAdminClient }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/audit', () => ({ logEvent: vi.fn() }));
vi.mock('@/lib/onboarding/connect', () => ({
  connectResultPath: (_m: unknown, source: string, result: string) => `/connections?${source}=${result}`,
  saveConnectOutcome: m.outcome,
}));
vi.mock('@/lib/quickbooks/connect', () => ({ NONCE_COOKIE: 'n', finishQuickBooksConnect: m.finish }));
vi.mock('@/lib/stripe-data/connect', () => ({
  STRIPE_NONCE_COOKIE: 'n',
  STRIPE_CONNECT_COOKIE_PATH: '/api/connect/stripe',
  finishStripeConnect: m.finish,
}));
vi.mock('@stratiq/db/connectors', () => ({
  VaultSecretStore: class {},
  SupabaseCursorStore: class {},
  getStripeConnection: async () => null,
  saveQuickBooksConnectionRow: m.saveRow,
  saveStripeConnectionRow: m.saveRow,
}));
vi.mock('@stratiq/jobs', () => ({
  inngest: { send: m.send },
  QUICKBOOKS_SYNC_EVENT: 'qb',
  STRIPE_SYNC_EVENT: 'stripe',
  quickBooksOAuthSettings: () => ({ connectEnvironment: 'sandbox', sandbox: {} }),
  stripeAppConfig: () => ({ mode: 'test' }),
}));

const quickbooks = (await import('./quickbooks/callback/route')).GET;
const stripe = (await import('./stripe/callback/route')).GET;

const as = (role: string) => {
  m.session = { user: { id: ME }, membership: { role, company_id: OWN, company: { id: OWN } } };
};

beforeEach(() => {
  vi.clearAllMocks();
  m.finish.mockResolvedValue({ ok: true, record: { environment: 'sandbox' }, accountChanged: false });
});

describe.each([
  ['quickbooks', quickbooks],
  ['stripe', stripe],
])('coming back from %s', (source, GET) => {
  const back = async () => {
    const response = await GET(
      new NextRequest(`https://app.example/api/connect/${source}/callback?code=c&state=s`),
    );
    return response.headers.get('location');
  };

  it.each(['viewer', 'member'])('a %s connects nothing, and is told so', async (role) => {
    as(role);
    expect(await back()).toBe(`https://app.example/connections?${source}=not-allowed`);
    expect(m.createAdminClient).not.toHaveBeenCalled();
    expect(m.finish).not.toHaveBeenCalled();
    expect(m.saveRow).not.toHaveBeenCalled();
    expect(m.send).not.toHaveBeenCalled();
  });

  it.each(['owner', 'admin', 'advisor'])('the %s connects it for their own company', async (role) => {
    as(role);
    expect(await back()).toBe(`https://app.example/connections?${source}=connected`);
    expect(m.finish).toHaveBeenCalledWith(expect.objectContaining({ companyId: OWN, userId: ME }));
    expect(m.saveRow).toHaveBeenCalledOnce();
    expect(m.send).toHaveBeenCalledOnce();
  });

  it('someone signed out connects nothing', async () => {
    m.session = null;
    expect(await back()).toBe(`https://app.example/connections?${source}=signed-out`);
    expect(m.createAdminClient).not.toHaveBeenCalled();
  });
});
