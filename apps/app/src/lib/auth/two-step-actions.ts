'use server';

import { redirect } from 'next/navigation';
import { logEvent } from '@/lib/audit';
import { text, uuidField, type FormState } from '@/lib/form-state';
import { limiter } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { landing } from './landing';
import { safeNext } from './paths';
import { cleanCode, CODE_PATH, readLogin, TWO_STEP_PATH, twoStepPath, type Login } from './two-step';

const TOO_MANY = 'Too many tries. Wait a few minutes and try again.';
const SIX_DIGITS = 'Type the 6-digit code from your authenticator app.';
const TWO_STEP_SIGN_IN = `/sign-in?next=${encodeURIComponent(TWO_STEP_PATH)}`;

type Client = Awaited<ReturnType<typeof createClient>>;

/** Checks a typed code against the person's phone. Null when it is right, else what to tell them. */
async function wrongCode(
  supabase: Client,
  login: Login,
  factorId: string,
  value: unknown,
): Promise<string | null> {
  const code = cleanCode(value);
  if (!code) return SIX_DIGITS;
  if (!(await limiter('two-step-code').check(login.user.id)).allowed) return TOO_MANY;
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (!error) return null;
  if (error.code === 'mfa_verification_failed' || error.code === 'mfa_verification_rejected') {
    // At sign-in, a right password with a wrong code is worth knowing about (SEC3.E). Typos in set-up are not.
    if (login.codeNeeded) await logEvent('auth.two_step_failed', { actorId: login.user.id });
    return 'That code didn’t match. It changes every 30 seconds, so type the newest one.';
  }
  if (error.code === 'over_request_rate_limit') return TOO_MANY;
  console.error(`auth: two-step code not checked (${error.code ?? error.status ?? 'error'})`);
  return 'That code couldn’t be checked. Try again.';
}

/** The second step at sign-in. The password was already right; this code finishes the sign-in. */
export async function enterCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const login = await readLogin(supabase);
  if (!login) redirect('/sign-in');
  const next = safeNext(text(formData, 'next'));
  const preferAdmin = text(formData, 'area') === 'admin';
  if (login.codeNeeded && login.factorId) {
    const error = await wrongCode(supabase, login, login.factorId, formData.get('code'));
    if (error) return { error };
    await logEvent('auth.signed_in', { actorId: login.user.id, details: { two_step: true } });
  }
  // From a password-reset link: back to choosing the new password.
  if (next === '/reset-password') redirect(next);
  redirect(await landing(next, preferAdmin));
}

/** A person changing their own two-step sign-in: signed in, or stopped at the set-up they still owe. */
async function signedIn(supabase: Client): Promise<Login> {
  const login = await readLogin(supabase);
  if (!login) redirect(TWO_STEP_SIGN_IN);
  if (login.codeNeeded) redirect(CODE_PATH);
  return login;
}

export interface SetUpState {
  error?: string;
  factorId?: string;
  /** The picture to scan. It holds the key, so it is shown once and never logged or stored. */
  qr?: string;
  secret?: string;
}

/** Step 1 of setting up: a new key, as a picture to scan. Nothing is on until a code from it is typed. */
export async function startSetUpAction(): Promise<SetUpState> {
  const supabase = await createClient();
  const login = await signedIn(supabase);
  if (login.twoStepOn) return { error: 'Two-step sign-in is already on.' };
  if (!(await limiter('two-step-code').check(login.user.id)).allowed) return { error: TOO_MANY };
  for (const factorId of login.unfinished) await supabase.auth.mfa.unenroll({ factorId });
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Phone',
    issuer: 'StratiqAI',
  });
  if (error || !data) {
    console.error(`auth: two-step set-up not started (${error?.code ?? 'error'})`);
    return { error: 'Set-up couldn’t start. Try again.' };
  }
  // Base64, because a raw picture can hold characters that end an address early.
  const svg = data.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/, '');
  return {
    factorId: data.id,
    qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
    secret: data.totp.secret,
  };
}

/** Step 2: the first code from the phone proves it works, and turns two-step sign-in on. */
export async function confirmSetUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const login = await signedIn(supabase);
  const factorId = uuidField(formData, 'factorId');
  if (!factorId) return { error: 'This set-up has run out. Reload the page and start again.' };
  const error = await wrongCode(supabase, login, factorId, formData.get('code'));
  if (error) return { error };
  await logEvent('auth.two_step_on', { actorId: login.user.id });
  redirect(twoStepPath(safeNext(text(formData, 'next'))));
}

/** Off again, with a code, so a browser left open can't do it. */
export async function turnOffAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const login = await signedIn(supabase);
  if (!login.factorId) redirect(TWO_STEP_PATH);
  const error = await wrongCode(supabase, login, login.factorId, formData.get('code'));
  if (error) return { error };
  const { error: offError } = await supabase.auth.mfa.unenroll({ factorId: login.factorId });
  if (offError) {
    console.error(`auth: two-step not turned off (${offError.code ?? 'error'})`);
    return { error: 'It couldn’t be turned off. Try again.' };
  }
  await logEvent('auth.two_step_off', { actorId: login.user.id });
  redirect(TWO_STEP_PATH);
}
