/**
 * How long a sign-in lasts (security sprint SEC3.D, ADR-0110): one hour without activity, 12 hours at most.
 * Pure rules, shared by the proxy, the server and the open page. Supabase's own limits need a paid plan, so
 * the app keeps these everywhere; production turns Supabase's on as well (docs/runbooks/production.md).
 */
const MINUTE = 60_000;
export const IDLE_MS = 60 * MINUTE;
export const MAX_MS = 12 * 60 * MINUTE;
/** An open page tells the server about activity at most this often. */
export const MARK_EVERY_MS = MINUTE;

/** When the person was last active on this browser, as the server saw it. */
export const ACTIVE_COOKIE = 'sq_active';
/** Says on the sign-in page why they are there. */
export const ENDED_PARAM = 'ended';

/** When each step of the sign-in was done, from the signed token: a browser can't change these. */
function stepTimes(amr: unknown): number[] {
  if (!Array.isArray(amr)) return [];
  return amr
    .map((step: unknown) => (step as { timestamp?: unknown } | null)?.timestamp)
    .filter((t): t is number => typeof t === 'number' && Number.isFinite(t))
    .map((seconds) => seconds * 1000);
}

/**
 * Is this sign-in over? `seen` is the activity cookie. It can only be believed when it lies in the past, and an
 * old one never ends a newer sign-in. A token that doesn't say when it began is over.
 */
export function sessionEnded(
  claims: { amr?: unknown } | null | undefined,
  seen: string | undefined,
  now: number,
): boolean {
  const steps = stepTimes(claims?.amr);
  if (steps.length === 0) return true;
  if (now - Math.min(...steps) > MAX_MS) return true;
  const mark = /^\d{1,15}$/.test(seen ?? '') ? Number(seen) : 0;
  const last = Math.max(...steps, mark <= now ? mark : 0);
  // One mark's grace: the newest activity may not have been told yet.
  return now - last > IDLE_MS + MARK_EVERY_MS;
}

export function activeCookie(now: number, secure: boolean) {
  return {
    name: ACTIVE_COOKIE,
    value: String(now),
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: MAX_MS / 1000,
  };
}

/**
 * The open page's side: it leaves after an hour without activity in any tab, so numbers don't stay on an
 * unattended screen. `store` is shared by the browser's tabs.
 */
export function activityWatch({
  store,
  mark,
  leave,
}: {
  store: { read: () => number | null; write: (at: number) => void };
  mark: () => void;
  leave: () => void;
}) {
  let own: number | null = null;
  let marked = -Infinity;
  let left = false;

  const note = (now: number) => {
    own = now;
    store.write(now);
    if (now - marked < MARK_EVERY_MS) return;
    marked = now;
    mark();
  };
  const check = (now: number) => {
    if (left || own === null) return;
    if (now - Math.max(own, store.read() ?? 0) < IDLE_MS) return;
    left = true;
    leave();
  };
  return {
    /** The server has just let this page open. */
    opened: note,
    check,
    active(now: number) {
      // Checked first: a mouse moved after a night away must not start another hour.
      check(now);
      if (!left) note(now);
    },
  };
}
