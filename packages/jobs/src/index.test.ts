import { describe, it, expect } from 'vitest';
import { JOBS_PACKAGE, functions, helloMessage } from './index';

describe('@stratiq/jobs', () => {
  it('exports its name', () => {
    expect(JOBS_PACKAGE).toBe('@stratiq/jobs');
  });

  it('registers the hello job, the Stripe data jobs (S6), the QuickBooks jobs (S7) and the engine run (S8)', () => {
    expect(functions.map((f) => f.id())).toEqual([
      'system-hello',
      'stripe-data-sync',
      'stripe-data-changed',
      'stripe-data-nightly',
      'quickbooks-sync',
      'quickbooks-changed',
      'quickbooks-nightly',
      'engine-run',
      'action-required-checks',
      'morning-email-hourly',
      'morning-email',
      'books-ready-email',
      'memory-capture',
      'security-alerts',
    ]);
  });

  it('hello says when it ran', () => {
    expect(helloMessage(new Date('2026-11-19T00:00:00Z'))).toEqual({
      message: 'hello from the StratiqAI job runner',
      at: '2026-11-19T00:00:00.000Z',
    });
  });
});

describe('the QuickBooks sync record (S7.6.1)', () => {
  it('counts the totals that differ from QuickBooks, per month, so the page can name the month', async () => {
    const { gapsByMonth } = await import('./functions/quickbooks');
    expect(gapsByMonth([{ month: '2025-09' }, { month: '2025-09' }, { month: '2026-01' }])).toEqual({
      'tie_out_gaps:2025-09': 2,
      'tie_out_gaps:2026-01': 1,
    });
    expect(gapsByMonth([])).toEqual({});
  });
});
