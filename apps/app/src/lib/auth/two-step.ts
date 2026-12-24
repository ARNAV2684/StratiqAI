import type { Db } from '@stratiq/db';

/**
 * Two-step sign-in (security sprint SEC3.A): a password, then a 6-digit code from the person's phone.
 * Supabase Auth holds the phone's key and checks the codes; nothing about them is stored here.
 */

/** Where a person types the code, after their password. */
export const CODE_PATH = '/sign-in/code';
/** Where a signed-in person sets up their phone, or moves to a new one. */
export const TWO_STEP_PATH = '/two-step';

export interface Login {
  user: { id: string; email: string };
  /** The password was right, but this person has a phone set up and hasn't typed its code yet. */
  codeNeeded: boolean;
  /** They belong to a company, in any role, or to our staff, and have no phone set up: that comes first (ADR-0115). */
  setUpNeeded: boolean;
  twoStepOn: boolean;
  /** The phone that is set up, if there is one. */
  factorId: string | null;
  /** Set-ups that were started and never finished. */
  unfinished: string[];
}

/**
 * Must this person have two-step sign-in? The database decides: everyone in a company, whatever their role, and
 * our staff (ADR-0115), once the switch in `private.security_settings` is on. So the app and the database rules can't disagree. No answer stops here.
 */
export async function twoStepRequired(supabase: Db): Promise<boolean> {
  const { data, error } = await supabase.rpc('two_step_required');
  if (error) throw new Error(`auth: two-step requirement not read (${error.code ?? 'error'})`);
  return data;
}

/**
 * Who has given a password on this browser, and whether they still owe a code. Checked with Supabase Auth,
 * never read from a cookie alone. When it can't tell whether a code was given, it asks for one.
 */
export async function readLogin(supabase: Db): Promise<Login | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const phones = (data.user.factors ?? []).filter((f) => f.factor_type === 'totp');
  const on = phones.find((f) => f.status === 'verified');
  let codeNeeded = false;
  if (on) {
    // `aal2` in the signed token means a code was accepted in this sign-in.
    const { data: token } = await supabase.auth.getClaims();
    codeNeeded = token?.claims.aal !== 'aal2';
  }
  return {
    user: { id: data.user.id, email: data.user.email ?? '' },
    codeNeeded,
    setUpNeeded: !on && (await twoStepRequired(supabase)),
    twoStepOn: Boolean(on),
    factorId: on?.id ?? null,
    unfinished: phones.filter((f) => f.status !== 'verified').map((f) => f.id),
  };
}

/** Where a person goes for the step their sign-in still owes, or null when nothing is owed. */
export function owedPath(login: Login | null, signInPath: string): string | null {
  if (login?.codeNeeded) return codePathFor(signInPath);
  if (login?.setUpNeeded) return setUpPathFor(signInPath);
  return null;
}

/** The set-up page that goes with a sign-in page, keeping where the person was going. */
export function setUpPathFor(signInPath: string): string {
  const [path = '', query] = signInPath.split('?');
  const next = new URLSearchParams(query).get('next') ?? (path.startsWith('/admin') ? '/admin' : null);
  return twoStepPath(next);
}

/** The set-up page, remembering where to go afterwards. */
export const twoStepPath = (next: string | null): string =>
  next && next !== TWO_STEP_PATH ? `${TWO_STEP_PATH}?next=${encodeURIComponent(next)}` : TWO_STEP_PATH;

/** The code page that goes with a sign-in page, keeping "next" and that the person is staff. */
export function codePathFor(signInPath: string): string {
  const [path = '', query] = signInPath.split('?');
  const params = new URLSearchParams(query);
  if (path.startsWith('/admin')) params.set('area', 'admin');
  return params.size ? `${CODE_PATH}?${params}` : CODE_PATH;
}

/** Six digits, however they were spaced, or null. */
export function cleanCode(value: unknown): string | null {
  const code = typeof value === 'string' ? value.replace(/\s/g, '') : '';
  return /^\d{6}$/.test(code) ? code : null;
}

/** The set-up key in groups of four, so it can be typed from the screen. */
export const groupSecret = (secret: string): string => secret.match(/.{1,4}/g)?.join(' ') ?? '';
