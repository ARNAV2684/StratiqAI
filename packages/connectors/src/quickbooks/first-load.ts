import type { CursorKey, CursorStore, ProgressListener, RawStore } from '../shared/stores';
import { obj, str, type Clock, type JsonObject } from '../shared/types';
import { MAX_QUERY_RESULTS, type QuickBooksClient } from './client';
import { loadWindow, monthEnd, monthStart, type Month } from './money';
import { GENERAL_LEDGER_COLUMNS } from './reports';
import { checkQuickBooksSettings, type AccountingBasis, type SettingsCheck } from './settings';

/**
 * The QuickBooks first load (S7.2): company settings, the lists, the transaction records, and the
 * three reports month by month, all into the raw store. Resumable step by step, with progress events.
 *
 * What drives the numbers is the **GeneralLedger report** (owner's Q5). The ProfitAndLoss and
 * BalanceSheet reports only double-check it. The transaction records are stored and feed no number.
 */
export const QB_FIRST_LOAD_JOB = 'first-load';
export const QB_FULL_RECHECK_JOB = 'full-recheck';
export const QB_CDC_JOB = 'cdc';
export const QB_CDC_STEP = 'changes';

/** Lists. Inactive records are asked for too: an account made inactive last month still has history. */
export const QB_LIST_ENTITIES = ['Account', 'Customer', 'Vendor', 'Class', 'Department'] as const;
/** Transaction records: stored raw, feeding no number unless the metric source map says so. */
export const QB_TRANSACTION_ENTITIES = [
  'Invoice',
  'Payment',
  'SalesReceipt',
  'CreditMemo',
  'RefundReceipt',
  'Bill',
  'BillPayment',
  'Purchase',
  'Deposit',
  'Transfer',
  'JournalEntry',
  'VendorCredit',
] as const;
export const QB_REPORTS = ['GeneralLedger', 'ProfitAndLoss', 'BalanceSheet'] as const;
export type QuickBooksReportName = (typeof QB_REPORTS)[number];

export const reportObjectType = (name: QuickBooksReportName): string => `report:${name}`;
/** A report has no ID of its own, so its raw record is keyed by basis and month: `Accrual:2025-03`. */
export const reportSourceId = (basis: AccountingBasis, month: Month): string => `${basis}:${month}`;

export interface QuickBooksLoadContext {
  companyId: string;
  client: QuickBooksClient;
  rawStore: RawStore;
  cursorStore: CursorStore;
  syncRunId: string;
  clock: Clock;
  onProgress?: ProgressListener;
  /** The basis the reports are pulled on. Default `Accrual` (revenue is accrual-basis; cash comes from bank balances). */
  basis?: AccountingBasis;
  /**
   * Asked after each saved position: true ends this call early, with `done: false`. The next call goes on from
   * there. Each call saves at least one position, so repeated calls always finish.
   */
  outOfTime?: () => boolean;
}

const nowIso = (clock: Clock): string => new Date(clock.now()).toISOString();
const nowSeconds = (clock: Clock): number => Math.floor(clock.now() / 1000);

/** A report without the moment Intuit generated it (`Header.Time`), which differs on every pull. */
export function withoutGeneratedTime(report: JsonObject): JsonObject {
  const header = obj(report, 'Header');
  if (!header) return report;
  const rest = { ...header };
  delete rest.Time;
  return { ...report, Header: rest };
}

/** Pull one report for one month and store it raw. Returns whether its content was new. */
export async function pullMonthlyReport(
  ctx: QuickBooksLoadContext,
  name: QuickBooksReportName,
  month: Month,
): Promise<{ changed: boolean; report: JsonObject }> {
  const basis = ctx.basis ?? 'Accrual';
  const report = await ctx.client.report(name, {
    start_date: monthStart(month),
    end_date: monthEnd(month),
    accounting_method: basis,
    // One month at a time keeps the ledger report under Intuit's cell limit.
    ...(name === 'GeneralLedger' ? { columns: GENERAL_LEDGER_COLUMNS.join(',') } : {}),
  });
  const put = await ctx.rawStore.put({
    companyId: ctx.companyId,
    source: 'quickbooks',
    objectType: reportObjectType(name),
    sourceId: reportSourceId(basis, month),
    payload: report,
    hashOf: withoutGeneratedTime(report),
    syncRunId: ctx.syncRunId,
    receivedAt: nowIso(ctx.clock),
    sourceTimestamp: nowSeconds(ctx.clock),
  });
  return { changed: put.inserted, report };
}

