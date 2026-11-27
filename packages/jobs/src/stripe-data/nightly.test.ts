import { describe, expect, it } from 'vitest';
import { localHour, NIGHTLY_LOCAL_HOUR } from '../functions/stripe-data';

describe("the nightly run starts at 2 a.m. in each company's timezone (S6.3.4)", () => {
  const at = Date.UTC(2026, 10, 27, 10, 0); // 10:00 UTC

  it('reads the local hour', () => {
    expect(NIGHTLY_LOCAL_HOUR).toBe(2);
    expect(localHour(at, 'America/Los_Angeles')).toBe(2); // PST, UTC−8
    expect(localHour(at, 'Asia/Kolkata')).toBe(15); // UTC+5:30
    expect(localHour(at, 'UTC')).toBe(10);
  });

  it('an unknown timezone counts as UTC', () => {
    expect(localHour(at, 'Not/AZone')).toBe(10);
  });
});
