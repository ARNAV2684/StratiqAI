import { describe, expect, it } from 'vitest';
import { createQuickBooksClient, QuickBooksApiError, QUICKBOOKS_API_HOSTS } from './client';
import { checkQuickBooksSettings } from './settings';
import { FAKE_REALM, throttleFault } from '../testing/fake-quickbooks';
import { quickBooksHarness } from '../testing/quickbooks-harness';
import { fakeClock, jsonResponse, stubFetch } from '../testing/stub-fetch';

describe('QuickBooks client', () => {
  it('is read-only: every method but GET throws before anything is sent', async () => {
    const h = quickBooksHarness();
    for (const method of ['POST', 'DELETE', 'PUT'])
      await expect(h.client.request(method, 'invoice')).rejects.toThrow(/read-only/);
    expect(h.server.calls).toHaveLength(0);
  });

  it('uses the sandbox or production host, the realm in the path, a bearer token and the minor version', async () => {
    for (const environment of ['sandbox', 'production'] as const) {
      const { fetch, calls } = stubFetch(() => jsonResponse(200, { Preferences: {} }));
      const client = createQuickBooksClient({
        getAccess: async () => ({ accessToken: 'access-1', realmId: FAKE_REALM }),
        environment,
        fetch,
        clock: fakeClock(0),
        sleep: async () => {},
      });
      await client.get('preferences');
      expect(calls[0]?.url).toBe(
        `${QUICKBOOKS_API_HOSTS[environment]}/v3/company/${FAKE_REALM}/preferences?minorversion=75`,
      );
      expect(calls[0]?.headers).toEqual({ Authorization: 'Bearer access-1', Accept: 'application/json' });
      expect(calls[0]?.method).toBe('GET');
    }
    expect(QUICKBOOKS_API_HOSTS.sandbox).toBe('https://sandbox-quickbooks.api.intuit.com');
    expect(QUICKBOOKS_API_HOSTS.production).toBe('https://quickbooks.api.intuit.com');
  });

  it('pages the query endpoint by position', async () => {
    const h = quickBooksHarness();
    const first = await h.client.query('Account', { maxResults: 10 });
    expect(first).toMatchObject({ startPosition: 1, mayHaveMore: true });
    expect(first.rows).toHaveLength(10);
    const second = await h.client.query('Account', { startPosition: 11, maxResults: 10 });
    expect(second.rows).toHaveLength(6);
    expect(second.mayHaveMore).toBe(false);
    expect(new URL(h.server.calls[1]?.url ?? '').searchParams.get('query')).toBe(
      'SELECT * FROM Account STARTPOSITION 11 MAXRESULTS 10',
    );
    await expect(h.client.query('Account; DROP')).rejects.toThrow(/letters only/);
  });

  it('retries a throttled request (429) with backoff, then succeeds', async () => {
    const h = quickBooksHarness();
    h.server.intercept((_c, n) => (n <= 2 ? jsonResponse(429, throttleFault()) : null));
    const body = await h.client.get('preferences');
    expect(body).toHaveProperty('Preferences');
    expect(h.server.calls).toHaveLength(3);
    expect(h.sleeps.filter((ms) => ms >= 1000)).toEqual([1000, 2000]);
  });

  it('gives up on a throttle that does not clear, with a typed error', async () => {
    const h = quickBooksHarness();
    h.server.intercept(() => jsonResponse(429, throttleFault(), { intuit_tid: 'tid-123' }));
    const error = await h.client.get('preferences').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(QuickBooksApiError);
    expect(error).toMatchObject({
      status: 429,
      isThrottle: true,
      faultType: 'THROTTLE',
      code: '3001',
      intuitTid: 'tid-123',
    });
    expect(h.server.calls).toHaveLength(3); // the first try and two retries
  });

  it('refreshes the token once after a 401 and tries again', async () => {
    const h = quickBooksHarness();
    h.server.validToken = 'access-2'; // the stored access token died early
    const body = await h.client.get('preferences');
    expect(body).toHaveProperty('Preferences');
    expect(h.refreshes).toEqual(['access-2']);
    expect(h.server.calls.map((c) => c.headers.Authorization)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ]);
  });

  it('reports an auth failure without the realm ID or the token in the message', async () => {
    const h = quickBooksHarness();
    h.server.validToken = 'something-else-entirely';
    const error = await h.client.get('companyinfo/{realmId}').catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 401, isAuthFailure: true, faultType: 'AUTHENTICATION' });
    expect((error as Error).message).not.toContain(FAKE_REALM);
    expect((error as Error).message).not.toContain('access-');
  });
});

describe('QuickBooks settings check', () => {
  const info = {
    CompanyInfo: {
      CompanyName: 'Acme',
      Country: 'US',
      FiscalYearStartMonth: 'January',
      CompanyStartDate: '2023-04-01',
    },
  };
  const prefs = (basis: string, currency: string, multi: boolean) => ({
    Preferences: {
      ReportPrefs: { ReportBasis: basis },
      CurrencyPrefs: { MultiCurrencyEnabled: multi, HomeCurrency: { value: currency } },
      AccountingInfoPrefs: { FirstMonthOfFiscalYear: 'January' },
    },
  });

  it('reads the basis, home currency, fiscal-year start and start date; a matching company has no mismatch', () => {
    const check = checkQuickBooksSettings({
      companyId: 'co_1',
      companyInfo: info,
      preferences: prefs('Accrual', 'USD', false),
      expected: { basis: 'Accrual', fiscalYearStartMonth: 1 },
    });
    expect(check.settings).toEqual({
      companyName: 'Acme',
      country: 'US',
      reportBasis: 'Accrual',
      homeCurrency: 'USD',
      multiCurrencyEnabled: false,
      fiscalYearStartMonth: 1,
      companyStartDate: '2023-04-01',
    });
    expect(check.mismatches).toEqual([]);
    expect(check.items).toEqual([]);
  });

  it('flags a non-USD home currency, multi-currency, a different basis and a different fiscal year', () => {
    const check = checkQuickBooksSettings({
      companyId: 'co_1',
      companyInfo: { CompanyInfo: { ...info.CompanyInfo, FiscalYearStartMonth: 'April' } },
      preferences: prefs('Cash', 'INR', true),
      expected: { basis: 'Accrual', fiscalYearStartMonth: 1 },
    });
    expect(check.mismatches.map((m) => [m.setting, m.expected, m.found])).toEqual([
      ['home-currency', 'USD', 'INR'],
      ['multi-currency', 'off', 'on'],
      ['accounting-basis', 'Accrual', 'Cash'],
      ['fiscal-year-start', 'January', 'April'],
    ]);
    expect(check.items).toHaveLength(4);
    expect(check.items[0]).toMatchObject({
      severity: 'Medium',
      code: 'settings-mismatch',
      dedupeKey: 'co_1:quickbooks:settings-mismatch:home-currency',
    });
    expect(new Set(check.items.map((i) => i.dedupeKey)).size).toBe(4);
  });
});
