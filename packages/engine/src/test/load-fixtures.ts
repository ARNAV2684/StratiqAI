/**
 * Test helpers: read canonical fixture files and the answer key from disk.
 * This folder is test-only (the import wall allows `node:` imports here and nowhere else in the
 * engine). The engine itself never touches a file.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_FILES, type Company, type EngineInputs } from '../types';

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

/** Read `fixtures/<name>/canonical/*.json` into engine inputs. */
export function loadFixtures(name: 'practice-company' | 'northstar'): EngineInputs {
  const dir = join(REPO_ROOT, 'fixtures', name, 'canonical');
  const read = (file: string): unknown => JSON.parse(readFileSync(join(dir, `${file}.json`), 'utf8'));
  const inputs: Record<string, unknown> = { company: read('company') as Company };
  for (const [key, file] of Object.entries(CANONICAL_FILES)) inputs[key] = read(file);
  return inputs as unknown as EngineInputs;
}

export interface AnswerKeyRow {
  metric: string;
  period: string;
  scenario: string;
  value: number | null;
  unit: string;
  /** The name a screen shows for a keyed row (`expense_by_vendor:qb:vendor:56` → its vendor); empty otherwise. */
  label: string;
}

/** Read `docs/data/answer-key.csv`. */
export function loadAnswerKey(): AnswerKeyRow[] {
  const text = readFileSync(join(REPO_ROOT, 'docs', 'data', 'answer-key.csv'), 'utf8').replace(/\r\n/g, '\n');
  const [header, ...lines] = text.trimEnd().split('\n');
  if (header !== 'metric,period,scenario,value,unit,label')
    throw new Error(`Unexpected answer-key header: ${header}`);
  return lines.map((line) => {
    // A metric key may hold commas inside double quotes.
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]!;
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        cells.push(cell);
        cell = '';
      } else cell += ch;
    }
    cells.push(cell);
    const [metric, period, scenario, value, unit, label] = cells as [
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    return { metric, period, scenario, value: value === '' ? null : Number(value), unit, label };
  });
}
