import { decideRefresh, DEFAULT_REFRESH_POLICY, type RefreshDecision } from '@stratiq/connectors/stripe-data';

/**
 * S6.3.3 · "Refresh now" for the company's Stripe data: a sync now, at most once every 5 minutes and
 * 12 times a day, and never while one is running (`decideRefresh`). The times come from the
 * company's own `sync_runs` rows, so the limit holds across servers and restarts.
 */
export interface StripeRefreshDeps {
  nowMs: number;
  /** Is there a working Stripe connection? */
  connected(): Promise<boolean>;
  /** When "Refresh now" syncs started in the last day, and whether a sync runs now. */
  recent(sinceIso: string): Promise<{ refreshesMs: number[]; running: boolean }>;
  start(): Promise<void>;
}

export type StripeRefreshResult =
  | { status: 202; body: { started: true; remainingToday: number } }
  | { status: 409; body: { started: false; message: string } }
  | { status: 429; body: { started: false; message: string; retryAfterSeconds: number | null } };

export async function requestStripeRefresh(deps: StripeRefreshDeps): Promise<StripeRefreshResult> {
  if (!(await deps.connected()))
    return { status: 409, body: { started: false, message: 'Connect Stripe first.' } };
  const recent = await deps.recent(new Date(deps.nowMs - 24 * 3600_000).toISOString());
  const decision: RefreshDecision = decideRefresh({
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
