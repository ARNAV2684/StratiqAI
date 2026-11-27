#!/usr/bin/env node
// `pnpm fixtures:load` (S5.5.1): loads the practice company (Fernhollow Software, the fixtures in
// fixtures/practice-company/) into the database the app points at, as the test company Practice Co.
//
//   - CI: its throwaway Supabase stack (after `pnpm setup:env`).
//   - Arnav's machine: the cloud project StratiqAI. Arnav chose this on 26 Nov 2026 ("Also the
//     cloud database"), so the app can later read the practice company from real tables.
//
// It loads the raw copies (fixtures/practice-company/stripe and quickbooks, exactly as the APIs send
// them) into raw_records, the cleaned rows (canonical/) into their tables, and the dates the data
// covers into data_coverage, then reads every table back and fails if a count is off. It is safe to
// run again: rows are keyed, so a second run changes nothing.
//
// Safety: it only writes to a company flagged as a test company (companies.is_test), and refuses
// anything else. It talks to Supabase's REST API with the server's own key from .env.local
// (SUPABASE_SECRET_KEY), which never leaves this machine.
//
//   pnpm fixtures:load                      # into Practice Co
//   pnpm fixtures:load --company <uuid>     # into another test company
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fixtures = join(root, 'fixtures', 'practice-company');
export const PRACTICE_CO_ID = '00000000-0000-4000-b000-000000000001';

/** The canonical files and the table each loads into, in load order. */
export const CANONICAL_TABLES = [
  'counterparties',
  'qb_accounts',
  'qb_ledger_lines',
  'qb_report_totals',
  'stripe_customers',
  'stripe_products',
  'stripe_prices',
  'stripe_subscriptions',
  'stripe_invoices',
  'stripe_invoice_lines',
  'stripe_charges',
  'stripe_refunds',
  'stripe_payouts',
  'stripe_balance_transactions',
  'record_links',
];

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The cleaned rows for one table, moved onto the target company. */
export function canonicalRows(table, companyId) {
  return readJson(join(fixtures, 'canonical', `${table}.json`)).map((row) => ({
    ...row,
    company_id: companyId,
  }));
}

/** Every raw object in the fixtures, as raw_records rows (source, object type, source id, payload, hash). */
export function rawRecords(companyId) {
  const out = [];
  const add = (source, objectType, sourceId, payload) =>
    out.push({
      company_id: companyId,
      source,
      object_type: objectType,
      source_id: String(sourceId),
      payload,
      payload_hash: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
    });

  // Stripe list responses: { object: 'list', data: [...] }.
  for (const file of readdirSync(join(fixtures, 'stripe')).filter((f) => f.endsWith('.json'))) {
    for (const obj of readJson(join(fixtures, 'stripe', file)).data ?? [])
      add('stripe', obj.object, obj.id, obj);
  }
  // QuickBooks query responses: { QueryResponse: { Account: [...] } } and CompanyInfo.
  for (const file of ['accounts.json', 'customers.json', 'vendors.json']) {
    const response = readJson(join(fixtures, 'quickbooks', file)).QueryResponse ?? {};
    for (const [type, list] of Object.entries(response)) {
      if (Array.isArray(list)) for (const obj of list) add('quickbooks', type, obj.Id, obj);
    }
  }
  const info = readJson(join(fixtures, 'quickbooks', 'company-info.json')).CompanyInfo;
  if (info) add('quickbooks', 'CompanyInfo', info.Id, info);
  // Monthly reports: one raw record per report and month.
  for (const [folder, type] of [
    ['general-ledger', 'GeneralLedger'],
    ['profit-and-loss', 'ProfitAndLoss'],
    ['balance-sheet', 'BalanceSheet'],
  ]) {
    for (const file of readdirSync(join(fixtures, 'quickbooks', folder)).filter((f) => f.endsWith('.json'))) {
      add('quickbooks', type, basename(file, '.json'), readJson(join(fixtures, 'quickbooks', folder, file)));
    }
  }
  return out;
}

// ----- Talking to Supabase ----------------------------------------------------------------------

function environment() {
  const file = join(root, '.env.local');
  const fromFile = existsSync(file)
    ? Object.fromEntries(
        readFileSync(file, 'utf8')
          .split(/\r?\n/)
          .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
          .filter(Boolean)
          .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]),
      )
    : {};
  const env = { ...fromFile, ...Object.fromEntries(Object.entries(process.env).filter(([, v]) => v)) };
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key)
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env.local)');
  return { url: url.replace(/\/$/, ''), key };
}

