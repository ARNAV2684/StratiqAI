// S8.5.2 · Northstar's cleaned rows rebuild to exactly the files in the repo, in the practice company's shape.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OUT_DIR, renderFixtures, toCents } from './build-northstar.mjs';

const sha = (text) => createHash('sha256').update(text).digest('hex');
/** Git on Windows may check files out with CRLF; the builder always writes LF. */
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const PRACTICE = join(OUT_DIR, '..', '..', 'practice-company', 'canonical');

describe('Northstar fixtures', () => {
  const files = renderFixtures();

  it('builds the same bytes twice', () => {
    const again = renderFixtures();
    expect([...again.keys()]).toEqual([...files.keys()]);
    for (const [name, text] of files) expect(sha(again.get(name)), name).toBe(sha(text));
  });

  it('matches the files in the repo, with nothing extra on disk', () => {
    for (const [name, text] of files) {
      const full = join(OUT_DIR, name);
      expect(existsSync(full), `${name} is missing: run pnpm fixtures:northstar`).toBe(true);
      expect(sha(read(full)), `${name} is out of date: run pnpm fixtures:northstar`).toBe(sha(text));
    }
    expect(readdirSync(OUT_DIR).sort()).toEqual([...files.keys()].sort());
  });

  it("has the practice company's files, and the same fields in every row of each", () => {
    expect([...files.keys()].sort()).toEqual(readdirSync(PRACTICE).sort());
    const fields = (rows) => [
      ...new Set((Array.isArray(rows) ? rows : [rows]).map((r) => Object.keys(r).join(','))),
    ];
    for (const [name, text] of files) {
      const practice = fields(JSON.parse(read(join(PRACTICE, name))));
      expect(practice, `practice ${name}`).toHaveLength(1);
      expect(fields(JSON.parse(text)), name).toEqual(practice);
    }
  });

  it('reads dollars into cents on the digits, never through floating point', () => {
    expect(toCents('148957.85000000003')).toBe(14_895_785);
    expect(toCents('-124195.79999999999')).toBe(-12_419_580);
    expect(toCents('5620.22')).toBe(562_022);
    expect(toCents('-0.004')).toBe(0);
    expect(toCents('0.005')).toBe(1);
    expect(toCents('-0.005')).toBe(-1);
  });
});
