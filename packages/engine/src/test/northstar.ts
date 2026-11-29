/**
 * Test helpers for Northstar (S8.5.2): the independent lists its tests check the engine against. Both
 * are worked out from the Drive sample data without the engine or the fixture builder. Test-only.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dollarsToCents } from './builders';
import { REPO_ROOT } from './load-fixtures';

const NORTHSTAR = join(REPO_ROOT, 'fixtures', 'northstar');

/** A plain CSV reader: these files hold no quoted commas. */
function readCsv(path: string): Record<string, string>[] {
  const [header, ...lines] = readFileSync(path, 'utf8').replace(/\r\n/g, '\n').trimEnd().split('\n');
  const names = header!.split(',');
  return lines.map((line) => {
    const cells = line.split(',');
    return Object.fromEntries(names.map((n, i) => [n, cells[i] ?? '']));
  });
}

export interface BrokenAmount {
  /** The account section of QuickBooks' export the line sits in. */
  account: string;
  /** The line's position inside that section (1 = first). */
  position: number;
  /** `MM/DD/YYYY`, as exported. */
  date: string;
  num: string;
}

/** `fixtures/northstar/broken-amounts.csv`, from `scripts/fixtures/northstar/find_broken_amounts.py`. */
export function loadBrokenAmounts(): BrokenAmount[] {
  return readCsv(join(NORTHSTAR, 'broken-amounts.csv')).map((r) => ({
    account: r.account!,
    position: Number(r.position),
    date: r.date!,
    num: r.num!,
  }));
}

/** The sample's own month-by-month sheet (Monthly Reconciliation), in cents. */
export interface ReconciliationMonth {
  month: string;
  activeMrr: number;
  newMrr: number;
  expansionMrr: number;
  contractionMrr: number;
  churnedMrr: number;
}

const cents = (dollars: string) => dollarsToCents(Number(dollars));

export function loadReconciliation(): ReconciliationMonth[] {
  return readCsv(join(NORTHSTAR, 'source', 'reconciliation-monthly.csv')).map((r) => ({
    month: r.Month!,
    activeMrr: cents(r['Active MRR ($)']!),
    newMrr: cents(r['New MRR ($)']!),
    expansionMrr: cents(r['Expansion MRR ($)']!),
    contractionMrr: cents(r['Contraction MRR ($)']!),
    churnedMrr: cents(r['Churned MRR ($)']!),
  }));
}
