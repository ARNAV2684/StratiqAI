/**
 * Redesign, step 1 (8 Dec 2026) · Saves a fixed copy of a TEST company's latest run, exactly as the app hands it
 * to its screens (`loadAppRun`), so the old and the new dashboard can be compared on the same numbers.
 *
 *   FREEZE_OUT=<file.json> pnpm --filter @stratiq/app exec vitest run --config vitest.freeze.config.mts
 *
 * Read only: it only selects. It refuses a company that isn't a test company. The file stays out of the repo.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@stratiq/db';
import { getQuickBooksConnection, getStripeConnection } from '@stratiq/db/connectors';
import { supabaseEngineReadSource, supabaseRunPairs } from '@stratiq/db/engine-runs';
import { expect, it } from 'vitest';
import { companyRun } from '@/lib/run/company-run';
import { dataAge } from '@/lib/run/data-age';
import { withRealFacts } from '@/lib/run/real-facts';

const COMPANY = 'Sandbox Co';

function fromEnvFile(name: string): string {
  const file = fileURLToPath(new URL('../../../../.env.local', import.meta.url));
  const line = existsSync(file)
    ? readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .find((l) => l.startsWith(`${name}=`))
    : undefined;
  const value = process.env[name] ?? line?.slice(name.length + 1).trim();
  if (!value) throw new Error(`${name} is missing`);
  return value;
}

it('freezes the test company’s latest run', async () => {
  const out = process.env.FREEZE_OUT;
  if (!out) throw new Error('FREEZE_OUT is missing');
  const db = createClient<Database>(
    fromEnvFile('NEXT_PUBLIC_SUPABASE_URL'),
    fromEnvFile('SUPABASE_SECRET_KEY'),
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    },
  );
  const { data: company, error } = await db
    .from('companies')
    .select('id, name, is_test, timezone')
    .eq('name', COMPANY)
    .eq('is_test', true)
    .single();
  if (error || !company) throw new Error('The test company could not be read');
  const source = supabaseEngineReadSource(db);
  const found = await companyRun(source, { id: company.id, name: company.name, isTest: true });
  if (found.state !== 'ready') throw new Error('The test company has no run');
  const [stripe, quickbooks] = await Promise.all([
    getStripeConnection(db, company.id),
    getQuickBooksConnection(db, company.id),
  ]);
  const synced = [stripe?.last_synced_at ?? null, quickbooks?.last_synced_at ?? null];
  const failures: string[] = [];
  const run = await withRealFacts(found.run, {
    source,
    pairs: supabaseRunPairs(db),
    db,
    lastSyncedAt:
      synced
        .filter((t): t is string => !!t)
        .sort()
        .at(-1) ?? '',
    now: new Date().toISOString(),
    timeZone: company.timezone,
    onError: (where) => failures.push(where),
  });
  expect(failures).toEqual([]);
  // The saved run's own count: a copy that lost rows must never be used.
  const { data: info } = await db
    .from('engine_runs')
    .select('result_count')
    .eq('id', run.meta.run_id)
    .single();
  const { count: custom } = await db
    .from('engine_results')
    .select('*', { count: 'exact', head: true })
    .eq('run_id', run.meta.run_id)
    .eq('scenario', 'custom');
  expect(run.results.length + (custom ?? 0)).toBe(info?.result_count);
  writeFileSync(out, JSON.stringify({ run, age: dataAge(found, synced, company.timezone, []) }));
  process.stdout.write(`frozen: ${run.results.length} figures, as of ${run.company.data_as_of}\n`);
});
