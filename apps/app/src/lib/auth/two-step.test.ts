import { describe, expect, it } from 'vitest';
import { cleanCode, codePathFor, groupSecret, readLogin } from './two-step';

type Factor = { id: string; factor_type: string; status: string };
const client = (factors: Factor[] | undefined, aal: string | null) =>
  ({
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
