#!/usr/bin/env node
// Fails if any table in `public` lacks row-level security (S1.2.3). Runs locally and in CI.
import pg from 'pg';

const url = process.env.SUPABASE_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
} catch (e) {
  const safe = url.replace(/:[^:@/]+@/, ':***@');
  console.error(`RLS check: can't reach the database at ${safe} (${e.message}). Is Supabase local running?`);
  process.exit(2);
}
const { rows } = await client.query('select table_name from private.tables_without_rls()');
const noPolicy = await client.query(`
  select c.relname as table_name
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p') and c.relrowsecurity
    -- The two-step rule is on every table and only takes away, so it doesn't count as opening one (SEC3.B).
    and not exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polpermissive)
  order by 1`);
const total = await client.query(`
  select count(*)::int as n
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p')`);
await client.end();

if (rows.length) {
  console.error(`RLS check FAILED: ${rows.length} table(s) without row-level security:`);
  for (const r of rows) console.error(`  public.${r.table_name}`);
  process.exit(1);
}
console.log(`RLS check: all ${total.rows[0].n} public table(s) have row-level security on.`);
if (noPolicy.rows.length) {
  const names = noPolicy.rows.map((r) => r.table_name).join(', ');
  console.log(`  Note: RLS on with no policy (closed to everyone but jobs): ${names}`);
}
