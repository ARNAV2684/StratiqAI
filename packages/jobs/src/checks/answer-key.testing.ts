/**
 * Test helper: the practice company's saved rows, read from the answer key (docs/data/answer-key.csv),
 * the documented source every expected value in the checks' tests comes from (lessons E52, E53).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SavedResult } from '@stratiq/db/engine-runs';
import type { CheckDetails, CheckInput } from './types';

const FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'docs',
  'data',
  'answer-key.csv',
);

/** One CSV line into fields; a label may be quoted ("A, B"). */
function fields(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function answerKeyRows(): SavedResult[] {
  const lines = readFileSync(FILE, 'utf8').split(/\r?\n/).filter(Boolean).slice(1);
  return lines.map((line) => {
    const [metric, period, scenario, value, unit, label] = fields(line);
    return {
      metric: metric!,
      period: period!,
      scenario: scenario ?? '',
      value: value === '' || value === undefined ? null : Number(value),
      unit: unit as SavedResult['unit'],
      label: label ?? '',
    };
  });
}

export const NO_DETAILS: CheckDetails = {
  duplicates: {},
  doubleRefunds: {},
  dataCheckPlaces: [],
  nonUsdCurrencies: [],
  firstSetupEntryDate: null,
};

/** The practice company as of its run (19 Nov 2026), its last finished month October 2026. */
export function practiceInput(over: Partial<CheckInput> = {}): CheckInput {
  return {
    isTestCompany: true,
    now: '2026-11-19T12:00:00Z',
    connections: [],
    newestRun: { id: 'run-1', companyId: 'practice', createdAt: '2026-11-19T06:00:00Z', status: 'succeeded' },
    lastGoodRun: { id: 'run-1', createdAt: '2026-11-19T06:00:00Z', asOf: '2026-11-19' },
    rows: answerKeyRows(),
    latestCompleteMonth: '2026-10',
    accountsToConfirm: [],
    details: NO_DETAILS,
    ...over,
  };
}
