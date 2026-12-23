/**
 * QB-D · The live round trip's report card: one company's real QuickBooks connection, read from what
 * the app already saved (the connection, its sync runs, the coverage note, the engine runs). It calls
 * no Intuit endpoint and writes nothing: `pnpm qb:live-check "<company>"` runs it on the cloud database.
 * The steps around it: docs/runbooks/quickbooks.md, "The live round trip".
 */

/** Intuit's Builder tier: metered reads ("CorePlus" calls) a month before Intuit blocks the app (ADR-0108). */
export const INTUIT_MONTHLY_CALL_ALLOWANCE = 500_000;
/** Warn when the sign-in approval (Intuit's refresh token) has fewer days than this left. */
export const REFRESH_WARN_DAYS = 14;

export type LiveCheckStatus = 'pass' | 'warn' | 'fail';

export interface LiveCheck {
  name: string;
  status: LiveCheckStatus;
  detail: string;
}

export interface LiveConnection {
  status: string;
  environment: string | null;
  connected_at: string | null;
  last_synced_at: string | null;
  refresh_token_expires_at: string | null;
  external_account_hash: string | null;
}

export interface LiveSyncRun {
  kind: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  counts: unknown;
  error: string | null;
}

export interface LiveCheckInput {
  now: Date;
  connection: LiveConnection | null;
  /** The company's QuickBooks sync runs, any order. */
  syncRuns: LiveSyncRun[];
  coverage: { covered_from: string | null; data_as_of: string | null } | null;
  /** The newest saved engine run, or null. */
  latestEngineRun: { status: string; created_at: string } | null;
}

