/**
 * Security sprint SEC3.A · Two-step sign-in against a real Supabase Auth: the unit tests assume how it behaves,
 * and this proves it. It creates a login, so it runs ONLY in CI, on its throwaway local stack: skipped unless
 * STRATIQ_AUTH_DB=1, and it refuses any address that isn't this machine's.
 */
import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import type { Db } from '@stratiq/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sessionEnded } from './session-limits';
import { readLogin } from './two-step';

function localStack() {
  if (process.env.STRATIQ_AUTH_DB !== '1') return null;
  const file = fileURLToPath(new URL('../../../../../.env.local', import.meta.url));
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const read = (name: string) =>
    process.env[name] ??
    lines
      .find((l) => l.startsWith(`${name}=`))
      ?.slice(name.length + 1)
      .replace(/^["']|["']$/g, '');
  const url = read('NEXT_PUBLIC_SUPABASE_URL');
  const publishable = read('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  const secret = read('SUPABASE_SECRET_KEY');
  if (!url || !publishable || !secret)
    throw new Error('STRATIQ_AUTH_DB=1 needs the local stack in .env.local');
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname))
    throw new Error('Refusing to run: these tests run only on CI’s local stack.');
  return { url, publishable, secret };
}

/** What an authenticator app does: the code for a key, `ahead` 30-second steps from now (RFC 6238). */
function phoneCode(secret: string, ahead = 0): string {
  const bits = [...secret]
    .map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + ahead));
  const hash = createHmac('sha1', key).update(step).digest();
  const at = (hash[19] ?? 0) & 15;
  return String((hash.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

const stack = localStack();

describe.skipIf(!stack)('two-step sign-in on a real Supabase Auth', () => {
  const { url, publishable, secret } = stack ?? { url: 'http://127.0.0.1', publishable: 'x', secret: 'x' };
  const browser = () => createClient(url, publishable, { auth: { persistSession: false } }) as unknown as Db;
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const email = `two-step-${randomUUID()}@example.test`;
  const password = `pw-${randomUUID()}`;
  /** Their own profile, asked of the database directly: 1 when it lets them in, 0 when it doesn't (SEC3.B). */
  const ownRows = async (me: Db) => (await me.from('profiles').select('id').eq('id', userId)).data?.length;
  let userId = '';
  let key = '';
  let factorId = '';

  beforeAll(async () => {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    userId = data.user.id;
  });
  afterAll(async () => {
    if (userId) await admin.auth.admin.deleteUser(userId);
  });

  it('the password alone is enough until a phone is set up, even half way through', async () => {
    const me = browser();
    await me.auth.signInWithPassword({ email, password });
    expect(await readLogin(me)).toMatchObject({ codeNeeded: false, twoStepOn: false, unfinished: [] });
    expect(await ownRows(me)).toBe(1);

    const { data, error } = await me.auth.mfa.enroll({ factorType: 'totp', issuer: 'StratiqAI' });
    expect(error).toBeNull();
    key = data?.totp.secret ?? '';
    factorId = data?.id ?? '';
    expect(data?.totp.qr_code).toMatch(/^data:image\/svg\+xml;utf-8,/);
    expect(await readLogin(me)).toMatchObject({
      codeNeeded: false,
      twoStepOn: false,
      unfinished: [factorId],
    });

    const { error: wrong } = await me.auth.mfa.challengeAndVerify({ factorId, code: '000000' });
    expect(wrong?.code).toBe('mfa_verification_failed');
    const right = await me.auth.mfa.challengeAndVerify({ factorId, code: phoneCode(key) });
    expect(right.error).toBeNull();
    expect(await readLogin(me)).toMatchObject({ codeNeeded: false, twoStepOn: true, factorId });
  });

  it('the token says when the sign-in began, and a refresh keeps that time (SEC3.D)', async () => {
    const me = browser();
    await me.auth.signInWithPassword({ email, password });
    const began = async () => (await me.auth.getClaims()).data?.claims.amr;
    const first = await began();
    expect(first).toEqual([{ method: 'password', timestamp: expect.any(Number) }]);
    expect(sessionEnded({ amr: first }, undefined, Date.now())).toBe(false);
    await new Promise((done) => setTimeout(done, 1500));
    expect((await me.auth.refreshSession()).error).toBeNull();
    expect(await began()).toEqual(first);
  });

  it('after that, the password alone leaves the code owed, and can change nothing', async () => {
    const thief = browser();
    await thief.auth.signInWithPassword({ email, password });
    expect(await readLogin(thief)).toMatchObject({ codeNeeded: true, twoStepOn: true, factorId });
    expect(await ownRows(thief)).toBe(0);

    expect((await thief.auth.updateUser({ password: `new-${randomUUID()}` })).error?.code).toBe(
      'insufficient_aal',
    );
    expect((await thief.auth.mfa.unenroll({ factorId })).error).not.toBeNull();
    expect(
      (await thief.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Theirs' })).error,
    ).not.toBeNull();
  });

  it('the code from the phone finishes the sign-in, and can turn it off', async () => {
    const me = browser();
    await me.auth.signInWithPassword({ email, password });
    // The next step's code: the current one may already have been used by the set-up above.
    const { error } = await me.auth.mfa.challengeAndVerify({ factorId, code: phoneCode(key, 1) });
    expect(error).toBeNull();
    expect(await readLogin(me)).toMatchObject({ codeNeeded: false, twoStepOn: true });
    expect(await ownRows(me)).toBe(1);
    expect((await me.auth.mfa.unenroll({ factorId })).error).toBeNull();
    expect(await readLogin(me)).toMatchObject({ codeNeeded: false, twoStepOn: false });
  });

  it('a lost phone: the reset signs the person out, and the password opens the set-up again (SEC3.C)', async () => {
    const me = browser();
    await me.auth.signInWithPassword({ email, password });
    const { data } = await me.auth.mfa.enroll({ factorType: 'totp', issuer: 'StratiqAI' });
    const id = data?.id ?? '';
    const code = phoneCode(data?.totp.secret ?? '');
    expect((await me.auth.mfa.challengeAndVerify({ factorId: id, code })).error).toBeNull();

    const phones = await admin.auth.admin.mfa.listFactors({ userId });
    expect(phones.data?.factors).toMatchObject([{ id, status: 'verified' }]);
    // Taking the phone off does not end a sign-in by itself, whatever Supabase's docs say: `end_sign_ins` does.
    expect((await admin.rpc('end_sign_ins', { p_user_id: userId })).error).toBeNull();
    expect((await admin.auth.admin.mfa.deleteFactor({ id, userId })).error).toBeNull();

    // The app asks Supabase who is signed in on every page, so an old browser is out at its next click.
    expect(await readLogin(me)).toBeNull();
    expect((await me.auth.refreshSession()).error).not.toBeNull();
    const again = browser();
    await again.auth.signInWithPassword({ email, password });
    expect(await readLogin(again)).toMatchObject({ codeNeeded: false, twoStepOn: false });
  });
});
