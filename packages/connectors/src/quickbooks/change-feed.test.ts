import { describe, expect, it } from 'vitest';
import { isFullRecheckDue, runQuickBooksChangeFeed, runQuickBooksFullRecheck } from './change-feed';
import { runQuickBooksFirstLoad } from './first-load';
import { parseGeneralLedger } from './reports';
import { ACC, PARTY } from '../testing/practice-books';
import { loadWindow } from './money';
import { PRACTICE_NOW, quickBooksHarness } from '../testing/quickbooks-harness';

/** The stored history: 24 months and the current one (E30). */
const WINDOW = loadWindow(PRACTICE_NOW);

const HOUR = 3600_000;
const DAY = 24 * HOUR;

async function loaded() {
  const h = quickBooksHarness();
  await runQuickBooksFirstLoad(h.ctx);
  h.clock.advance(DAY); // the next night
  const at = (minutesAgo: number) => new Date(h.clock.now() - minutesAgo * 60_000).toISOString();
  const reportCalls = () =>
    h.server.calls
      .filter((c) => c.url.includes('/reports/'))
      .map(
        (c) =>
          `${/reports\/(\w+)/.exec(c.url)?.[1]}:${new URL(c.url).searchParams.get('start_date')?.slice(0, 7)}`,
      );
  const ledger = async (month: string) =>
    parseGeneralLedger(
      (
        await h.rawStore.latest({
          companyId: 'co_1',
          source: 'quickbooks',
          objectType: 'report:GeneralLedger',
          sourceId: `Accrual:${month}`,
        })
      )?.payload,
    );
  const versions = async (month: string) =>
    (
      await h.rawStore.history({
        companyId: 'co_1',
        source: 'quickbooks',
        objectType: 'report:GeneralLedger',
        sourceId: `Accrual:${month}`,
      })
    ).length;
  return { ...h, at, reportCalls, ledger, versions };
}

