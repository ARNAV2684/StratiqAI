/** A paused or closed client (Arnav, 24 Dec 2026): nothing reads their books by itself. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  status: 'active',
  sent: [] as unknown[],
  cleaned: 0,
}));
const company = (companyId: string, status: string) => ({ companyId, status, timezone: 'UTC' });
const listed = async () => [
  company('open', 'active'),
  company('paused', 'paused'),
  company('closed', 'closed'),
];

vi.mock('@stratiq/db', async (original) => ({
  ...(await original<object>()),
  getCompany: async () => ({ status: h.status }),
}));
vi.mock('@stratiq/db/connectors', () => ({
  getStripeConnection: async () => ({ id: 'c', status: 'connected', livemode: false }),
  listConnectedQuickBooksCompanies: listed,
  listConnectedStripeCompanies: listed,
}));
vi.mock('../stripe-data/deps', () => ({ serverDbFromEnv: () => ({}), stripeSyncDeps: () => ({}) }));
vi.mock('../quickbooks/deps', () => ({}));
vi.mock('../links', () => ({}));
vi.mock('../quickbooks/realm', () => ({}));
vi.mock('../stripe-data/sync', async (original) => ({
  ...(await original<object>()),
  linkStripePayouts: async () => ({ read: 0 }),
  cleanStripeCompany: async () => (h.cleaned++, { written: {}, problems: [] }),
}));

const { quickBooksChanged, quickBooksNightly } = await import('./quickbooks');
const { stripeDataChanged, stripeDataNightly } = await import('./stripe-data');

const step = {
  run: async (_name: string, fn: () => unknown) => fn(),
  sendEvent: async (_name: string, event: unknown) => void h.sent.push(event),
};
type Handler = (ctx: { event: { data: unknown }; step: typeof step }) => Promise<unknown>;
const run = (fn: unknown) => (fn as { fn: Handler }).fn({ event: { data: { companyId: 'co-1' } }, step });

beforeEach(() => {
  h.status = 'active';
  h.sent = [];
  h.cleaned = 0;
  vi.useFakeTimers({ now: new Date('2026-12-24T02:30:00Z') });
});
afterEach(() => vi.useRealTimers());

describe.each([
  ['QuickBooks', quickBooksNightly],
  ['Stripe', stripeDataNightly],
])('the nightly %s sync', (_name, fn) => {
  it('starts for open clients only', async () => {
    expect(await run(fn)).toEqual({ started: 1 });
    expect(h.sent).toEqual([[expect.objectContaining({ data: { companyId: 'open', kind: 'nightly' } })]]);
  });
});

describe.each([
  ['QuickBooks', quickBooksChanged],
  ['Stripe', stripeDataChanged],
])('a change %s told us about', (_name, fn) => {
  it('is read for an open client', async () => {
    await run(fn);
    expect(h.sent).toHaveLength(1);
  });

  it.each(['paused', 'closed'])('is left alone for a %s one', async (status) => {
    h.status = status;
    expect(await run(fn)).toMatchObject({ status: 'skipped' });
    expect(h.sent).toEqual([]);
    expect(h.cleaned).toBe(0);
  });
});
