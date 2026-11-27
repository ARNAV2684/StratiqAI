import { describe, it, expect } from 'vitest';
import { JOBS_PACKAGE, functions, helloMessage } from './index';

describe('@stratiq/jobs', () => {
  it('exports its name', () => {
    expect(JOBS_PACKAGE).toBe('@stratiq/jobs');
  });

  it('registers the hello job, the Stripe data jobs (S6) and the QuickBooks jobs (S7)', () => {
    expect(functions.map((f) => f.id())).toEqual([
      'system-hello',
      'stripe-data-sync',
      'stripe-data-changed',
      'stripe-data-nightly',
      'quickbooks-sync',
      'quickbooks-changed',
      'quickbooks-nightly',
    ]);
  });

  it('hello says when it ran', () => {
    expect(helloMessage(new Date('2026-11-19T00:00:00Z'))).toEqual({
      message: 'hello from the StratiqAI job runner',
      at: '2026-11-19T00:00:00.000Z',
    });
  });
});
