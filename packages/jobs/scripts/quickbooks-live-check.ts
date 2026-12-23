/* eslint-disable no-console -- a command-line script: what it prints is its output. */
/**
 * QB-D · The live round trip's report card for one company's real QuickBooks connection:
 *
 *   pnpm qb:live-check "<company name>"
 *
 * Read-only: it reads the connection, the company's QuickBooks sync runs, its coverage note and its
 * newest engine run from the database in .env.local, and prints one line per check. It calls no Intuit
 * endpoint, writes nothing and prints no key or token. Exit 1 when a check fails.
 * Steps around it: docs/runbooks/quickbooks.md, "The live round trip".
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getQuickBooksConnection } from '@stratiq/db/connectors';
import { assessQuickBooksLive, liveCheckText } from '../src/quickbooks/live-check';
import { serverDbFromEnv } from '../src/stripe-data/deps';

function loadEnv(): void {
  const file = fileURLToPath(new URL('../../../.env.local', import.meta.url));
  if (!existsSync(file)) throw new Error('.env.local is missing (pnpm setup:env).');
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m?.[1] && process.env[m[1]] === undefined)
      process.env[m[1]] = (m[2] ?? '').replace(/^["']|["']$/g, '');
  }
}

async function main() {
  const name = process.argv[2];
  if (!name) throw new Error('Usage: pnpm qb:live-check "<company name>"');
  loadEnv();
  const db = serverDbFromEnv();
  console.log(`Database: ${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname}`);
  const found = await db.from('companies').select('id').eq('name', name);
  if (found.error) throw new Error(`Looking for ${name}: ${found.error.message}`);
  if (!found.data?.length) throw new Error(`No company is named "${name}".`);
  if (found.data.length > 1)
    throw new Error(`${found.data.length} companies are named "${name}": rename one first.`);
  const companyId = found.data[0]!.id;

  const [connection, runs, coverage, engine] = await Promise.all([
    getQuickBooksConnection(db, companyId),
    db
      .from('sync_runs')
      .select('kind, status, started_at, finished_at, counts, error')
      .eq('company_id', companyId)
      .eq('source', 'quickbooks')
      .order('started_at', { ascending: false })
      .limit(200),
    db.from('data_coverage').select('covered_from, data_as_of').eq('company_id', companyId).maybeSingle(),
    db
      .from('engine_runs')
      .select('status, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  for (const [what, r] of [
    ['sync runs', runs],
    ['coverage', coverage],
    ['engine runs', engine],
  ] as const)
    if (r.error) throw new Error(`Reading ${what}: ${r.error.message}`);

  const checks = assessQuickBooksLive({
    now: new Date(),
    connection,
    syncRuns: runs.data ?? [],
    coverage: coverage.data,
    latestEngineRun: engine.data,
  });
  console.log(liveCheckText(name, checks));
  if (checks.some((c) => c.status === 'fail')) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