export interface QuickBooksFirstLoadResult {
  /** False when it stopped because its time was up. */
  done: boolean;
  counts: Record<string, number>;
  inserted: number;
  skipped: string[];
  months: Month[];
  settings: SettingsCheck;
}

export async function runQuickBooksFirstLoad(
  ctx: QuickBooksLoadContext & {
    months?: number;
    expectedSettings?: { basis?: AccountingBasis; fiscalYearStartMonth?: number };
    /** Tests use a small page. */
    pageSize?: number;
  },
): Promise<QuickBooksFirstLoadResult> {
  const job = QB_FIRST_LOAD_JOB;
  const pageSize = ctx.pageSize ?? MAX_QUERY_RESULTS;
  const steps = [
    'settings',
    ...QB_LIST_ENTITIES,
    ...QB_TRANSACTION_ENTITIES,
    ...QB_REPORTS.map(reportObjectType),
  ];
  const counts: Record<string, number> = {};
  const skipped: string[] = [];
  let inserted = 0;
  const keyOf = (step: string): CursorKey => ({ companyId: ctx.companyId, source: 'quickbooks', job, step });
  const emit = (step: string, status: 'started' | 'progress' | 'done' | 'skipped', count: number) =>
    ctx.onProgress?.({
      companyId: ctx.companyId,
      source: 'quickbooks',
      job,
      step,
      stepIndex: steps.indexOf(step) + 1,
      stepCount: steps.length,
      status,
      count,
      at: nowIso(ctx.clock),
    });
  const store = async (objectType: string, objects: { id: string; payload: unknown }[]): Promise<void> => {
    const written = await ctx.rawStore.putMany(
      objects.map(({ id, payload }) => ({
        companyId: ctx.companyId,
        source: 'quickbooks',
        objectType,
        sourceId: id,
        payload,
        syncRunId: ctx.syncRunId,
        receivedAt: nowIso(ctx.clock),
        sourceTimestamp: nowSeconds(ctx.clock),
      })),
    );
    inserted += written.filter(Boolean).length;
  };

  // Step 1: company settings. Always read (two requests): the window below depends on them.
  await emit('settings', 'started', 0);
  const companyInfo = await ctx.client.get('companyinfo/{realmId}');
  const preferences = await ctx.client.get('preferences');
  // The entity inside the envelope is stored; the envelope only adds the time of the request.
  await store('CompanyInfo', [{ id: 'company', payload: obj(companyInfo, 'CompanyInfo') ?? companyInfo }]);
  await store('Preferences', [
    { id: 'preferences', payload: obj(preferences, 'Preferences') ?? preferences },
  ]);
  const settings = checkQuickBooksSettings({
    companyId: ctx.companyId,
    companyInfo,
    preferences,
    expected: ctx.expectedSettings,
  });
  counts.settings = 2;
  await emit('settings', 'done', 2);

  // The window is fixed by the first attempt, so a resume in a later month reads the same range.
  const windowKey = keyOf('window');
  const savedWindow = await ctx.cursorStore.get(windowKey);
  const months: Month[] = savedWindow?.meta?.months
    ? savedWindow.meta.months.split(',')
    : loadWindow(ctx.clock.now(), ctx.months ?? 24);
  if (!savedWindow) {
    await ctx.cursorStore.set(windowKey, {
      cursor: null,
      done: true,
      count: months.length,
      meta: { months: months.join(',') },
      updatedAt: nowIso(ctx.clock),
    });
    // The change feed starts from the moment the first attempt began, so nothing edited while the
    // load runs is missed.
    await ctx.cursorStore.set(
      { companyId: ctx.companyId, source: 'quickbooks', job: QB_CDC_JOB, step: QB_CDC_STEP },
      { cursor: nowIso(ctx.clock), done: false, count: 0, updatedAt: nowIso(ctx.clock) },
    );
  }
  const firstDay = monthStart(months[0] ?? '1970-01');
  const result = (done: boolean): QuickBooksFirstLoadResult => ({
    done,
    counts,
    inserted,
    skipped,
    months,
    settings,
  });

  // Step 2: lists and transaction records, paged by position.
  const queries: { entity: string; where: string }[] = [
    ...QB_LIST_ENTITIES.map((entity) => ({ entity, where: 'Active IN (true, false)' })),
    ...QB_TRANSACTION_ENTITIES.map((entity) => ({ entity, where: `TxnDate >= '${firstDay}'` })),
  ];
  for (const { entity, where } of queries) {
    const key = keyOf(entity);
    const saved = await ctx.cursorStore.get(key);
    if (saved?.done) {
      counts[entity] = saved.count;
      skipped.push(entity);
      await emit(entity, 'skipped', saved.count);
      continue;
    }
    let position = saved?.cursor ? Number(saved.cursor) : 1;
    let count = saved?.count ?? 0;
    await emit(entity, 'started', count);
    for (;;) {
      const page = await ctx.client.query(entity, { where, startPosition: position, maxResults: pageSize });
      await store(
        entity,
        page.rows.flatMap((row) => {
          const id = str(row, 'Id');
          return id ? [{ id, payload: row }] : [];
        }),
      );
      count += page.rows.length;
      position += page.rows.length;
      const done = !page.mayHaveMore;
      await ctx.cursorStore.set(key, { cursor: String(position), done, count, updatedAt: nowIso(ctx.clock) });
      counts[entity] = count;
      if (done) break;
      await emit(entity, 'progress', count);
      if (ctx.outOfTime?.()) return result(false);
    }
    await emit(entity, 'done', count);
    if (ctx.outOfTime?.()) return result(false);
  }

  // Step 3: the three reports, one month at a time. The cursor is the last month stored.
  for (const name of QB_REPORTS) {
    const step = reportObjectType(name);
    const key = keyOf(step);
    const saved = await ctx.cursorStore.get(key);
    if (saved?.done) {
      counts[step] = saved.count;
      skipped.push(step);
      await emit(step, 'skipped', saved.count);
      continue;
    }
    let count = saved?.count ?? 0;
    await emit(step, 'started', count);
    for (const month of months) {
      if (saved?.cursor && month <= saved.cursor) continue;
      if ((await pullMonthlyReport(ctx, name, month)).changed) inserted++;
      count++;
      const done = month === months.at(-1);
      await ctx.cursorStore.set(key, { cursor: month, done, count, updatedAt: nowIso(ctx.clock) });
      counts[step] = count;
      if (done) break;
      await emit(step, 'progress', count);
      if (ctx.outOfTime?.()) return result(false);
    }
    await emit(step, 'done', count);
    if (name !== QB_REPORTS.at(-1) && ctx.outOfTime?.()) return result(false);
  }

  return result(true);
}

/** The months the company's stored history covers (from the first load's saved window). */
export async function storedWindow(cursorStore: CursorStore, companyId: string): Promise<Month[]> {
  const saved = await cursorStore.get({
    companyId,
    source: 'quickbooks',
    job: QB_FIRST_LOAD_JOB,
    step: 'window',
  });
  return saved?.meta?.months ? saved.meta.months.split(',') : [];
}

/** The company start date from the stored CompanyInfo, or null. */
export function companyStartDateOf(companyInfo: unknown): string | null {
  return str(obj(companyInfo, 'CompanyInfo') ?? companyInfo, 'CompanyStartDate');
}
