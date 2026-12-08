import { describe, expect, it } from 'vitest';
import { growthFromLink, growthLink } from './link';

const read = (link: string) => growthFromLink(new URLSearchParams(link.split('?')[1] ?? ''));

describe('the link that opens the Decision Lab with growth filled in', () => {
  it('carries both percentages there and back, beside the date range', () => {
    expect(growthLink('/lab', 12, 4)).toBe('/lab?in=12&out=4');
    expect(growthLink('/lab?range=3m', 12, 4)).toBe('/lab?range=3m&in=12&out=4');
    expect(read(growthLink('/lab?range=3m', 12, 4))).toEqual({
      revenueGrowthPpm: 120_000,
      costGrowthPpm: 40_000,
    });
    expect(read(growthLink('/lab', 0, 0))).toEqual({ revenueGrowthPpm: 0, costGrowthPpm: 0 });
  });

  it.each([
    '/lab',
    '/lab?in=12',
    '/lab?in=21&out=4',
    '/lab?in=-3&out=4',
    '/lab?in=1.5&out=4',
    '/lab?in=x&out=4',
  ])('ignores %s', (link) => {
    expect(read(link)).toBeNull();
  });
});
