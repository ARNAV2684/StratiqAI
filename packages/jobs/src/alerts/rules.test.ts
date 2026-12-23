/** Security sprint SEC5.E · When an alert is due, and when it isn't. */
import { describe, expect, it } from 'vitest';
import { dueAlerts, type AlertFacts, type SignInFailure } from './rules';

const NOW = Date.parse('2026-12-23T12:00:00Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
const nothing: AlertFacts = { failures: [], syncs: [], accesses: [], sent: [] };
const due = (facts: Partial<AlertFacts>) => dueAlerts({ ...nothing, ...facts }, NOW);

const tries = (n: number, over: Partial<SignInFailure> = {}, everyMs = MIN, endAgo = MIN): SignInFailure[] =>
  Array.from({ length: n }, (_, i) => ({
    at: NOW - endAgo - i * everyMs,
    kind: 'password' as const,
    login: 'mark-1',
    staffPage: false,
    ...over,
  }));

it('a quiet hour sends nothing', () => {
  expect(due({})).toEqual([]);
});

describe('failed sign-ins', () => {
  it('ten in 15 minutes is one alert, nine is none', () => {
    expect(due({ failures: tries(9) })).toEqual([]);
    expect(due({ failures: tries(10) })).toEqual([
      {
        kind: 'sign-ins',
        key: 'sign-ins',
        count: 10,
        since: NOW - 10 * MIN,
        logins: 1,
        most: { login: 'mark-1', count: 10 },
        staffPage: 0,
      },
    ]);
  });

  it('counts tries across many logins: one password tried on everybody', () => {
    const failures = tries(12).map((f, i) => ({ ...f, login: `mark-${i}`, staffPage: i < 3 }));
    expect(due({ failures })[0]).toMatchObject({ count: 12, logins: 12, staffPage: 3 });
  });

  it('ten spread over a day of ordinary typing mistakes is none', () => {
    expect(due({ failures: tries(10, {}, 10 * MIN) })).toEqual([]);
  });

  it('still finds a burst the job missed while it was down', () => {
    expect(due({ failures: tries(10, {}, 1000, 90 * MIN) })).toHaveLength(1);
  });

  it('an attack that goes on is one email an hour, about the new tries only', () => {
    const failures = tries(120, {}, MIN);
    expect(due({ failures, sent: [{ key: 'sign-ins', at: NOW - 30 * MIN }] })).toEqual([]);
    expect(due({ failures, sent: [{ key: 'sign-ins', at: NOW - HOUR }] })).toHaveLength(1);
    const old = tries(10, {}, 1000, 65 * MIN);
    expect(due({ failures: old, sent: [{ key: 'sign-ins', at: NOW - 61 * MIN }] })).toEqual([]);
  });
});

describe('wrong phone codes', () => {
  it('five for one person is an alert: whoever it is already has the password', () => {
    const codes = (n: number, login: string) => tries(n, { kind: 'code', login });
    expect(due({ failures: codes(4, 'user-1') })).toEqual([]);
    expect(due({ failures: [...codes(3, 'user-1'), ...codes(3, 'user-2')] })).toEqual([]);
    expect(due({ failures: codes(5, 'user-1') })).toEqual([
      { kind: 'codes', key: 'codes:user-1', userId: 'user-1', count: 5, since: NOW - 5 * MIN },
    ]);
  });
});

describe('a sync that failed', () => {
  const run = (
    status: 'failed' | 'succeeded',
    ago: number,
    source: 'quickbooks' | 'stripe' = 'quickbooks',
  ) => ({
    companyId: 'acme',
    source,
    status,
    finishedAt: NOW - ago,
  });
  const failed = { kind: 'sync', key: 'sync:acme:quickbooks', companyId: 'acme', source: 'quickbooks' };

  it('is one alert for each company and source, however many times it failed', () => {
    expect(due({ syncs: [run('failed', MIN), run('failed', HOUR)] })).toEqual([
      { ...failed, failedAt: NOW - MIN },
    ]);
    expect(due({ syncs: [run('failed', MIN), run('failed', MIN, 'stripe')] })).toHaveLength(2);
  });

  it('is none once a later sync worked, and an earlier success hides nothing', () => {
    expect(due({ syncs: [run('failed', HOUR), run('succeeded', MIN)] })).toEqual([]);
    expect(due({ syncs: [run('failed', MIN), run('succeeded', HOUR)] })).toHaveLength(1);
    expect(due({ syncs: [run('failed', HOUR), run('succeeded', MIN, 'stripe')] })).toHaveLength(1);
  });

  it('is said again each night while it stays broken', () => {
    const syncs = [run('failed', MIN)];
    expect(due({ syncs, sent: [{ key: failed.key, at: NOW - 5 * HOUR }] })).toEqual([]);
    expect(due({ syncs, sent: [{ key: failed.key, at: NOW - 23 * HOUR }] })).toHaveLength(1);
  });
});

describe('our team opening a client’s numbers', () => {
  const access = {
    id: 'a1',
    staffUserId: 'sam',
    companyId: 'acme',
    openedAt: NOW - MIN,
    expiresAt: NOW + HOUR,
  };

  it('is one alert each time, and only once', () => {
    expect(due({ accesses: [access, { ...access, id: 'a2' }] })).toEqual([
      { kind: 'break-glass', key: 'break-glass:a1', ...access },
      { kind: 'break-glass', key: 'break-glass:a2', ...access, id: 'a2' },
    ]);
    expect(due({ accesses: [access], sent: [{ key: 'break-glass:a1', at: NOW }] })).toEqual([]);
  });
});
