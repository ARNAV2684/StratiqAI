import { describe, expect, it } from 'vitest';
import { cleanCode, codePathFor, groupSecret, owedPath, readLogin, setUpPathFor } from './two-step';

type Factor = { id: string; factor_type: string; status: string };
const client = (factors: Factor[] | undefined, aal: string | null, required: boolean | null = false) =>
  ({
    rpc: async () =>
      required === null ? { data: null, error: { code: 'X' } } : { data: required, error: null },
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1', email: 'olga@acme.test', factors } }, error: null }),
      getClaims: async () => (aal ? { data: { claims: { aal } }, error: null } : { data: null, error: {} }),
    },
  }) as never;
const phone = { id: 'f1', factor_type: 'totp', status: 'verified' };

describe('readLogin (SEC3.A)', () => {
  it('someone with no phone set up is fully signed in by their password', async () => {
    expect(await readLogin(client(undefined, 'aal1'))).toMatchObject({ codeNeeded: false, twoStepOn: false });
  });

  it('someone with a phone set up still needs the code after their password', async () => {
    expect(await readLogin(client([phone], 'aal1'))).toMatchObject({
      codeNeeded: true,
      twoStepOn: true,
      factorId: 'f1',
    });
  });

  it('and is fully signed in once the code is accepted', async () => {
    expect(await readLogin(client([phone], 'aal2'))).toMatchObject({ codeNeeded: false, twoStepOn: true });
  });

  it('a set-up that was started and never finished asks for nothing', async () => {
    expect(await readLogin(client([{ ...phone, status: 'unverified' }], 'aal1'))).toMatchObject({
      codeNeeded: false,
      twoStepOn: false,
      unfinished: ['f1'],
    });
  });

  it('asks for the code when it can’t tell whether one was given', async () => {
    expect(await readLogin(client([phone], null))).toMatchObject({ codeNeeded: true });
  });

  it('someone who must have a phone and has none sets one up first, whatever their role (SEC3.B)', async () => {
    expect(await readLogin(client(undefined, 'aal1', true))).toMatchObject({
      codeNeeded: false,
      setUpNeeded: true,
    });
    expect(await readLogin(client([{ ...phone, status: 'unverified' }], 'aal1', true))).toMatchObject({
      setUpNeeded: true,
    });
  });

  it('and nothing more is asked once the phone and its code are in', async () => {
    expect(await readLogin(client([phone], 'aal2', true))).toMatchObject({
      codeNeeded: false,
      setUpNeeded: false,
    });
  });

  it('stops, rather than letting someone in, when the database can’t say whether it is required', async () => {
    await expect(readLogin(client(undefined, 'aal1', null))).rejects.toThrow(/two-step/);
  });

  it('is null when nobody is signed in', async () => {
    const nobody = { auth: { getUser: async () => ({ data: { user: null }, error: {} }) } } as never;
    expect(await readLogin(nobody)).toBeNull();
  });
});

describe('the code page’s address', () => {
  it('keeps where the person was going, and that they are staff', () => {
    expect(codePathFor('/sign-in')).toBe('/sign-in/code');
    expect(codePathFor('/sign-in?next=/accept-invites')).toBe('/sign-in/code?next=%2Faccept-invites');
    expect(codePathFor('/admin/sign-in')).toBe('/sign-in/code?area=admin');
  });
});

describe('where someone goes for the step they still owe', () => {
  const login = { user: { id: 'u1', email: '' }, twoStepOn: false, factorId: null, unfinished: [] };
  it('the code page, the set-up page, or nowhere', () => {
    expect(owedPath({ ...login, codeNeeded: true, setUpNeeded: false }, '/sign-in')).toBe('/sign-in/code');
    expect(owedPath({ ...login, codeNeeded: false, setUpNeeded: true }, '/sign-in')).toBe('/two-step');
    expect(owedPath({ ...login, codeNeeded: false, setUpNeeded: false }, '/sign-in')).toBeNull();
    expect(owedPath(null, '/sign-in')).toBeNull();
  });
  it('the set-up page remembers where they were going', () => {
    expect(setUpPathFor('/sign-in?next=/accept-invites')).toBe('/two-step?next=%2Faccept-invites');
    expect(setUpPathFor('/admin/sign-in')).toBe('/two-step?next=%2Fadmin');
    expect(setUpPathFor('/sign-in?next=/two-step')).toBe('/two-step');
  });
});

describe('typed codes', () => {
  it('takes six digits, with or without a space', () => {
    expect(cleanCode('123456')).toBe('123456');
    expect(cleanCode(' 123 456 ')).toBe('123456');
  });
  it('refuses anything else', () => {
    for (const bad of ['', '12345', '1234567', 'abcdef', '12345a', null]) expect(cleanCode(bad)).toBeNull();
  });
  it('shows the set-up key in groups of four', () => {
    expect(groupSecret('ABCDEFGHIJ')).toBe('ABCD EFGH IJ');
  });
});
