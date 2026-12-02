import { dataCoverage, type CoverageFacts, type DataCoverage, type NoCoverage } from '@stratiq/connectors';
import { unwrap } from '../queries/accounts';
import type { Db } from '../types';

/**
 * The `data_coverage` note on Postgres: written after every successful QuickBooks and Stripe sync, so
 * the engine's loader has the period to run on (lesson E82). Server key only. Every read and the write
 * are scoped to the one company. The dates come only from what is stored for it; the rule itself is
 * `dataCoverage` in `@stratiq/connectors`.
 */

const SOURCES = ['quickbooks', 'stripe'] as const;

/** What the rule needs: the first stored books day, the working connections, and their last good syncs. */
export async function readCoverageFacts(db: Db, companyId: string): Promise<CoverageFacts> {
  const company = unwrap(
    'coverage.company',
    await db.from('companies').select('timezone').eq('id', companyId).maybeSingle(),
  );
  // A line marked deleted in QuickBooks no longer counts as part of the books.
  const first = unwrap(
    'coverage.firstBooksDay',
    await db
      .from('qb_ledger_lines')
      .select('txn_date')
      .eq('company_id', companyId)
      .is('deleted_at', null)
      .order('txn_date', { ascending: true })
      .limit(1)
      .maybeSingle(),
  );
  const connections = unwrap(
    'coverage.connections',
    await db
      .from('connections')
      .select('source')
      .eq('company_id', companyId)
      .eq('status', 'connected')
      .in('source', [...SOURCES]),
  );

  const connected: { source: (typeof SOURCES)[number]; lastGoodSyncStartedAt: string | null }[] = [];
  for (const source of SOURCES) {
    if (!(connections ?? []).some((c) => c.source === source)) continue;
    // Only a sync that finished: a failed or unfinished one never moves the date forward.
    const run = unwrap(
      'coverage.lastGoodSync',
      await db
        .from('sync_runs')
        .select('started_at')
        .eq('company_id', companyId)
        .eq('source', source)
        .eq('status', 'succeeded')
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    connected.push({ source, lastGoodSyncStartedAt: run?.started_at ?? null });
  }

  return { firstBooksDay: first?.txn_date ?? null, connected, timezone: company?.timezone ?? 'UTC' };
}

/** Create or replace the company's note. */
export async function saveDataCoverage(db: Db, companyId: string, coverage: DataCoverage): Promise<void> {
  unwrap(
    'coverage.save',
    await db
      .from('data_coverage')
      .upsert(
        { company_id: companyId, covered_from: coverage.coveredFrom, data_as_of: coverage.dataAsOf },
        { onConflict: 'company_id' },
      ),
  );
}

export type CoverageRefresh = ({ written: true } & DataCoverage) | { written: false; reason: NoCoverage };

/**
 * Work the note out from what is stored and save it. When there is nothing to say yet (no books,
 * QuickBooks not connected, a source still on its first load), the note is left as it is.
 */
export async function refreshDataCoverage(db: Db, companyId: string): Promise<CoverageRefresh> {
  const coverage = dataCoverage(await readCoverageFacts(db, companyId));
  if (typeof coverage === 'string') return { written: false, reason: coverage };
  await saveDataCoverage(db, companyId, coverage);
  return { written: true, ...coverage };
}
