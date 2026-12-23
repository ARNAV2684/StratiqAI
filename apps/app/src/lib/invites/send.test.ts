/**
 * Security sprint SEC2.E · Inviting someone who already works in another company. When the email can't go
 * (Arnav, 23 Dec 2026: "Show a link to share"), the invite stays open for the owner to share its link.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  email: { ok: true, adapter: 'resend' } as { ok: boolean; adapter: string },
  sent: [] as { to: string | string[]; html: string }[],
  updates: [] as Record<string, unknown>[],
}));

vi.mock('@/env', () => ({ env: () => ({ APP_URL: 'https://app.example' }) }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/email', () => ({
  emailSender: () => ({
    send: async (message: { to: string; html: string }) => {
      state.sent.push(message);
      return state.email;
    },
  }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    auth: { admin: { inviteUserByEmail: async () => ({ data: {}, error: { code: 'email_exists' } }) } },
    from: (table: string) => ({
      select: () => ({
        eq: () =>
          table === 'memberships'
            ? Promise.resolve({ count: 1 })
            : {
                maybeSingle: async () => ({
                  data:
                    table === 'profiles'
                      ? { id: 'u1' }
                      : {
                          id: 'i1',
                          email: 'priya@cfo.test',
                          role: 'advisor',
                          status: 'pending',
                          send_count: 0,
                          company: { name: 'Globex' },
                        },
                  error: null,
                }),
              },
      }),
      update: (row: Record<string, unknown>) => {
        state.updates.push(row);
        return { eq: async () => ({ error: null }) };
      },
    }),
  }),
}));

const { sendInviteEmail } = await import('./send');

beforeEach(() => {
  state.email = { ok: true, adapter: 'resend' };
  state.sent = [];
  state.updates = [];
});

describe('inviting a login that already exists (SEC2.E)', () => {
  it('emails a plain link to the accept page and records it as sent', async () => {
    expect(await sendInviteEmail('i1', 'owner')).toEqual({ ok: true, kind: 'added' });
    expect(state.sent[0]?.html).toContain('href="https://app.example/accept-invites"');
    expect(state.updates[0]).toMatchObject({ status: 'pending', invited_user_id: 'u1', send_count: 1 });
    expect(state.updates[0]?.sent_at).toBeTruthy();
  });

  it.each([
    ['the email service refuses it', { ok: false, adapter: 'resend' }],
    ['no email service is set up (it only goes to the log)', { ok: true, adapter: 'log' }],
  ])('when %s, the invite stays open to share, and is never marked as sent', async (_when, result) => {
    state.email = result;
    expect(await sendInviteEmail('i1', 'owner')).toEqual({ ok: true, kind: 'share-link' });
    expect(state.updates[0]).toMatchObject({ status: 'pending', invited_user_id: 'u1' });
    expect(state.updates[0]).not.toHaveProperty('sent_at');
    expect(state.updates[0]).not.toHaveProperty('send_count');
  });
});
