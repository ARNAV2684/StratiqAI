// S12.3.2 · The fingerprint interface's stand-in: the shape the database takes (384 unit-length numbers),
// the same words always give the same fingerprint, and shared words rank first. (Recall quality on meaning is
// measured by the notebook test in ADR-0025, not here.)
import { describe, expect, it } from 'vitest';
import { FINGERPRINT_DIMS, normalise, similarity, standInFingerprinter, standInWords } from './index';

describe('the stand-in fingerprinter', () => {
  const fp = standInFingerprinter();

  it('gives 384 finite numbers of unit length, like gte-small (ADR-0025)', async () => {
    expect(FINGERPRINT_DIMS).toBe(384);
    expect(fp.dims).toBe(384);
    const [v] = await fp.fingerprint(['Hire two engineers in Q1']);
    expect(v).toHaveLength(384);
    expect(v!.every((x) => Number.isFinite(x))).toBe(true);
    expect(similarity(v!, v!)).toBeCloseTo(1, 10);
  });

  it('gives the same fingerprint for the same words, every time', async () => {
    const [a] = await fp.fingerprint(['Raise a seed round in March']);
    const [b] = await fp.fingerprint(['Raise a seed round in March']);
    expect(a).toEqual(b);
  });

  it("ranks the memory sharing the question's words first", async () => {
    const memories = [
      'Hire two engineers in Q1',
      'Raise a seed round in March',
      'We sell annual plans to universities',
    ];
    const [q, ...ms] = await fp.fingerprint(['When do we raise the seed round?', ...memories]);
    const ranked = ms.map((m, i) => [similarity(q!, m), memories[i]] as const).sort((a, b) => b[0] - a[0]);
    expect(ranked[0]![1]).toBe('Raise a seed round in March');
  });

  it('meets "hires" and "hire" as one word', () => {
    expect(standInWords('Hires')).toEqual(standInWords('hire'));
  });

  it("never gives an all-zero fingerprint, which the database can't compare", async () => {
    const [v] = await fp.fingerprint(['?!']);
    expect(similarity(v!, v!)).toBeCloseTo(1, 10);
    expect(normalise([0, 0, 0])).toEqual([1, 0, 0]);
  });
});