describe('QuickBooks change feed (CDC)', () => {
  it('nothing changed: nothing is pulled again', async () => {
    const h = await loaded();
    const before = h.server.calls.length;
    const result = await runQuickBooksChangeFeed({ ...h.ctx, syncRunId: 'run_2' });
    expect(result).toMatchObject({
      status: 'ok',
      changed: {},
      deleted: {},
      monthsRepulled: [],
      reportsChanged: [],
    });
    expect(h.server.calls.length).toBe(before + 1); // the cdc call only
    expect(h.server.calls.at(-1)?.url).toContain('/cdc?entities=Account%2CCustomer');
  });

  it('any change in a month re-pulls that month’s ledger report, and only that month (owner Q5)', async () => {
    const h = await loaded();
    // Someone edits the August payroll amount in QuickBooks.
    h.books.editTxn(
      '224',
      {
        lines: [
          { accountId: ACC.payroll, amountCents: 3_250_000 },
          { accountId: ACC.checking, amountCents: -3_250_000 },
        ],
      },
      h.at(30),
    );
    const before = h.server.calls.length;
    const result = await runQuickBooksChangeFeed({ ...h.ctx, syncRunId: 'run_2' });

    expect(result.changed).toEqual({ Purchase: ['224'] });
    expect(result.monthsRepulled).toEqual(['2026-08']);
    // Exactly August's three reports were requested again: no other month.
    expect(h.reportCalls().slice(-3)).toEqual([
      'GeneralLedger:2026-08',
      'ProfitAndLoss:2026-08',
      'BalanceSheet:2026-08',
    ]);
    expect(h.server.calls.length).toBe(before + 1 + 3);
    expect(result.reportsChanged.map((r) => `${r.report}:${r.month}`)).toEqual([
      'GeneralLedger:2026-08',
      'ProfitAndLoss:2026-08',
      'BalanceSheet:2026-08',
    ]);

    // The month's stored ledger now shows the edit, as a new version; the old version is kept.
    const payroll = (await h.ledger('2026-08')).accounts.find((a) => a.accountId === ACC.payroll);
    expect(payroll?.totalCents).toBe(3_250_000);
    expect(await h.versions('2026-08')).toBe(2);
    expect(await h.versions('2026-07')).toBe(1);
    // The transaction record has a new version too.
    const purchase = await h.rawStore.history({
      companyId: 'co_1',
      source: 'quickbooks',
      objectType: 'Purchase',
      sourceId: '224',
    });
    expect(purchase.map((r) => r.version)).toEqual([1, 2]);
  });

  it('an edit that moves a transaction to another month re-pulls both months', async () => {
    const h = await loaded();
    h.books.editTxn('310', { date: '2026-10-07' }, h.at(10)); // SaaS North: September → October
    const result = await runQuickBooksChangeFeed(h.ctx);
    expect(result.monthsRepulled).toEqual(['2026-09', '2026-10']);
    expect((await h.ledger('2026-09')).accounts.find((a) => a.accountId === ACC.software)?.totalCents).toBe(
      1_200_000,
    );
    expect((await h.ledger('2026-10')).accounts.find((a) => a.accountId === ACC.software)?.totalCents).toBe(
      1_200_000,
    );
  });

  it('a deletion is stored as a marked version, nothing is erased, and its month is re-pulled', async () => {
    const h = await loaded();
    h.books.deleteTxn('330', h.at(5)); // the uncategorised October expense
    const result = await runQuickBooksChangeFeed(h.ctx);

    expect(result.deleted).toEqual({ Purchase: ['330'] });
    expect(result.changed).toEqual({});
    expect(result.monthsRepulled).toEqual(['2026-10']);
    const history = await h.rawStore.history({
      companyId: 'co_1',
      source: 'quickbooks',
      objectType: 'Purchase',
      sourceId: '330',
    });
    expect(history.map((r) => r.deleted)).toEqual([false, true]);
    expect(history[0]?.payload).toMatchObject({ Id: '330', TxnDate: '2026-10-20' });
    expect(history[1]?.payload).toMatchObject({ Id: '330', status: 'Deleted' });
    expect(
      (await h.ledger('2026-10')).accounts.find((a) => a.accountId === ACC.uncategorized),
    ).toBeUndefined();
  });

  it('a new transaction is picked up, and a later run does not repeat the work', async () => {
    const h = await loaded();
    h.books.addTxn(
      {
        id: '900',
        type: 'Invoice',
        date: '2026-11-18',
        partyId: PARTY.atlas,
        lines: [
          { accountId: ACC.receivable, amountCents: 250_000 },
          { accountId: ACC.services, amountCents: 250_000 },
        ],
      },
      h.at(1),
    );
    const first = await runQuickBooksChangeFeed(h.ctx);
    expect(first).toMatchObject({ changed: { Invoice: ['900'] }, monthsRepulled: ['2026-11'] });

    h.clock.advance(DAY);
    const before = h.server.calls.length;
    const second = await runQuickBooksChangeFeed(h.ctx);
    expect(second).toMatchObject({ changed: {}, monthsRepulled: [] });
    expect(h.server.calls.length).toBe(before + 1);
  });

  it('pulls every month again when it cannot tell which month changed', async () => {
    const h = await loaded();
    // An account is renamed: every month's ledger reads differently.
    h.books.renameAccount(ACC.software, 'Software & Tools', h.at(20));
    const renamed = await runQuickBooksChangeFeed(h.ctx);
    expect(renamed.monthsRepulled).toEqual(WINDOW);

    // A record deleted before we ever stored it: its month is unknown.
    h.clock.advance(DAY);
    h.books.changes.push({ entity: 'Bill', id: '777', at: h.at(3), deleted: true });
    const unknown = await runQuickBooksChangeFeed(h.ctx);
    expect(unknown.deleted).toEqual({ Bill: ['777'] });
    expect(unknown.monthsRepulled).toEqual(WINDOW);
  });

  it('asks for the full re-check when the gap is longer than Intuit’s 30 days, or the first load never ran', async () => {
    const h = await loaded();
    h.clock.advance(31 * DAY);
    const before = h.server.calls.length;
    expect(await runQuickBooksChangeFeed(h.ctx)).toMatchObject({ status: 'needs-full-recheck' });
    expect(h.server.calls.length).toBe(before);
    expect(await runQuickBooksChangeFeed(quickBooksHarness().ctx)).toMatchObject({
      status: 'needs-full-recheck',
    });
  });
});

/**
 * Intuit's change feed can't report payroll or a card payment (app review of 23 Dec 2026, item 10), so
 * the nightly sync and "Refresh now" read the last two months again whatever the feed says.
 */
