/* eslint-disable no-console -- a command-line script: what it prints is its output. */
/**
 * S6 chunk D · Read the Stripe practice sandbox into the test company "Sandbox Co" (Arnav, 27 Nov
 * 2026: "A new test company"). Runs the same steps as the `stripe-data-sync` background job, in this
 * process, so it works without the job runner.
 *
 *   pnpm stripe:sandbox-sync
 *
 * Safety:
 * - Stripe is only read: the client sends GET requests and refuses a live key (ADR-0072). Nothing is
 *   created in the sandbox (CLAUDE.md rule 10).
 * - It writes only to the database in `.env.local`, and only into a company marked as a test company.
 *   Practice Co is refused: its books are the 24-month practice set, which the sandbox would mix with.
 * - The key goes into Supabase Vault; nothing secret is printed. The output is counts only.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { saveStripeDirectKeyConnection } from '@stratiq/connectors/stripe-data';
import {
  finishStripeSyncRun,
  getStripeConnection,
  saveStripeConnectionRow,
  startStripeSyncRun,
  VaultSecretStore,
} from '@stratiq/db/connectors';
import { stripeSyncDeps, serverDbFromEnv } from '../src/stripe-data/deps';
import {
  cleanStripeCompany,
  linkStripePayouts,
  loadStripeObjectTypeInParts,
  catchUpStripe,
  readStripeTestClocks,
  planStripeSync,
} from '../src/stripe-data/sync';
import { runHere } from '../src/parts';

const COMPANY_NAME = 'Sandbox Co';
const REFUSED = new Set(['Practice Co']);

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
  const key = process.env.STRIPE_DATA_SANDBOX_KEY;
  if (!key) throw new Error('STRIPE_DATA_SANDBOX_KEY is not set in .env.local.');
  if (!/^(sk|rk)_test_/.test(key)) throw new Error('Refusing: the sandbox key must be a test-mode key.');
  if (REFUSED.has(COMPANY_NAME)) throw new Error(`Refusing to load the sandbox into ${COMPANY_NAME}.`);

  const db = serverDbFromEnv();
  const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname;
  console.log(`Database: ${host}`);

  // 1. The test company (created once).
  const found = await db.from('companies').select('id, is_test').eq('name', COMPANY_NAME).maybeSingle();
  if (found.error) throw new Error(`Looking for ${COMPANY_NAME}: ${found.error.message}`);
  let companyId = found.data?.id;
  if (found.data && !found.data.is_test) throw new Error(`Refusing: ${COMPANY_NAME} is not a test company.`);
  if (!companyId) {
    const made = await db
      .from('companies')
      .insert({ name: COMPANY_NAME, is_test: true, status: 'active' })
      .select('id')
      .single();
    if (made.error) throw new Error(`Creating ${COMPANY_NAME}: ${made.error.message}`);
    companyId = made.data.id;
    console.log(`Created the test company ${COMPANY_NAME}.`);
  }

  // 2. The connection: the key into Vault, its name on the connections row.
  if ((await getStripeConnection(db, companyId))?.status !== 'connected') {
    const record = await saveStripeDirectKeyConnection({
      companyId,
      userId: '',
      key,
      secrets: new VaultSecretStore(db),
      nowIso: new Date().toISOString(),
    });
    await saveStripeConnectionRow(db, record);
    console.log('Connected the practice sandbox (read-only key, kept in Vault).');
  }
  const connection = await getStripeConnection(db, companyId);
  if (!connection) throw new Error('The connection was not saved.');

  // 3. The sync, step by step, as the background job runs it.
  const deps = stripeSyncDeps(db);
  const plan = await planStripeSync(deps, companyId);
  const syncRunId = await startStripeSyncRun(db, {
    companyId,
    connectionId: connection.id,
    kind: plan.mode === 'first-load' ? 'first_load' : 'refresh',
    startedAt: new Date().toISOString(),
  });
  const target = { companyId, syncRunId, livemode: connection.livemode ?? false };
  const counts: Record<string, number> = {};
  try {
    if (plan.mode === 'catch-up') {
      const caught = await catchUpStripe(deps, target);
      console.log(`Catch-up from Stripe's events: ${caught.status}`);
      if (caught.status === 'ok') counts.events = caught.eventsRead;
    } else {
      for (const type of plan.steps) {
        const loaded = await loadStripeObjectTypeInParts(runHere, deps, target, type, counts);
        counts[type] = loaded.count;
        console.log(`  read ${String(loaded.count).padStart(4)} ${type}`);
      }
    }
    const clocks = await readStripeTestClocks(deps, target);
    if (clocks.clocks > 0) {
      counts.test_clocks = clocks.clocks;
      console.log(`Test clocks: ${clocks.clocks}, read ${JSON.stringify(clocks.counts)}`);
    }
    const payouts = await linkStripePayouts(deps, target);
    const cleaned = await cleanStripeCompany(deps, target);
    await finishStripeSyncRun(db, {
      syncRunId,
      companyId,
      status: 'succeeded',
      finishedAt: new Date().toISOString(),
      counts: { ...counts, payouts_linked: payouts.read, cleaning_problems: cleaned.problems.length },
    });
    console.log('Cleaned rows written:');
    for (const [table, n] of Object.entries(cleaned.written))
      console.log(`  ${String(n).padStart(4)} ${table}`);
    if (cleaned.problems.length > 0) {
      console.log(
        `Objects that could not be cleaned (their raw copies are kept): ${cleaned.problems.length}`,
      );
      for (const p of cleaned.problems) console.log(`  ${p.objectType} ${p.sourceId}: ${p.reason}`);
    }
  } catch (error) {
    await finishStripeSyncRun(db, {
      syncRunId,
      companyId,
      status: 'failed',
      finishedAt: new Date().toISOString(),
      counts,
      error: error instanceof Error ? error.message.slice(0, 500) : 'unknown error',
    });
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
