import { describe, it, expect } from 'vitest';
import { parseAnswerKey, render } from './build-practice-run.mjs';

const CSV =
  'metric,period,scenario,value,unit\r\nmrr,2026-10,,2080000,cents\r\nprojected_runway_month,as-of,best,,unavailable\r\n';

describe('build-practice-run', () => {
  it('reads the answer key into tuples, with null for unavailable', () => {
    expect(parseAnswerKey(CSV)).toEqual([
      ['mrr', '2026-10', '', 2080000, 'cents'],
      ['projected_runway_month', 'as-of', 'best', null, 'unavailable'],
    ]);
  });

  it('refuses a changed header or a non-integer value', () => {
    expect(() => parseAnswerKey('a,b\n')).toThrow(/header/);
    expect(() => parseAnswerKey('metric,period,scenario,value,unit\nmrr,2026-10,,1.5,cents\n')).toThrow(
      /integer/,
    );
  });

  it('renders a generated module with the hash and every row', () => {
    const out = render(CSV);
    expect(out).toContain('Do not edit');
    expect(out).toMatch(/ANSWER_FILE_DIGEST = '[0-9a-f]{64}'/);
    expect(out).toContain('["projected_runway_month","as-of","best",null,"unavailable"]');
  });
});
