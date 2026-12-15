#!/usr/bin/env node
// Restore drill helper (security sprint SEC1.G): counts the rows of every table in `public`, and compares two
// databases. Prints table names and counts only, never a row. Read-only.
// Usage:
//   SUPABASE_DB_URL=<db url> node scripts/db/row-counts.mjs > before.json
//   SUPABASE_DB_URL=<restored db url> node scripts/db/row-counts.mjs --compare before.json
import { readFileSync } from 'node:fs';

/** Tables whose counts differ (or exist on one side only), as { table, before, after } rows. */
export function compareCounts(before, after) {
  const tables = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  return tables
    .filter((t) => before[t] !== after[t])
    .map((table) => ({ table, before: before[table] ?? null, after: after[table] ?? null }));
}

/** The connection URL with its password masked, for messages. */
export const maskUrl = (url) => url.replace(/:[^:@/]+@/, ':***@');

if (process.argv[1]?.endsWith('row-counts.mjs')) {
  const { default: pg } = await import('pg');
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.error('Set SUPABASE_DB_URL to the database to count.');
    process.exit(2);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('begin read only');
    const { rows } = await client.query(`
      select c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r','p') order by 1`);
    const counts = {};
    for (const { t } of rows) {
      const r = await client.query(`select count(*)::bigint as n from public.${JSON.stringify(t)}`);
      counts[t] = Number(r.rows[0].n);
    }
    await client.query('rollback');
    const i = process.argv.indexOf('--compare');
    if (i === -1) {
      console.log(JSON.stringify(counts, null, 2));
    } else {
      const diff = compareCounts(JSON.parse(readFileSync(process.argv[i + 1], 'utf8')), counts);
      if (diff.length === 0) {
        console.log(`Row counts match on ${Object.keys(counts).length} tables (${maskUrl(url)}).`);
      } else {
        for (const d of diff) console.error(`  ${d.table}: before ${d.before}, after ${d.after}`);
        console.error(`Row counts differ on ${diff.length} tables.`);
        process.exit(1);
      }
    }
  } finally {
    await client.end();
  }
}
