import { describe, expect, it } from 'vitest';
import { isBreakGlassOpen } from './break-glass';

const now = Date.parse('2026-11-19T12:00:00Z');

describe('isBreakGlassOpen', () => {
  it('is open before its end and not closed', () => {
    expect(isBreakGlassOpen({ closed_at: null, expires_at: '2026-11-19T12:30:00Z' }, now)).toBe(true);
  });
  it('is shut once it has ended', () => {
    expect(isBreakGlassOpen({ closed_at: null, expires_at: '2026-11-19T11:59:59Z' }, now)).toBe(false);
  });
  it('is shut once closed, even before its end', () => {
    expect(
      isBreakGlassOpen({ closed_at: '2026-11-19T11:00:00Z', expires_at: '2026-11-19T12:30:00Z' }, now),
    ).toBe(false);
  });
});
