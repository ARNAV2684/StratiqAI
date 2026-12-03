import { describe, expect, it } from 'vitest';
import { actionRequiredChecks, ACTION_LIST_CONCURRENCY } from './checks';
import { MORNING_EMAIL_EVENT, morningEmail, morningEmailHourly, morningEventId } from './morning';

type Opts = { triggers: unknown[]; concurrency?: unknown; retries?: number };
const opts = (f: unknown) => (f as { opts: Opts }).opts;

describe('the morning email jobs (S13.3.1)', () => {
  it('looks for due companies every hour', () => {
    expect(morningEmailHourly.id()).toBe('morning-email-hourly');
    expect(opts(morningEmailHourly).triggers).toEqual([{ cron: '0 * * * *' }]);
  });

  it('names each start by company and local day, so a second start of the same email is dropped', () => {
    expect(morningEventId('company-1', '2026-12-04')).toBe('morning-email-company-1-2026-12-04');
    expect(morningEventId('company-1', '2026-12-05')).not.toBe(morningEventId('company-1', '2026-12-04'));
  });

  it('sends one company on its event, sharing the checks job key on the list', () => {
    expect(morningEmail.id()).toBe('morning-email');
    expect(opts(morningEmail).triggers).toEqual([{ event: MORNING_EMAIL_EVENT }]);
    expect(opts(morningEmail).concurrency).toEqual(ACTION_LIST_CONCURRENCY);
    expect(opts(actionRequiredChecks).concurrency).toEqual(ACTION_LIST_CONCURRENCY);
    expect(ACTION_LIST_CONCURRENCY).toEqual({ limit: 1, key: '"action-list"', scope: 'env' });
  });
});
