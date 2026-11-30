// S9 chunk E · the practice company's source rows, for the drill-down on the tour (Arnav, 30 Nov 2026: "The
// practice company's sample rows"). His seam "The rows add up to the number": the rows saved behind a figure are
// exactly its sources, and they come to the saved figure. (A test may add rows up; screens never do, rule 6.)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NAME_TABLES, buildSources, loadPracticeInputs, render } from './build-practice-sources.mts';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const built = buildSources(loadPracticeInputs(repo));
const rowsOf = (id: string) =>
  Object.values(built.rows)
    .flat()
    .filter((r) => r.id === id || r.txn_id === id);

describe('the practice company’s source rows', () => {
  it('saves the sources of a vendor’s October spending, and they come to its saved $8,648', () => {
    const ids = built.sources['expense_by_vendor:qb:vendor:207|2026-10|'];
    expect(ids?.length).toBeGreaterThan(0);
    const total = ids!.flatMap(rowsOf).reduce((sum, r) => sum + Number(r.amount_cents), 0);
    expect(total).toBe(864_800);
  });

  it('every saved source ID has its row saved too', () => {
    const missing = Object.values(built.sources)
      .flat()
      .filter((id) => rowsOf(id).length === 0);
    expect(missing).toEqual([]);
  });

  it('saves only rows some number points to (and the vendor and customer names), never the whole books', () => {
    const ids = new Set(Object.values(built.sources).flat());
    const stray = Object.entries(built.rows)
      .filter(([table]) => !NAME_TABLES.includes(table))
      .flatMap(([, rows]) => rows)
      .filter((r) => !ids.has(String(r.id)) && !ids.has(String(r.txn_id)));
    expect(stray).toEqual([]);
  });

  it('the generated file is up to date (re-run the script when the engine or the books change)', async () => {
    const path = join(repo, 'packages', 'mock-run', 'src', 'practice-sources.generated.ts');
    const file = readFileSync(path, 'utf8');
    expect(file.replace(/\r\n/g, '\n')).toBe(await render(built, path));
  });
}, 60_000);
