/* eslint-disable no-console -- a command-line script: what it prints is its output. */
/**
 * S7.6.2 · The on-demand QuickBooks sandbox check, end to end: read Intuit's sandbox company into the
 * test company "Sandbox Co", clean it, and check the result against QuickBooks' own reports (the
 * tie-out, S7.5). The same steps as the `quickbooks-sync` background job, in this process, so it works
 * without the job runner.
 *
 *   pnpm qb:sandbox-check
 *
 * It needs Sandbox Co connected to the sandbox first ("Connect to QuickBooks" on its Connections page,
 * signed in as its owner; docs/runbooks/quickbooks.md). It fails (exit 1) when anything can't be read or
 * cleaned, or when any total differs from QuickBooks.
 *
 * Safety:
 * - QuickBooks is only read (GET requests and reports). The keys must be Intuit's sandbox keys.
 * - It writes only to the database in `.env.local`, and only for a company marked as a test company.
 * - Tokens stay in Supabase Vault; a refreshed token is saved back there under the same lease the jobs
 *   use. Nothing secret is printed: the output is counts and month names only.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  finishQuickBooksSyncRun,
  getQuickBooksConnection,
  startQuickBooksSyncRun,
} from '@stratiq/db/connectors';
import { gapsByMonth } from '../src/functions/quickbooks';
import { matchPayoutsToDeposits } from '../src/links';
import { quickBooksOAuthConfig, quickBooksSyncDeps } from '../src/quickbooks/deps';
import { checkQuickBooksRealm } from '../src/quickbooks/realm';
import { runHere } from '../src/parts';
import { cleanQuickBooksCompany, planQuickBooksSync, readQuickBooksInParts } from '../src/quickbooks/sync';
import { serverDbFromEnv } from '../src/stripe-data/deps';

const COMPANY_NAME = 'Sandbox Co';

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
  loadEnv();
  // Always the development keys, whatever INTUIT_ENVIRONMENT says (ADR-0108).
  const oauth = quickBooksOAuthConfig(process.env, 'sandbox');
  if (!oauth) throw new Error('INTUIT_CLIENT_ID and INTUIT_CLIENT_SECRET are not set in .env.local.');
  if (oauth.environment !== 'sandbox') throw new Error('Refusing: this check runs on Intuit’s sandbox only.');

  const db = serverDbFromEnv();
  console.log(`Database: ${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname}`);
  const found = await db.from('companies').select('id, is_test').eq('name', COMPANY_NAME).maybeSingle();
  if (found.error) throw new Error(`Looking for ${COMPANY_NAME}: ${found.error.message}`);
  if (!found.data) throw new Error(`${COMPANY_NAME} does not exist (pnpm stripe:sandbox-sync creates it).`);
  if (!found.data.is_test) throw new Error(`Refusing: ${COMPANY_NAME} is not a test company.`);
  const companyId = found.data.id;

  const connection = await getQuickBooksConnection(db, companyId);
  if (connection?.status !== 'connected')
    throw new Error(
      `${COMPANY_NAME} has no working QuickBooks connection: connect it on its Connections page first.`,
    );
  if (connection.environment !== 'sandbox')
    throw new Error('Refusing: the connection is not a sandbox connection.');

  const deps = quickBooksSyncDeps(db, oauth);
  // The same first step as the job (QB-B): another QuickBooks company than before means a full reload.
  if (connection.external_account_hash) {
    const realm = await checkQuickBooksRealm(
      { ...deps, retireClean: deps.sink.retireClean },
      { companyId, realmHash: connection.external_account_hash, syncRunId: 'sandbox-check' },
    );
    if (realm.switched)
      console.log(
        `Another QuickBooks company than before: ${realm.copiesRetired} old copies marked deleted.`,
      );
  }
  const plan = await planQuickBooksSync(deps, companyId);
  const syncRunId = await startQuickBooksSyncRun(db, {
    companyId,
    connectionId: connection.id,
    kind: plan === 'first-load' ? 'first_load' : 'refresh',
    startedAt: new Date().toISOString(),
  });
  const target = { companyId, syncRunId };
  console.log(`Plan: ${plan}`);
  try {
    const read = await readQuickBooksInParts(runHere, deps, target, plan, { alwaysRecent: true });
    for (const [what, n] of Object.entries(read.counts))
      console.log(`  read ${String(n).padStart(4)} ${what}`);
    const cleaned = await cleanQuickBooksCompany(deps, target);
    const matched = await matchPayoutsToDeposits(db, companyId, new Date().toISOString());
    await finishQuickBooksSyncRun(db, {
      syncRunId,
      companyId,
      status: 'succeeded',
      finishedAt: new Date().toISOString(),
      counts: {
        ...read.counts,
        months_written: read.monthsTouched.length,
        cleaning_problems: cleaned.problems.length,
        quantity_only_lines: cleaned.quantityOnlyLines,
        no_account_zero_lines: cleaned.noAccountZeroLines,
        ledger_lines: cleaned.ledgerLines,
        tie_out_checks: cleaned.tieOut.checks.length,
        tie_out_gaps: cleaned.tieOut.gaps.length,
        ...gapsByMonth(cleaned.tieOut.gaps),
        ...matched,
      },
    });

    console.log('Cleaned rows written:');
    for (const [table, n] of Object.entries(cleaned.written))
      console.log(`  ${String(n).padStart(4)} ${table}`);
    console.log(`Ledger lines held now: ${cleaned.ledgerLines}`);
    console.log(`Quantity-only lines (no amount, counted apart): ${cleaned.quantityOnlyLines}`);
    console.log(
      `$0 lines with no account (QuickBooks' "Not Specified", counted apart): ${cleaned.noAccountZeroLines}`,
    );
    const months = [...new Set(cleaned.tieOut.checks.map((c) => c.month))];
    console.log(
      `Tie-out against QuickBooks' own reports: ${cleaned.tieOut.checks.length} checks over ${months.length} months, ${cleaned.tieOut.gaps.length} gaps`,
    );
    console.log(
      `Stripe payouts matched to QuickBooks bank deposits: ${matched.payouts_matched} of ${matched.payouts_matchable}`,
    );
    for (const g of cleaned.tieOut.gaps)
      console.log(`  ${g.month} ${g.report} ${g.rowKey}: ours − QuickBooks' = ${g.gapCents} cents`);
    if (cleaned.problems.length > 0) {
      console.log(`Records that could not be cleaned: ${cleaned.problems.length}`);
      for (const p of cleaned.problems) console.log(`  ${p.objectType} ${p.sourceId}: ${p.reason}`);
    }
    const ok = cleaned.problems.length === 0 && cleaned.tieOut.gaps.length === 0;
    console.log(ok ? 'PASS' : 'FAIL');
    if (!ok) process.exitCode = 1;
  } catch (error) {
    await finishQuickBooksSyncRun(db, {
      syncRunId,
      companyId,
      status: 'failed',
      finishedAt: new Date().toISOString(),
      counts: {},
      error: error instanceof Error ? error.message.slice(0, 500) : 'unknown error',
    });
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
