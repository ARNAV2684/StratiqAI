/** Security sprint SEC3.A · Setting up the phone code, typing it at sign-in, and turning it off. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({
  login: null as null | Record<string, unknown>,
  allowed: true,
  verifyError: null as null | { code: string },
  events: [] as string[],
  calls: [] as string[],
}));

vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock('@/lib/audit', () => ({ logEvent: async (action: string) => void s.events.push(action) }));
vi.mock('@/lib/rate-limit', () => ({ limiter: () => ({ check: async () => ({ allowed: s.allowed }) }) }));
vi.mock('./landing', () => ({ landing: async (next: string | null) => next ?? '/command' }));
vi.mock('./two-step', async (original) => ({
  ...(await original<typeof import('./two-step')>()),
  readLogin: async () => s.login,
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      mfa: {
        enroll: async () => {
          s.calls.push('enroll');
          return {
            data: {
              id: '0fac0000-0000-4000-8000-000000000002',
              totp: { qr_code: 'data:image/svg+xml;utf-8,<svg fill="#000"/>', secret: 'ABCDEFGH' },
            },
            error: null,
          };
        },
        unenroll: async ({ factorId }: { factorId: string }) => {
          s.calls.push(`unenroll ${factorId}`);
          return { data: {}, error: null };
        },
        challengeAndVerify: async ({ factorId, code }: { factorId: string; code: string }) => {
          s.calls.push(`verify ${factorId} ${code}`);
          return { data: {}, error: s.verifyError };
        },
      },
    },
  }),
}));

const { confirmSetUpAction, enterCodeAction, startSetUpAction, turnOffAction } =
  await import('./two-step-actions');

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
const FACTOR = '0fac0000-0000-4000-8000-000000000001';
const login = (over: Record<string, unknown> = {}) => ({
  user: { id: 'u1', email: 'olga@acme.test' },
  codeNeeded: false,
  setUpNeeded: false,
  twoStepOn: false,
  factorId: null,
  unfinished: [],
  ...over,
});
const owesCode = () => login({ codeNeeded: true, twoStepOn: true, factorId: FACTOR });
const allOn = () => login({ twoStepOn: true, factorId: FACTOR });

beforeEach(() => {
  s.login = null;
  s.allowed = true;
  s.verifyError = null;
  s.events = [];
  s.calls = [];
});

describe('the code at sign-in', () => {
  it('lets the person in with the right code, and logs the sign-in then', async () => {
    s.login = owesCode();
    await expect(enterCodeAction({}, form({ code: '123 456', next: '/revenue' }))).rejects.toThrow(
      'REDIRECT /revenue',
    );
    expect(s.calls).toEqual([`verify ${FACTOR} 123456`]);
    expect(s.events).toEqual(['auth.signed_in']);
  });

  it('a wrong code gets nowhere, signs nobody in, and is logged (SEC3.E)', async () => {
    s.login = owesCode();
    s.verifyError = { code: 'mfa_verification_failed' };
    expect((await enterCodeAction({}, form({ code: '123456' }))).error).toMatch(/didn’t match/);
    expect(s.events).toEqual(['auth.two_step_failed']);
  });

  it('stops after too many tries, before asking Supabase', async () => {
    s.login = owesCode();
    s.allowed = false;
    expect((await enterCodeAction({}, form({ code: '123456' }))).error).toMatch(/Too many/);
    expect(s.calls).toEqual([]);
  });

  it('goes back to choosing the new password after a reset link', async () => {
    s.login = owesCode();
    await expect(enterCodeAction({}, form({ code: '123456', next: '/reset-password' }))).rejects.toThrow(
      'REDIRECT /reset-password',
    );
  });

  it('never sends anyone to another site', async () => {
    s.login = owesCode();
    await expect(enterCodeAction({}, form({ code: '123456', next: 'https://evil.test' }))).rejects.toThrow(
      'REDIRECT /command',
    );
  });

  it('without a password first there is nothing to type a code for', async () => {
    await expect(enterCodeAction({}, form({ code: '123456' }))).rejects.toThrow('REDIRECT /sign-in');
    expect(s.calls).toEqual([]);
  });
});

describe('setting it up', () => {
  it('clears an unfinished try, then gives a picture to scan and a key to type', async () => {
    s.login = login({ unfinished: ['old'] });
    const state = await startSetUpAction();
    expect(s.calls).toEqual(['unenroll old', 'enroll']);
    expect(state).toMatchObject({ factorId: '0fac0000-0000-4000-8000-000000000002', secret: 'ABCDEFGH' });
    expect(state.qr).toBe(`data:image/svg+xml;base64,${btoa('<svg fill="#000"/>')}`);
  });

  it('is on only once a code from the phone is accepted', async () => {
    s.login = login();
    await expect(confirmSetUpAction({}, form({ factorId: FACTOR, code: '123456' }))).rejects.toThrow(
      'REDIRECT /two-step',
    );
    expect(s.events).toEqual(['auth.two_step_on']);
  });

  it('works for someone who has to set it up before going on, and keeps where they were going (SEC3.B)', async () => {
    s.login = login({ setUpNeeded: true });
    expect((await startSetUpAction()).error).toBeUndefined();
    await expect(
      confirmSetUpAction({}, form({ factorId: FACTOR, code: '123456', next: '/accept-invites' })),
    ).rejects.toThrow('REDIRECT /two-step?next=%2Faccept-invites');
  });

  it('a second phone can’t be added over the first, and a half sign-in can’t set anything up', async () => {
    s.login = allOn();
    expect((await startSetUpAction()).error).toMatch(/already on/);
    s.login = owesCode();
    await expect(startSetUpAction()).rejects.toThrow('REDIRECT /sign-in/code');
    expect(s.calls).toEqual([]);
  });
});

describe('turning it off', () => {
  it('needs a code from the phone, and is logged', async () => {
    s.login = allOn();
    await expect(turnOffAction({}, form({ code: '123456' }))).rejects.toThrow('REDIRECT /two-step');
    expect(s.calls).toEqual([`verify ${FACTOR} 123456`, `unenroll ${FACTOR}`]);
    expect(s.events).toEqual(['auth.two_step_off']);
  });

  it('stays on when the code is wrong', async () => {
    s.login = allOn();
    s.verifyError = { code: 'mfa_verification_failed' };
    expect((await turnOffAction({}, form({ code: '000000' }))).error).toMatch(/didn’t match/);
    expect(s.calls).toEqual([`verify ${FACTOR} 000000`]);
    expect(s.events).toEqual([]);
  });
});
