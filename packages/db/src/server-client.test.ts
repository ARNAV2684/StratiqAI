// S12.2.1 · The jobs' server client names the person it acts for only when asked (x-sq-actor), so the audit
// log and the database's checks name them; without an actor it sends no such header.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createClient = vi.hoisted(() => vi.fn((..._args: unknown[]) => ({})));
vi.mock('@supabase/supabase-js', () => ({ createClient }));

const { createServerDb } = await import('./server-client');

const options = () => createClient.mock.calls.at(-1)![2] as { global?: { headers?: Record<string, string> } };

describe('createServerDb', () => {
  beforeEach(() => createClient.mockClear());

  it('names the actor when one is given', () => {
    createServerDb('https://x.supabase.co', 'secret', { actorId: 'a0000000-0000-4000-8000-000000000001' });
    expect(options().global?.headers).toEqual({ 'x-sq-actor': 'a0000000-0000-4000-8000-000000000001' });
  });

  it('sends no actor header otherwise, as before', () => {
    createServerDb('https://x.supabase.co', 'secret');
    createServerDb('https://x.supabase.co', 'secret', { actorId: '' });
    for (const call of createClient.mock.calls)
      expect((call[2] as { global?: unknown }).global).toBeUndefined();
  });
});
