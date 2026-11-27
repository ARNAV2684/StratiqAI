import { describe, expect, it } from 'vitest';
import { pullMonthlyReport, withoutGeneratedTime } from './first-load';
import type { JsonObject } from '../shared/types';
import { jsonResponse } from '../testing/stub-fetch';
import { quickBooksHarness } from '../testing/quickbooks-harness';

describe('re-pulling an unchanged report', () => {
  it('is not mistaken for a change, although Intuit stamps every report with the time it was generated', async () => {
    const h = quickBooksHarness();
    let pulls = 0;
    // Answer like Intuit: the same report, with a new Header.Time on every request.
    h.server.intercept((call) => {
      if (!call.url.includes('/reports/GeneralLedger')) return null;
      const report = h.books.generalLedger('2026-09-01', '2026-09-30') as { Header: JsonObject };
      report.Header.Time = `2026-11-19T10:00:0${++pulls}-08:00`;
      return jsonResponse(200, report);
    });

    const first = await pullMonthlyReport(h.ctx, 'GeneralLedger', '2026-09');
    const second = await pullMonthlyReport(h.ctx, 'GeneralLedger', '2026-09');
    expect(first.changed).toBe(true);
    expect(second.changed).toBe(false);
    const key = {
      companyId: 'co_1',
      source: 'quickbooks' as const,
      objectType: 'report:GeneralLedger',
      sourceId: 'Accrual:2026-09',
    };
    const history = await h.rawStore.history(key);
    expect(history).toHaveLength(1);
    // The stored copy is still the exact response, time included.
    expect((history[0]?.payload as { Header: JsonObject }).Header.Time).toBe('2026-11-19T10:00:01-08:00');

    // A real change is still a new version.
    h.books.txns = h.books.txns.filter((t) => t.id !== '311');
    expect((await pullMonthlyReport(h.ctx, 'GeneralLedger', '2026-09')).changed).toBe(true);
    expect(await h.rawStore.history(key)).toHaveLength(2);
  });

  it('removes only the generated time', () => {
    expect(withoutGeneratedTime({ Header: { Time: 't', ReportName: 'X' }, Rows: {} })).toEqual({
      Header: { ReportName: 'X' },
      Rows: {},
    });
    expect(withoutGeneratedTime({ Rows: {} })).toEqual({ Rows: {} });
  });
});
