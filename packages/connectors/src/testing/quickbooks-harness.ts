import { createQuickBooksClient } from '../quickbooks/client';
import type { QuickBooksLoadContext } from '../quickbooks/first-load';
import { InMemoryCursorStore, InMemoryRawStore } from '../shared/memory-stores';
import type { ProgressEvent } from '../shared/stores';
import type { JsonObject } from '../shared/types';
import type { FakeBooks } from './fake-books';
import { createFakeQuickBooks, FAKE_REALM } from './fake-quickbooks';
import { PRACTICE_COMPANY_INFO, practiceBooks } from './practice-books';
import { fakeClock } from './stub-fetch';

/** 19 Nov 2026, 02:00 UTC: the night of the practice company's first load. */
export const PRACTICE_NOW = Date.UTC(2026, 10, 19, 2);

/** Everything a QuickBooks test needs: the fake books, the fake API, a client and in-memory stores. */
export function quickBooksHarness(
  options: { books?: FakeBooks; companyInfo?: JsonObject; preferences?: JsonObject } = {},
) {
  const books = options.books ?? practiceBooks();
  const clock = fakeClock(PRACTICE_NOW);
  const server = createFakeQuickBooks(books, {
    clock,
    companyInfo: options.companyInfo ?? PRACTICE_COMPANY_INFO,
    preferences: options.preferences,
  });
  const sleeps: number[] = [];
  const sleep = async (ms: number) => {
    sleeps.push(ms);
    clock.advance(ms);
  };
  let token = 'access-1';
  const refreshes: string[] = [];
  const client = createQuickBooksClient({
    getAccess: async () => ({ accessToken: token, realmId: FAKE_REALM }),
    forceRefresh: async () => {
      token = `access-${refreshes.length + 2}`;
      refreshes.push(token);
      return { accessToken: token, realmId: FAKE_REALM };
    },
    environment: 'sandbox',
    fetch: server.fetch,
    clock,
    sleep,
    maxRetries: 2,
    random: () => 1,
    requestsPerSecond: 1000,
  });
  const rawStore = new InMemoryRawStore();
  const cursorStore = new InMemoryCursorStore();
  const events: ProgressEvent[] = [];
  const ctx: QuickBooksLoadContext = {
    companyId: 'co_1',
    client,
    rawStore,
    cursorStore,
    syncRunId: 'run_1',
    clock,
    onProgress: (e) => void events.push(e),
  };
  return { books, clock, server, client, rawStore, cursorStore, events, ctx, sleeps, refreshes };
}
