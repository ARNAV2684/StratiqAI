import type { Clock, FetchLike, FetchResponseLike, JsonObject } from '../shared/types';
import type { FakeBooks } from './fake-books';
import { jsonResponse, type RecordedCall } from './stub-fetch';

/**
 * A fake QuickBooks Online Accounting API inside the test process, answering from a `FakeBooks`.
 * It checks the bearer token and the realm in the path, pages the query endpoint, serves the three
 * reports and the change feed, and refuses anything but GET.
 */
export interface FakeQuickBooks {
  fetch: FetchLike;
  calls: RecordedCall[];
  nonGetCalls: RecordedCall[];
  /** The access token the server accepts. Change it to simulate an expired token. */
  validToken: string;
  intercept(hook: ((call: RecordedCall, n: number) => FetchResponseLike | null) | null): void;
}

export const FAKE_REALM = '9341453908059321';

/** Intuit's documented error bodies. */
export const authFault = () => ({
  fault: {
    error: [
      {
        message: 'message=AuthenticationFailed; errorCode=003200; statusCode=401',
        detail: 'Token expired',
        code: '3200',
      },
    ],
    type: 'AUTHENTICATION',
  },
  time: '2026-11-19T10:00:00.000-08:00',
});
export const throttleFault = () => ({
  Fault: {
    Error: [{ Message: 'message=ThrottleExceeded; errorCode=003001; statusCode=429', code: '3001' }],
    type: 'THROTTLE',
  },
  time: '2026-11-19T10:00:00.000-08:00',
});
const validationFault = (message: string) => ({
  Fault: { Error: [{ Message: message, Detail: message, code: '4000' }], type: 'ValidationFault' },
  time: '2026-11-19T10:00:00.000-08:00',
});

export function createFakeQuickBooks(
  books: FakeBooks,
  options: {
    clock: Clock;
    realmId?: string;
    token?: string;
    companyInfo?: JsonObject;
    preferences?: JsonObject;
  },
): FakeQuickBooks {
  const realm = options.realmId ?? FAKE_REALM;
  const calls: RecordedCall[] = [];
  const nonGetCalls: RecordedCall[] = [];
  let hook: ((call: RecordedCall, n: number) => FetchResponseLike | null) | null = null;
  const time = () => new Date(options.clock.now()).toISOString();
  const companyInfo: JsonObject = options.companyInfo ?? {
    CompanyName: 'Practice Company, Inc.',
    LegalName: 'Practice Company, Inc.',
    Country: 'US',
    FiscalYearStartMonth: 'January',
    CompanyStartDate: '2024-01-01',
    Id: '1',
    SyncToken: '4',
    domain: 'QBO',
    sparse: false,
    MetaData: { CreateTime: '2024-01-01T08:00:00-08:00', LastUpdatedTime: '2026-10-01T08:00:00-07:00' },
  };
  const preferences: JsonObject = options.preferences ?? {
    AccountingInfoPrefs: {
      FirstMonthOfFiscalYear: 'January',
      UseAccountNumbers: false,
      ClassTrackingPerTxn: false,
    },
    ReportPrefs: { ReportBasis: 'Accrual', CalcAgingReportFromTxnDate: false },
    CurrencyPrefs: { MultiCurrencyEnabled: false, HomeCurrency: { value: 'USD' } },
    Id: '1',
    SyncToken: '2',
    domain: 'QBO',
    sparse: false,
  };

  const server: FakeQuickBooks = {
    calls,
    nonGetCalls,
    validToken: options.token ?? 'access-1',
    intercept: (h) => {
      hook = h;
    },
    fetch: async (rawUrl, init) => {
      const call: RecordedCall = {
        url: rawUrl,
        method: init?.method ?? 'GET',
        headers: init?.headers ?? {},
        body: init?.body,
      };
      calls.push(call);
      if (call.method.toUpperCase() !== 'GET') {
        nonGetCalls.push(call);
        return jsonResponse(405, validationFault('The fake QuickBooks is read-only.'));
      }
      const intercepted = hook?.(call, calls.length);
      if (intercepted) return intercepted;
      if (call.headers.Authorization !== `Bearer ${server.validToken}`) return jsonResponse(401, authFault());

      const url = new URL(rawUrl);
      const prefix = `/v3/company/${realm}/`;
      if (!url.pathname.startsWith(prefix)) return jsonResponse(403, authFault());
      if (!url.searchParams.get('minorversion'))
        return jsonResponse(400, validationFault('minorversion is required'));
      const path = url.pathname.slice(prefix.length);

      if (path === `companyinfo/${realm}`)
        return jsonResponse(200, { CompanyInfo: companyInfo, time: time() });
      if (path === 'preferences') return jsonResponse(200, { Preferences: preferences, time: time() });

      if (path === 'query') {
        const query = url.searchParams.get('query') ?? '';
        const match = /^SELECT \* FROM (\w+)(?: WHERE (.+?))? STARTPOSITION (\d+) MAXRESULTS (\d+)$/.exec(
          query,
        );
        if (!match) return jsonResponse(400, validationFault(`QueryParserError: ${query}`));
        const [, entity = '', where, startText = '1', maxText = '100'] = match;
        let rows = books.entities(entity);
        const since = /TxnDate >= '(\d{4}-\d{2}-\d{2})'/.exec(where ?? '')?.[1];
        if (since) rows = rows.filter((r) => typeof r.TxnDate === 'string' && r.TxnDate >= since);
        const start = Number(startText);
        const page = rows.slice(start - 1, start - 1 + Number(maxText));
        return jsonResponse(200, {
          QueryResponse:
            page.length > 0 ? { [entity]: page, startPosition: start, maxResults: page.length } : {},
          time: time(),
        });
      }

      const report = /^reports\/(\w+)$/.exec(path)?.[1];
      if (report) {
        const start = url.searchParams.get('start_date') ?? '';
        const end = url.searchParams.get('end_date') ?? '';
        const basis = url.searchParams.get('accounting_method') ?? 'Accrual';
        if (!start || !end) return jsonResponse(400, validationFault('start_date and end_date are required'));
        if (report === 'GeneralLedger') return jsonResponse(200, books.generalLedger(start, end, basis));
        if (report === 'ProfitAndLoss') return jsonResponse(200, books.profitAndLoss(start, end, basis));
        if (report === 'BalanceSheet') return jsonResponse(200, books.balanceSheet(start, end, basis));
        return jsonResponse(400, validationFault(`Unknown report ${report}`));
      }

      if (path === 'cdc') {
        const entities = (url.searchParams.get('entities') ?? '').split(',');
        const since = url.searchParams.get('changedSince') ?? '';
        if (!Number.isFinite(Date.parse(since)))
          return jsonResponse(400, validationFault('changedSince is required'));
        return jsonResponse(200, books.cdc(entities, since, time()));
      }
      return jsonResponse(404, validationFault(`Unsupported path ${path}`));
    },
  };
  return server;
}
