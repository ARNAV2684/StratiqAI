/**
 * Security sprint SEC2.E · Inviting someone who already works in another company. When the email can't go
 * (Arnav, 23 Dec 2026: "Show a link to share"), the invite stays open for the owner to share its link.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  email: { ok: true, adapter: 'resend' } as { ok: boolean; adapter: string },
  sent: [] as { to: string | string[]; html: string }[],
  updates: [] as Record<string, unknown>[],
  /** What the database holds for the invite. */
  invite: {} as Record<string, unknown>,
  actors: [] as unknown[],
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
  createAdminClient: (actor: unknown) => (
    state.actors.push(actor),
    {
      auth: { admin: { inviteUserByEmail: async () => ({ data: {}, error: { code: 'email_exists' } }) } },
      from: (table: string) => ({
        select: () => ({
          eq: () =>
            table === 'memberships'
              ? Promise.resolve({ count: 1 })
              : {
                  maybeSingle: async () => ({
                    data: table === 'profiles' ? { id: 'u1' } : state.invite,
                    error: null,
                  }),
                },
        }),
        update: (row: Record<string, unknown>) => {
          state.updates.push(row);
          return { eq: async () => ({ error: null }) };
        },
      }),
    }
  ),
}));

const { sendInviteEmail } = await import('./send');

const teammate = (role: string, companyId = 'globex') => ({
  by: 'team' as const,
  session: { user: { id: 'u-team' }, membership: { company_id: companyId, role } },
});
const OWNER = teammate('owner');

beforeEach(() => {
  state.actors = [];
  state.invite = {
    id: 'i1',
    email: 'priya@cfo.test',
    role: 'advisor',
    status: 'pending',
    send_count: 0,
    company_id: 'globex',
    company: { name: 'Globex' },
  };
  state.email = { ok: true, adapter: 'resend' };
  state.sent = [];
  state.updates = [];
});

describe('inviting a login that already exists (SEC2.E)', () => {
  it('emails a plain link to the accept page and records it as sent', async () => {
    expect(await sendInviteEmail('i1', OWNER)).toEqual({ ok: true, kind: 'added' });
    expect(state.sent[0]?.html).toContain('href="https://app.example/accept-invites"');
    expect(state.updates[0]).toMatchObject({ status: 'pending', invited_user_id: 'u1', send_count: 1 });
    expect(state.updates[0]?.sent_at).toBeTruthy();
  });

  it.each([
    ['the email service refuses it', { ok: false, adapter: 'resend' }],
    ['no email service is set up (it only goes to the log)', { ok: true, adapter: 'log' }],
  ])('when %s, the invite stays open to share, and is never marked as sent', async (_when, result) => {
    state.email = result;
    expect(await sendInviteEmail('i1', OWNER)).toEqual({ ok: true, kind: 'share-link' });
    expect(state.updates[0]).toMatchObject({ status: 'pending', invited_user_id: 'u1' });
    expect(state.updates[0]).not.toHaveProperty('sent_at');
    expect(state.updates[0]).not.toHaveProperty('send_count');
  });
});

describe('who may send it (SEC4.B)', () => {
  const nothingSent = () => {
    expect(state.sent).toEqual([]);
    expect(state.updates).toEqual([]);
  };
  const staff = (staffRole: string | null) => ({
    by: 'staff' as const,
    session: { user: { id: 'u-staff' }, staffRole: staffRole as 'admin' | null },
  });

  it.each([
    ['a viewer', teammate('viewer')],
    ['a member', teammate('member')],
    ['the owner of another company', teammate('owner', 'acme')],
    ['an admin, for an Advisor (CFO): only the owner invites one', teammate('admin')],
    ['support staff', staff('support')],
    ['someone who isn’t on our team', staff(null)],
    ['a visitor with another address', { by: 'invitee' as const, email: 'mallory@example.com' }],
  ])('refuses %s, as if the invite didn’t exist', async (_who, sender) => {
    expect(await sendInviteEmail('i1', sender)).toMatchObject({ ok: false, reason: 'not-found' });
    nothingSent();
  });

  it.each(['owner', 'admin', 'advisor'])('the %s sends a teammate’s', async (role) => {
    state.invite.role = 'member';
    expect(await sendInviteEmail('i1', teammate(role))).toMatchObject({ ok: true });
    expect(state.actors).toEqual([{ userId: 'u-team', context: {} }]);
  });

  it.each(['admin', 'sales'])('our %s staff send any, and are named in the audit log', async (role) => {
    expect(await sendInviteEmail('i1', staff(role))).toMatchObject({ ok: true });
    expect(state.actors).toEqual([{ userId: 'u-staff', context: {} }]);
  });

  it('the invitee gets their own again, without moving its end date; our team’s does move it', async () => {
    expect(await sendInviteEmail('i1', { by: 'invitee', email: 'priya@cfo.test' })).toMatchObject({
      ok: true,
    });
    expect(state.updates[0]).not.toHaveProperty('expires_at');
    expect(state.actors).toEqual([{ userId: undefined, context: {} }]);
    await sendInviteEmail('i1', OWNER);
    expect(state.updates[1]).toHaveProperty('expires_at');
  });
});
