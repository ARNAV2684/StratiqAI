import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { buildFacts, render } from './build-practice-facts.mjs';
import { parseAnswerKey } from './build-practice-run.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rows = parseAnswerKey(readFileSync(join(repo, 'docs', 'data', 'answer-key.csv'), 'utf8'));

describe('build-practice-facts', () => {
  it('the generated facts are up to date (re-run `pnpm mock-run:build` if this fails)', () => {
    const file = readFileSync(
      join(repo, 'packages', 'mock-run', 'src', 'practice-facts.generated.ts'),
      'utf8',
    );
    expect(file.replace(/\r\n/g, '\n')).toBe(render(rows));
  });

  it('works a tile change and its share from the two periods', () => {
    const t = buildFacts(rows).tiles.mrr;
    expect([t.value, t.previous_value, t.change, t.change_bp]).toEqual([1720000, 2080000, -360000, -1731]);
  });

  it('adds hires as a fixed monthly amount from the start month (L19)', () => {
    const w = buildFacts(rows).what_ifs.find(
      (x) => x.people === 2 && x.cost_each === 1500000 && x.start_month === '2027-03',
    );
    expect(w.runway_month).toBe('2027-09'); // rules 2026.12.05-1 (ADR-0101): Base grows on the full history
  });
});