const count = (counts: unknown, key: string): number => {
  if (!counts || typeof counts !== 'object') return 0;
  const value = (counts as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : 0;
};

const day = (iso: string) => iso.slice(0, 10);

export function assessQuickBooksLive(input: LiveCheckInput): LiveCheck[] {
  const { now, connection } = input;
  const checks: LiveCheck[] = [];
  const add = (name: string, status: LiveCheckStatus, detail: string) =>
    checks.push({ name, status, detail });

  if (!connection) {
    add(
      'Connected',
      'fail',
      'No QuickBooks connection: press "Connect to QuickBooks" on the Connections page.',
    );
    return checks;
  }
  add(
    'Connected',
    connection.status === 'connected' ? 'pass' : 'fail',
    connection.status === 'connected'
      ? `since ${connection.connected_at ? day(connection.connected_at) : 'an unknown date'}`
      : `the connection is "${connection.status}": reconnect on the Connections page`,
  );
  add(
    'A real company',
    connection.environment === 'production' ? 'pass' : 'fail',
    connection.environment === 'production'
      ? 'connected with the production keys'
      : `connected with the ${connection.environment ?? 'unknown'} keys: this is a practice company, not a real one`,
  );

  const runs = [...input.syncRuns].sort((a, b) => b.started_at.localeCompare(a.started_at));
  const firstLoad = runs.find((r) => r.kind === 'first_load' && r.status === 'succeeded');
  const finished = runs.filter((r) => r.status !== 'running');
  const latest = finished[0];
  add(
    'First load',
    firstLoad ? 'pass' : runs.some((r) => r.status === 'running') ? 'warn' : 'fail',
    firstLoad
      ? `finished ${day(firstLoad.finished_at ?? firstLoad.started_at)}, ${count(firstLoad.counts, 'months_written')} months written`
      : runs.some((r) => r.status === 'running')
        ? 'still running: check again in a few minutes'
        : 'no first load has finished: press "Refresh now", then check again',
  );

  if (latest) {
    add(
      'Latest sync',
      latest.status === 'succeeded' ? 'pass' : 'fail',
      latest.status === 'succeeded'
        ? `${latest.kind}, ${day(latest.started_at)}`
        : `${latest.kind} failed on ${day(latest.started_at)}: ${latest.error ?? 'no message'}`,
    );
    const gaps = count(latest.counts, 'tie_out_gaps');
    const tieChecks = count(latest.counts, 'tie_out_checks');
    add(
      'Matches QuickBooks',
      latest.status !== 'succeeded'
        ? 'fail'
        : gaps === 0 && tieChecks > 0
          ? 'pass'
          : gaps === 0
            ? 'warn'
            : 'fail',
      gaps > 0
        ? `${gaps} of ${tieChecks} checks differ from QuickBooks' own reports (the sync run's counts name the months)`
        : tieChecks > 0
          ? `all ${tieChecks} checks against QuickBooks' own reports agree`
          : 'the latest sync compared nothing: a change-feed sync with no new months',
    );
    const problems = count(latest.counts, 'cleaning_problems');
    add(
      'Every record read',
      problems === 0 ? 'pass' : 'fail',
      problems === 0 ? 'no record was left uncleaned' : `${problems} records could not be cleaned`,
    );
    if (count(latest.counts, 'realm_switched') > 0)
      add(
        'Company switch',
        'warn',
        `this sync found another QuickBooks company than before and retired ${count(latest.counts, 'raw_copies_retired')} old copies`,
      );
  } else {
    add('Latest sync', 'fail', 'no sync has finished yet');
  }

  add(
    'Coverage note',
    input.coverage?.data_as_of ? 'pass' : 'fail',
    input.coverage?.data_as_of
      ? `data from ${input.coverage.covered_from ?? '?'} to ${input.coverage.data_as_of}`
      : 'no coverage note yet: it is written after a sync',
  );

  const engine = input.latestEngineRun;
  const afterSync = engine && latest?.finished_at ? engine.created_at >= latest.finished_at : false;
  add(
    'Numbers recalculated',
    engine?.status === 'succeeded' && afterSync ? 'pass' : engine?.status === 'succeeded' ? 'warn' : 'fail',
    !engine
      ? 'no engine run saved: the dashboard has no numbers yet'
      : engine.status !== 'succeeded'
        ? `the newest engine run ${engine.status} (${day(engine.created_at)})`
        : afterSync
          ? `engine run saved ${day(engine.created_at)}, after the latest sync`
          : `the newest engine run (${day(engine.created_at)}) is older than the latest sync`,
  );

  if (connection.refresh_token_expires_at) {
    const daysLeft = Math.floor(
      (Date.parse(connection.refresh_token_expires_at) - now.getTime()) / 86_400_000,
    );
    add(
      'Sign-in approval',
      daysLeft < 0 ? 'fail' : daysLeft < REFRESH_WARN_DAYS ? 'warn' : 'pass',
      daysLeft < 0 ? 'expired: the founder must reconnect' : `${daysLeft} days left (each sync renews it)`,
    );
  }

  const month = now.toISOString().slice(0, 7);
  const calls = runs
    .filter((r) => r.started_at.startsWith(month))
    .reduce((n, r) => n + count(r.counts, 'intuit_calls'), 0);
  const share = calls / INTUIT_MONTHLY_CALL_ALLOWANCE;
  add(
    'Intuit calls this month',
    share >= 0.8 ? 'warn' : 'pass',
    `${calls.toLocaleString('en-US')} for this company, of ${INTUIT_MONTHLY_CALL_ALLOWANCE.toLocaleString('en-US')} for the whole app`,
  );
  return checks;
}

/** The checks as lines to print, and PASS / FAIL at the end. */
export function liveCheckText(company: string, checks: LiveCheck[]): string {
  const mark = { pass: 'ok  ', warn: 'warn', fail: 'FAIL' } as const;
  const width = Math.max(...checks.map((c) => c.name.length));
  const failed = checks.some((c) => c.status === 'fail');
  return [
    `QuickBooks live check for ${company}`,
    '',
    ...checks.map((c) => `  ${mark[c.status]}  ${c.name.padEnd(width)}  ${c.detail}`),
    '',
    failed ? 'FAIL' : 'PASS',
  ].join('\n');
}
