// S11.4.4 (chunk H) · The empty chat's suggested questions follow the latest saved run (Arnav, 2 Dec 2026:
// "What moved, said as a question"): runway always, then the latest moves in MRR and Gross Burn, worded by
// which way the saved change went. The seam he chose: "Suggestions follow the numbers".
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { emptyFacts } from '@/lib/run/company-run';
import { answersOnTheTour } from './testing/tour-answers';
import { FIXED_SUGGESTIONS, suggestedQuestions } from './suggestions';

/** The practice run with one tile's saved change replaced (the change is the engine's, never worked out here). */
function withChange(run: SavedRun, metric: string, change: number | null): SavedRun {
  const tile = run.facts.tiles[metric]!;
  return { ...run, facts: { ...run.facts, tiles: { ...run.facts.tiles, [metric]: { ...tile, change } } } };
}

describe('the empty chat’s suggested questions', () => {
  it('on the practice tour: runway, then what moved, worded by which way it went', () => {
    expect(suggestedQuestions(practiceRun)).toEqual([
      'How long will our money last?',
      'Why did MRR go down this month?',
      'Why did Gross Burn go down in October 2026?',
    ]);
  });

  it('a rise reads "go up"; a month already closed is named', () => {
    const up = withChange(withChange(practiceRun, 'mrr', 120000), 'gross_burn', 50000);
    expect(suggestedQuestions(up)).toEqual([
      'How long will our money last?',
      'Why did MRR go up this month?',
      'Why did Gross Burn go up in October 2026?',
    ]);
    const closed: SavedRun = {
      ...practiceRun,
      company: { ...practiceRun.company, data_as_of: '2026-12-02' },
    };
    expect(suggestedQuestions(closed)[1]).toBe('Why did MRR go down in November 2026?');
  });

  it('no saved change (none yet, or no change at all): the questions Nova answers anyway', () => {
    expect(suggestedQuestions(null)).toEqual([...FIXED_SUGGESTIONS]);
    expect(suggestedQuestions({ ...practiceRun, facts: emptyFacts() })).toEqual([...FIXED_SUGGESTIONS]);
    const flat = withChange(withChange(practiceRun, 'mrr', 0), 'gross_burn', null);
    expect(suggestedQuestions(flat)).toEqual([...FIXED_SUGGESTIONS]);
  });

  it('Nova answers every one of them on the tour (the free stand-in), none with "I don’t have that yet"', async () => {
    const asked = [...new Set([...suggestedQuestions(practiceRun), ...FIXED_SUGGESTIONS])];
    const answers = await answersOnTheTour(asked);
    expect(answers).toHaveLength(asked.length);
    for (const [q, a] of answers) {
      expect(a.kind, q).toBe('answer');
      expect(a.text, q).not.toMatch(/don.t have that yet/i);
      expect(a.tiles.length, q).toBeGreaterThan(0);
    }
  });
});
