/**
 * Security sprint SEC4.B · Chats and thumbs are every member's own, viewers included. The server's key acts for
 * them only once they are known to be in the company; nobody else gets a client at all.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';
const m = vi.hoisted(() => ({ session: null as unknown, createAdminClient: vi.fn(() => ({})) }));
vi.mock('@/lib/auth/session', () => ({ getSession: async () => m.session }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: m.createAdminClient }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));

const { memberChatsDeps } = await import('./chats-deps');
const { memberFeedbackDeps } = await import('./feedback-deps');

beforeEach(() => vi.clearAllMocks());

describe.each([
  ['earlier chats', memberChatsDeps],
  ['thumbs', memberFeedbackDeps],
])('%s', (_name, deps) => {
  it.each(['owner', 'advisor', 'admin', 'member', 'viewer'])('work for the %s', async (role) => {
    m.session = { user: { id: ME }, membership: { role, company_id: OWN } };
    expect((await deps()).member).toEqual({ userId: ME, companyId: OWN });
    expect(m.createAdminClient).toHaveBeenCalledExactlyOnceWith({ userId: ME, context: {} });
  });

  it('make no client for someone signed out, or in no company', async () => {
    for (const session of [null, { user: { id: ME }, membership: null }]) {
      m.session = session;
      await deps();
    }
    expect(m.createAdminClient).not.toHaveBeenCalled();
  });
});