function client({ url, key }) {
  const headers = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  const call = async (method, path, body, prefer) => {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: { ...headers, ...(prefer ? { prefer } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok)
      throw new Error(`${method} ${path.split('?')[0]}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return res;
  };
  return {
    async select(path) {
      return (await call('GET', path)).json();
    },
    async insert(table, rows, { onConflict, ignoreDuplicates = false } = {}) {
      for (let i = 0; i < rows.length; i += 500) {
        const query = onConflict ? `?on_conflict=${onConflict}` : '';
        await call(
          'POST',
          `${table}${query}`,
          rows.slice(i, i + 500),
          `resolution=${ignoreDuplicates ? 'ignore' : 'merge'}-duplicates,return=minimal`,
        );
      }
    },
    async update(table, filter, change) {
      await call('PATCH', `${table}?${filter}`, change, 'return=minimal');
    },
    async count(table, companyId) {
      const res = await call(
        'GET',
        `${table}?company_id=eq.${companyId}&select=company_id`,
        undefined,
        'count=exact',
      );
      await res.arrayBuffer();
      return Number((res.headers.get('content-range') ?? '*/0').split('/')[1]);
    },
  };
}

// ----- The load ---------------------------------------------------------------------------------

async function main() {
  const at = process.argv.indexOf('--company');
  const companyId = at > 0 ? process.argv[at + 1] : PRACTICE_CO_ID;
  const env = environment();
  const db = client(env);
  const host = new URL(env.url).host;

  const [company] = await db.select(`companies?id=eq.${companyId}&select=id,name,is_test`);
  if (!company) throw new Error(`no company ${companyId} in ${host}`);
  if (!company.is_test)
    throw new Error(
      `${company.name} is not flagged as a test company; practice data goes only into test companies`,
    );
  console.log(`Loading the practice company into "${company.name}" (${companyId}) at ${host}`);

  const run = { id: randomUUID() };
  await db.insert('sync_runs', [
    { id: run.id, company_id: companyId, source: 'fixture', kind: 'fixture_load' },
  ]);

  const counts = {};
  try {
    const raw = rawRecords(companyId).map((r) => ({ ...r, sync_run_id: run.id }));
    await db.insert('raw_records', raw, {
      // One version per object (S6 chunk C): the practice copy is always version 1.
      onConflict: 'company_id,source,object_type,source_id,version',
      ignoreDuplicates: true,
    });
    counts.raw_records = raw.length;

    const coverage = readJson(join(fixtures, 'canonical', 'company.json'));
    await db.insert(
      'data_coverage',
      [{ company_id: companyId, covered_from: coverage.covered_from, data_as_of: coverage.data_as_of }],
      { onConflict: 'company_id' },
    );

    for (const table of CANONICAL_TABLES) {
      const rows = canonicalRows(table, companyId);
      await db.insert(table, rows, { onConflict: 'company_id,id' });
      counts[table] = rows.length;
    }

    // Read every table back: the database must hold at least what was loaded.
    const problems = [];
    for (const [table, expected] of Object.entries(counts)) {
      const found = await db.count(table, companyId);
      const ok = table === 'raw_records' ? found >= expected : found === expected;
      console.log(
        `  ${ok ? 'ok ' : 'BAD'} ${table.padEnd(28)} ${String(found).padStart(5)} (loaded ${expected})`,
      );
      if (!ok) problems.push(`${table}: ${found} rows, expected ${expected}`);
    }
    if (problems.length) throw new Error(`counts don't match: ${problems.join('; ')}`);

    await db.update('sync_runs', `id=eq.${run.id}`, {
      status: 'succeeded',
      finished_at: new Date().toISOString(),
      counts,
    });
    console.log('Done. The practice company is loaded.');
  } catch (error) {
    await db
      .update('sync_runs', `id=eq.${run.id}`, {
        status: 'failed',
        finished_at: new Date().toISOString(),
        counts,
        error: String(error.message ?? error).slice(0, 2000),
      })
      .catch(() => {});
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`fixtures:load failed: ${error.message ?? error}`);
    process.exit(1);
  });
}
