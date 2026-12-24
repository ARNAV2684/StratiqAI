import { describe, expect, it } from 'vitest';
import { harness } from '../testing/harness';
import { ask } from './ask';
import { shortMonth } from './visuals';

/**
 * The pictures under Nova's answer (Arnav, 5 Dec 2026: "it should be in columns or in visualizations"). Each
 * figure is a saved fact; the text no longer lists what a picture shows.
 */
const answer = (question: string) => ask({ question }, harness({}));

describe('the answer comes with pictures, not a wall of numbers', () => {
  it('a month-by-month question: a chart, and the text says what it shows and the latest month', async () => {
    const a = await answer('How has our net cash burn changed month by month?');
    const chart = a.visuals?.find((v) => v.kind === 'series');
    expect(chart?.kind === 'series' && chart.points.length).toBeGreaterThan(2);
    expect(a.text).toContain('The chart below shows');
    // One sentence for the series and one for the latest month, not one sentence a month.
    expect(a.text.match(/was \$/g)?.length ?? 0).toBeLessThanOrEqual(1);
  });

  it('"why did it change": bars for what moved it, the top two named in the text', async () => {
    const a = await answer('Why did our gross burn go up?');
    const bars = a.visuals?.find((v) => v.kind === 'bars');
    expect(bars?.kind === 'bars' && bars.rows.length).toBeGreaterThan(1);
    expect(bars?.kind === 'bars' && bars.rows.every((r) => r.direction)).toBe(true);
    expect(a.text).not.toContain('as named in your books:');
  });

  it('the scenarios: a side-by-side table, the growth rates in the table, not the text', async () => {
    const a = await answer('Compare our scenarios side by side');
    const table = a.visuals?.find((v) => v.kind === 'scenarios');
    expect(table?.kind === 'scenarios' && table.rows.map((r) => r.name)).toEqual(['Base', 'Best', 'Worst']);
    expect(table?.kind === 'scenarios' && table.rows[0]!.revenueGrowth).toBeTruthy();
    expect(a.text).not.toMatch(/revenue growing/);
    // Best lasts past the forecast, in the words of the 23 Dec 2026 review.
    expect(table?.kind === 'scenarios' && table.rows[1]).toMatchObject({
      outcome: '24+ months if past growth continues: cash-flow positive by September 2027',
      months: null,
      monthsValue: 24,
    });
  });

  it('the runway: both runways as bars against the 24 months', async () => {
    const a = await answer('How long will our money last?');
    const runways = a.visuals?.find((v) => v.kind === 'compare');
    expect(runways?.kind === 'compare' && runways.rows).toHaveLength(2);
    // Answer key: the practice company's Base runs out in October 2027, 12 months from now.
    expect(runways?.kind === 'compare' && runways.rows[0]).toMatchObject({
      outcome: 'Runs out in October 2027',
      months: '12 months',
      monthsValue: 12,
    });
  });

  it('a picture’s figures count as said, so its facts are among the answer’s sources', async () => {
    const a = await answer('How has our net cash burn changed month by month?');
    const chart = a.visuals?.find((v) => v.kind === 'series');
    expect(a.sources.factIds.length).toBeGreaterThanOrEqual(
      chart?.kind === 'series' ? chart.points.length : 99,
    );
  });

  it('writes months short for chart labels', () => {
    expect(shortMonth('2024-11')).toBe("Nov '24");
    expect(shortMonth('2027-03')).toBe("Mar '27");
  });
});
