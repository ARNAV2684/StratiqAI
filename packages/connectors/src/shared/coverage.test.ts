import { describe, expect, it } from 'vitest';
import { dataCoverage, dayBefore, localDay, type CoverageFacts } from './coverage';

// Sandbox Co as stored in the cloud on 3 Dec 2026 (read-only query, this session): first ledger line
// 2026-06-20, timezone America/Los_Angeles, last good QuickBooks sync started 2026-11-30 16:14 UTC,
// last good Stripe sync 2026-11-29 10:00 UTC.
const sandbox: CoverageFacts = {
  firstBooksDay: '2026-06-20',
  connected: [
    { source: 'quickbooks', lastGoodSyncStartedAt: '2026-11-30T16:14:17.247Z' },
    { source: 'stripe', lastGoodSyncStartedAt: '2026-11-29T10:00:01.767Z' },
  ],
  timezone: 'America/Los_Angeles',
};

describe('the data coverage note (books start, up to date as of)', () => {
  it('books start on the first day with a stored entry, not the start of the window read', () => {
    expect(dataCoverage(sandbox)).toMatchObject({ coveredFrom: '2026-06-20' });
  });

  it('is up to date as of the day before the older sync, in the company timezone', () => {
    // Stripe's sync started 29 Nov 02:00 in Los Angeles, so 28 Nov is the last whole day both read.
    expect(dataCoverage(sandbox)).toEqual({ coveredFrom: '2026-06-20', dataAsOf: '2026-11-28' });
  });

  it('moves on once both sources have synced again', () => {
    const resynced: CoverageFacts = {
      ...sandbox,
      connected: [
        { source: 'quickbooks', lastGoodSyncStartedAt: '2026-12-03T18:00:00Z' },
        { source: 'stripe', lastGoodSyncStartedAt: '2026-12-03T18:05:00Z' },
      ],
    };
    // 3 Dec 10:00 in Los Angeles: 2 Dec is the last whole day, so November is a finished month.
    expect(dataCoverage(resynced)).toEqual({ coveredFrom: '2026-06-20', dataAsOf: '2026-12-02' });
  });

  it('a Stripe sync running behind holds the date back', () => {
    const behind: CoverageFacts = {
      ...sandbox,
      connected: [
        { source: 'quickbooks', lastGoodSyncStartedAt: '2026-12-03T18:00:00Z' },
        { source: 'stripe', lastGoodSyncStartedAt: '2026-11-25T18:00:00Z' },
      ],
    };
    expect(dataCoverage(behind)).toMatchObject({ dataAsOf: '2026-11-24' });
  });

  it('QuickBooks alone is enough when Stripe is not connected', () => {
    const booksOnly: CoverageFacts = { ...sandbox, connected: [sandbox.connected[0]!] };
    expect(dataCoverage(booksOnly)).toEqual({ coveredFrom: '2026-06-20', dataAsOf: '2026-11-29' });
  });

  it('a connected source that has never finished a sync means no note yet', () => {
    const waiting: CoverageFacts = {
      ...sandbox,
      connected: [sandbox.connected[0]!, { source: 'stripe', lastGoodSyncStartedAt: null }],
    };
    expect(dataCoverage(waiting)).toBe('a connected source has not finished a sync yet');
  });

  it('no stored books means no note', () => {
    expect(dataCoverage({ ...sandbox, firstBooksDay: null })).toBe('no books stored yet');
  });

  it('no note without a QuickBooks connection, even when Stripe syncs', () => {
    expect(dataCoverage({ ...sandbox, connected: [sandbox.connected[1]!] })).toBe(
      'QuickBooks is not connected',
    );
  });

  it('no note while not one whole day of the books has been read', () => {
    const brandNew: CoverageFacts = {
      firstBooksDay: '2026-12-03',
      connected: [{ source: 'quickbooks', lastGoodSyncStartedAt: '2026-12-03T20:00:00Z' }],
      timezone: 'America/Los_Angeles',
    };
    expect(dataCoverage(brandNew)).toBe('no whole day is covered yet');
  });

  it('the first day itself counts once the next day has started', () => {
    const oneDay: CoverageFacts = {
      firstBooksDay: '2026-12-02',
      connected: [{ source: 'quickbooks', lastGoodSyncStartedAt: '2026-12-03T20:00:00Z' }],
      timezone: 'America/Los_Angeles',
    };
    expect(dataCoverage(oneDay)).toEqual({ coveredFrom: '2026-12-02', dataAsOf: '2026-12-02' });
  });
});

describe('days in the company timezone', () => {
  it('the same moment is a different day on each side of midnight', () => {
    // 1 Dec 05:30 UTC is still 30 Nov in Los Angeles and already 1 Dec in Kolkata.
    expect(localDay('2026-12-01T05:30:00Z', 'America/Los_Angeles')).toBe('2026-11-30');
    expect(localDay('2026-12-01T05:30:00Z', 'Asia/Kolkata')).toBe('2026-12-01');
  });

  it('an unknown timezone counts as UTC', () => {
    expect(localDay('2026-12-01T05:30:00Z', 'Not/AZone')).toBe('2026-12-01');
  });

  it('a time that is not a time is refused', () => {
    expect(() => localDay('yesterday', 'UTC')).toThrow(/not a time/);
  });

  it('the day before crosses months and years', () => {
    expect(dayBefore('2026-03-01')).toBe('2026-02-28');
    expect(dayBefore('2028-03-01')).toBe('2028-02-29');
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  });
});
