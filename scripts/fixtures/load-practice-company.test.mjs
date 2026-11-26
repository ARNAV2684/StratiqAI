import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CANONICAL_TABLES, PRACTICE_CO_ID, canonicalRows, rawRecords } from './load-practice-company.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The columns of each table, read from the S5.2 migration itself. */
function migrationColumns() {
  const dir = join(root, 'supabase', 'migrations');
  const sql = readdirSync(dir)
    .filter((f) => f.endsWith('_canonical_data.sql'))
    .map((f) => readFileSync(join(dir, f), 'utf8'))
    .join('\n');
  const tables = {};
  for (const m of sql.matchAll(/create table public\.(\w+) \(([\s\S]*?)\n\);/g)) {
    tables[m[1]] = new Set(
      m[2]
        .split('\n')
        .map((l) => l.trim().match(/^([a-z_]+) /)?.[1])
        .filter((c) => c && !['primary', 'unique', 'check'].includes(c)),
    );
  }
  return tables;
}

describe('the practice company loader (S5.5.1)', () => {
  const columns = migrationColumns();

  it.each(CANONICAL_TABLES)('%s: every field in the file is a column of its table', (table) => {
    expect(columns[table], `table ${table} in the migration`).toBeDefined();
    for (const row of canonicalRows(table, PRACTICE_CO_ID)) {
      for (const field of Object.keys(row)) expect(columns[table].has(field), `${table}.${field}`).toBe(true);
    }
  });

  it.each(CANONICAL_TABLES)('%s: ids are unique, so one batch never hits the same row twice', (table) => {
    const rows = canonicalRows(table, PRACTICE_CO_ID);
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(rows.every((r) => r.company_id === PRACTICE_CO_ID)).toBe(true);
  });

  it('turns every raw API object into a raw record with a type, an id and a sha256', () => {
    const raw = rawRecords(PRACTICE_CO_ID);
    expect(raw.length).toBeGreaterThan(100);
    for (const r of raw) {
      expect(['stripe', 'quickbooks']).toContain(r.source);
      expect(r.object_type).toMatch(/^\w+$/);
      expect(r.source_id.length).toBeGreaterThan(0);
      expect(r.payload_hash).toMatch(/^[0-9a-f]{64}$/);
    }
    const types = new Set(raw.map((r) => `${r.source}:${r.object_type}`));
    for (const t of ['stripe:invoice', 'stripe:customer', 'quickbooks:Account', 'quickbooks:GeneralLedger']) {
      expect(types.has(t), t).toBe(true);
    }
    // 24 complete months plus the part month: one General Ledger report each.
    expect(raw.filter((r) => r.object_type === 'GeneralLedger').length).toBe(25);
  });

  it('the raw records file into the store once each', () => {
    const keys = rawRecords(PRACTICE_CO_ID).map(
      (r) => `${r.source}|${r.object_type}|${r.source_id}|${r.payload_hash}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});