describe('transactions the change feed never reports', () => {
  const RECENT = ['2026-10', '2026-11'];
  const always = { alwaysRecent: true };

  async function withHiddenTxn(type: string, accountId: string, amountCents: number) {
    const h = await loaded();
    h.books.addTxn(
      {
        id: '901',
        type,
        date: '2026-11-18',
        lines: [
          { accountId, amountCents },
          { accountId: ACC.checking, amountCents: -640_000 },
        ],
      },
      h.at(30),
    );
    const checking = async (month: string) =>
      (await h.ledger(month)).accounts
        .find((a) => a.accountId === ACC.checking)
        ?.lines.some((l) => l.txnId === '901') ?? false;
    return { ...h, checking };
  }

  it.each([
    ['PayrollCheck', ACC.payroll, 640_000],
    ['CreditCardPayment', ACC.card, -640_000],
  ])('finds a %s added today on the nightly sync', async (type, account, amount) => {
    const h = await withHiddenTxn(type, account, amount);
    const result = await runQuickBooksChangeFeed(h.ctx, always);
    expect(result.changed).toEqual({}); // the feed itself said nothing
    expect(result.monthsRepulled).toEqual(RECENT);
    expect(result.reportsChanged).toContainEqual({ report: 'GeneralLedger', month: '2026-11' });
    expect(await h.checking('2026-11')).toBe(true);
  });

  it('a sync that Intuit’s webhook started pulls only what changed', async () => {
    const h = await withHiddenTxn('PayrollCheck', ACC.payroll, 640_000);
    expect((await runQuickBooksChangeFeed(h.ctx)).monthsRepulled).toEqual([]);
    expect(await h.checking('2026-11')).toBe(false);
  });

  it('a quiet night reads two months and stores nothing new', async () => {
    const h = await loaded();
    const before = h.reportCalls().length;
    const result = await runQuickBooksChangeFeed(h.ctx, always);
    expect(h.reportCalls().slice(before)).toEqual(
      RECENT.flatMap((m) => [`GeneralLedger:${m}`, `ProfitAndLoss:${m}`, `BalanceSheet:${m}`]),
    );
    expect(result.reportsChanged).toEqual([]);
    expect(await h.versions('2026-11')).toBe(1);
  });

  it('an older month the feed did report is pulled as well, and no month twice', async () => {
    const h = await loaded();
    h.books.editTxn('224', { memo: 'August payroll' }, h.at(30));
    h.books.editTxn('330', { memo: 'October expense' }, h.at(20));
    const before = h.reportCalls().length;
    const result = await runQuickBooksChangeFeed(h.ctx, always);
    expect(result.monthsRepulled).toEqual(['2026-08', ...RECENT]);
    expect(h.reportCalls().length - before).toBe(9);
  });

  it('never asks for a month before the stored history', async () => {
    const h = await loaded();
    const key = {
      companyId: 'co_1',
      source: 'quickbooks' as const,
      job: 'first-load',
      step: 'window',
    };
    const window = await h.cursorStore.get(key);
    expect(window?.meta?.months).toContain('2026-11');
    await h.cursorStore.set(key, { ...window!, meta: { ...window!.meta, months: '2026-11' } });
    expect((await runQuickBooksChangeFeed(h.ctx, always)).monthsRepulled).toEqual(['2026-11']);
  });
});

describe('QuickBooks monthly full re-check', () => {
  it('is due once per calendar month', () => {
    const now = Date.UTC(2026, 11, 3);
    expect(isFullRecheckDue(null, now)).toBe(true);
    expect(isFullRecheckDue('2026-11-28T02:00:00.000Z', now)).toBe(true);
    expect(isFullRecheckDue('2026-12-01T02:00:00.000Z', now)).toBe(false);
  });

  it('pulls every month again, catches an edit the change feed missed, resumes after a kill', async () => {
    const h = await loaded();
    // An edit that never reached the change feed (not logged).
    const txn = h.books.txns.find((t) => t.id === '212');
    if (txn?.lines[0] && txn.lines[1]) {
      txn.lines[0].amountCents = 210_000;
      txn.lines[1].amountCents = -210_000;
    }
    expect((await runQuickBooksChangeFeed(h.ctx)).monthsRepulled).toEqual([]);

    h.clock.set(Date.UTC(2026, 11, 2, 3)); // 2 December: December is now part of the history
    let reports = 0;
    h.server.intercept((call) => {
      if (call.url.includes('/reports/') && ++reports >= 8) throw new Error('process killed');
      return null;
    });
    await expect(runQuickBooksFullRecheck(h.ctx)).rejects.toThrow('process killed');
    h.server.intercept(null);
    const before = h.server.calls.length;
    const result = await runQuickBooksFullRecheck(h.ctx);

    expect(result.months).toEqual([...WINDOW, '2026-12']);
    expect(result.resumed).toBe(true);
    // The first two months were finished before the kill; the resume starts at the third.
    const pulled = h.server.calls
      .slice(before)
      .map((c) => new URL(c.url).searchParams.get('start_date')?.slice(0, 7));
    expect([...new Set(pulled)]).toEqual([...WINDOW.slice(2), '2026-12']);
    expect((await h.ledger('2026-07')).accounts.find((a) => a.accountId === ACC.hosting)?.totalCents).toBe(
      210_000,
    );
    expect(await h.versions('2026-07')).toBe(2);

    // A second full re-check starts from the beginning again.
    const again = await runQuickBooksFullRecheck(h.ctx);
    expect(again.resumed).toBe(false);
    expect(again.reportsChanged).toEqual([]);
  });
});
