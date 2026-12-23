/**
 * Security sprint SEC5.E · Which alerts are due. No clock, no database: the facts go in, the alerts come out.
 * What each one means and what to do: docs/runbooks/alerts.md.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const BURST_WINDOW_MS = 15 * MINUTE;
/** Wrong passwords in one window, over all logins together. */
export const PASSWORD_BURST = 10;
/** Wrong phone codes in one window for one person. Fewer, because the password was already right. */
export const CODE_BURST = 5;
/** An attack that goes on is told once an hour. */
const BURST_QUIET_MS = HOUR;
/** A connection that stays broken is told once a night. */
const SYNC_QUIET_MS = 20 * HOUR;

/** How far back each kind is read. Longer than the job's five minutes, so an outage of the job loses little. */
export const FAILURES_BACK_MS = 2 * HOUR;
export const EVENTS_BACK_MS = 24 * HOUR;

export type SyncSource = 'quickbooks' | 'stripe';

export interface SignInFailure {
  at: number;
  kind: 'password' | 'code';
  /** For a password, the login's mark (`signInMark`); for a code, the person's id. */
  login: string;
  staffPage: boolean;
}
export interface FinishedSync {
  companyId: string;
  source: SyncSource;
  status: 'failed' | 'succeeded';
  finishedAt: number;
}
export interface StaffAccess {
  id: string;
  staffUserId: string;
  companyId: string;
  openedAt: number;
  expiresAt: number;
}
export interface AlertFacts {
  failures: SignInFailure[];
  syncs: FinishedSync[];
  accesses: StaffAccess[];
  /** Alerts already sent in the last `EVENTS_BACK_MS`. */
  sent: { key: string; at: number }[];
}

export type DueAlert =
  | {
      kind: 'sign-ins';
      key: string;
      count: number;
      since: number;
      /** How many different logins were tried, and the one tried most. */
      logins: number;
      most: { login: string; count: number };
      staffPage: number;
    }
  | { kind: 'codes'; key: string; userId: string; count: number; since: number }
  | { kind: 'sync'; key: string; companyId: string; source: SyncSource; failedAt: number }
  | ({ kind: 'break-glass'; key: string } & StaffAccess);

/** The fullest window of 15 minutes; the latest one when several are as full. */
function busiest(failures: readonly SignInFailure[]): SignInFailure[] {
  const sorted = [...failures].sort((a, b) => a.at - b.at);
  let best: SignInFailure[] = [];
  for (let first = 0, end = 0; first < sorted.length; first += 1) {
    while (end < sorted.length && sorted[end]!.at - sorted[first]!.at <= BURST_WINDOW_MS) end += 1;
    if (end - first >= best.length) best = sorted.slice(first, end);
  }
  return best;
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

export function dueAlerts(facts: AlertFacts, now: number): DueAlert[] {
  const lastSent = (key: string) =>
    Math.max(-Infinity, ...facts.sent.filter((s) => s.key === key).map((s) => s.at));
  const quiet = (key: string, ms: number) => now - lastSent(key) < ms;
  /** The fullest window since this key's last alert, if there are enough in it and the quiet time is over. */
  const burst = (key: string, failures: SignInFailure[], enough: number) => {
    const found = busiest(failures.filter((f) => f.at > lastSent(key)));
    return found.length >= enough && !quiet(key, BURST_QUIET_MS) ? found : null;
  };
  const due: DueAlert[] = [];

  const passwords = burst(
    'sign-ins',
    facts.failures.filter((f) => f.kind === 'password'),
    PASSWORD_BURST,
  );
  if (passwords) {
    const logins = [...groupBy(passwords, (f) => f.login)].sort((a, b) => b[1].length - a[1].length);
    due.push({
      kind: 'sign-ins',
      key: 'sign-ins',
      count: passwords.length,
      since: passwords[0]!.at,
      logins: logins.length,
      most: { login: logins[0]![0], count: logins[0]![1].length },
      staffPage: passwords.filter((f) => f.staffPage).length,
    });
  }

  const codes = facts.failures.filter((f) => f.kind === 'code');
  for (const [userId, theirs] of groupBy(codes, (f) => f.login)) {
    const key = `codes:${userId}`;
    const found = burst(key, theirs, CODE_BURST);
    if (found) due.push({ kind: 'codes', key, userId, count: found.length, since: found[0]!.at });
  }

  for (const [of, runs] of groupBy(facts.syncs, (s) => `${s.companyId}:${s.source}`)) {
    const last = runs.reduce((a, b) => (b.finishedAt > a.finishedAt ? b : a));
    const key = `sync:${of}`;
    if (last.status === 'failed' && !quiet(key, SYNC_QUIET_MS))
      due.push({
        kind: 'sync',
        key,
        companyId: last.companyId,
        source: last.source,
        failedAt: last.finishedAt,
      });
  }

  for (const access of facts.accesses) {
    const key = `break-glass:${access.id}`;
    if (lastSent(key) === -Infinity) due.push({ kind: 'break-glass', key, ...access });
  }
  return due;
}
