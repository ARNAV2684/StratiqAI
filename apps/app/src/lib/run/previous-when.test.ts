// S9.2.1 (S9 piece G) · "Since yesterday" names the earlier update's day against today in the company's own
// time zone (review fix: not against the newest run, and not in UTC). Expected words written by hand.
import { describe, expect, it, vi } from 'vitest';
import { previousWhen } from './real-facts';

vi.mock('server-only', () => ({}));

describe('previousWhen', () => {
  it('yesterday in the company’s time zone', () => {
    // 1 Dec 21:00 in Los Angeles is 2 Dec 05:00 UTC; now is 2 Dec 18:00 in Los Angeles.
    expect(previousWhen('2026-12-02T05:00:00Z', '2026-12-03T02:00:00Z', 'America/Los_Angeles')).toBe(
      'yesterday',
    );
  });
  it('earlier today', () => {
    expect(previousWhen('2026-12-02T01:00:00Z', '2026-12-02T09:00:00Z', 'Asia/Kolkata')).toBe(
      'earlier today',
    );
  });
  it('longer ago: the day itself, even if the newest update is old too', () => {
    expect(previousWhen('2026-11-26T02:05:00Z', '2026-12-02T09:00:00Z', 'UTC')).toBe('Thu, 26 Nov 2026');
  });
});
