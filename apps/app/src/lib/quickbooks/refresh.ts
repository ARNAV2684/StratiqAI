import { decideRefresh, DEFAULT_REFRESH_POLICY } from '@stratiq/connectors/quickbooks';

/**
 * S7.3.4 · "Refresh now" for the company's QuickBooks: a sync now, at most once every 5 minutes and
 * 12 times a day, and never while one is running (the same limiter as Stripe's). The times come from the
 * company's own `sync_runs` rows, so the limit holds across servers and restarts.
 */
export interface QuickBooksRefreshDeps {
  nowMs: number;
  connected(): Promise<boolean>;
  recent(sinceIso: string): Promise<{ refreshesMs: number[]; running: boolean }>;
  start(): Promise<void>;
}

export type QuickBooksRefreshResult =
  | { status: 202; body: { started: true; remainingToday: number } }
  | { status: 409; body: { started: false; message: string } }
  | { status: 429; body: { started: false; message: string; retryAfterSeconds: number | null } };

export async function requestQuickBooksRefresh(
  deps: QuickBooksRefreshDeps,
): Promise<QuickBooksRefreshResult> {
  if (!(await deps.connected()))
    return { status: 409, body: { started: false, message: 'Connect QuickBooks first.' } };
  const recent = await deps.recent(new Date(deps.nowMs - 24 * 3600_000).toISOString());
  const decision = decideRefresh({
    previousRefreshesMs: recent.refreshesMs,
    nowMs: deps.nowMs,
    syncInProgress: recent.running,
    policy: DEFAULT_REFRESH_POLICY,
  });
  if (!decision.allowed)
    return {
      status: 429,
      body: {
        started: false,
        message: decision.message,
        retryAfterSeconds: decision.retryAfterMs === null ? null : Math.ceil(decision.retryAfterMs / 1000),
      },
    };
  await deps.start();
  return { status: 202, body: { started: true, remainingToday: decision.remainingToday } };
}
