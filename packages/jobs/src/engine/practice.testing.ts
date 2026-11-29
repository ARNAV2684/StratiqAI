/** Test helper: the practice company's cleaned rows, read from `fixtures/practice-company/canonical/`. */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_FILES, type EngineInputs } from '@stratiq/engine';

const DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'fixtures',
  'practice-company',
  'canonical',
);

/** One canonical fixture file: `company` is an object, every other file a list of rows. */
export function practiceFile(file: string): unknown {
  return JSON.parse(readFileSync(join(DIR, `${file}.json`), 'utf8')) as unknown;
}

/** The practice company as engine inputs, straight from the files. */
export function practiceInputs(): EngineInputs {
  const inputs: Record<string, unknown> = { company: practiceFile('company') };
  for (const [key, file] of Object.entries(CANONICAL_FILES)) inputs[key] = practiceFile(file);
  return inputs as unknown as EngineInputs;
}
