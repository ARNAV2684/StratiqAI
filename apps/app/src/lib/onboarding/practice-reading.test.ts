import { describe, expect, it } from 'vitest';
import { minutesToFirstNumbers, practiceReading, PRACTICE_READ_SECONDS } from './practice-reading';

const target = {
  invoices_read: 1200,
  customers_found: 80,
  accounts_mapped: 40,
  ledger_lines: 9000,
  months_loaded: 24,
  checks_passed: 12,
};
const start = new Date('2026-11-24T10:00:00Z');
const after = (seconds: number) => new Date(start.getTime() + seconds * 1000);

describe('the practice first load (S4.2.6)', () => {
  it('starts at zero with every line waiting or loading', () => {
    const state = practiceReading(target, start, start, { stripe: true });
    expect(state.done).toBe(false);
    expect(Object.values(state.reading).every((n) => n === 0)).toBe(true);
    expect(state.quickbooks[0]?.state).toBe('loading');
    expect(state.stripe?.every((l) => l.state === 'waiting')).toBe(true);
  });

  it('counts up as time passes, QuickBooks first, then Stripe', () => {
    const state = practiceReading(target, start, after(PRACTICE_READ_SECONDS / 2), { stripe: true });
    expect(state.done).toBe(false);
    expect(state.reading.ledger_lines).toBe(4500);
    expect(state.quickbooks.every((l) => l.state === 'done')).toBe(false);
    const later = practiceReading(target, start, after(PRACTICE_READ_SECONDS * 0.7), { stripe: true });
    expect(later.quickbooks.every((l) => l.state === 'done')).toBe(true);
    expect(later.stripe?.[0]?.state).toBe('loading');
  });

  it('ends exactly at the practice counts, and never past them', () => {
    const state = practiceReading(target, start, after(PRACTICE_READ_SECONDS * 3), { stripe: true });
    expect(state.done).toBe(true);
    expect(state.reading).toEqual(target);
  });

  it('with Stripe skipped: no Stripe lines, no invoices or customers', () => {
    const state = practiceReading(target, start, after(PRACTICE_READ_SECONDS), { stripe: false });
    expect(state.stripe).toBeNull();
    expect(state.reading.invoices_read).toBe(0);
    expect(state.reading.customers_found).toBe(0);
    expect(state.reading.months_loaded).toBe(24);
  });

  it('measures minutes from the invite to the first numbers (S4.6.3)', () => {
    expect(minutesToFirstNumbers('2026-11-24T10:00:00Z', '2026-11-24T10:14:20Z')).toBe(14);
    expect(minutesToFirstNumbers('2026-11-24T10:00:00Z', null)).toBeNull();
  });
});
