import {
  buildQuickBooksAuthorizeUrl,
  handleQuickBooksCallback,
  hashRealmId,
  saveQuickBooksConnection,
  type Clock,
  type FetchLike,
  type QuickBooksConnectionRecord,
  type QuickBooksEnvironment,
  type QuickBooksOAuthConfig,
  type SecretStore,
} from '@stratiq/connectors/quickbooks';

/**
 * S7.1.1 · "Connect to QuickBooks", start and finish. Kept apart from the routes so it can be tested
 * without a server. The routes add the session, the cookie and the redirects.
 *
 * Start: a signed, expiring `state` (company, person, a nonce also kept in an httpOnly cookie), then
 * Intuit's sign-in page. Finish: the `state` is checked (and its nonce against the cookie, so the
 * callback only works in the browser that started it), it must name the signed-in person's company,
 * the code is swapped for tokens, and the tokens and the company ID (realm) go to the secret store.
 * The `connections` row gets only a fingerprint of the realm (ADR-0071).
 */
/** The httpOnly cookie that ties the callback to the browser that started the connect. */
export const NONCE_COOKIE = 'stratiq-qb-connect';

export function startQuickBooksConnect(input: {
  config: QuickBooksOAuthConfig;
  companyId: string;
  userId: string;
  nonce: string;
  clock: Clock;
}): string {
  return buildQuickBooksAuthorizeUrl({ ...input }).url;
}

export type FinishResult =
  | { ok: true; record: QuickBooksConnectionRecord; realmHash: string }
  | { ok: false; code: 'cancelled' | 'invalid-state' | 'failed' | 'wrong-company'; reason: string };

export async function finishQuickBooksConnect(input: {
  config: QuickBooksOAuthConfig;
  /** The settings for the environment the state names (ADR-0108); null when that one is off. */
  configFor?: (environment: QuickBooksEnvironment) => QuickBooksOAuthConfig | null;
  query: { code?: string | null; state?: string | null; realmId?: string | null; error?: string | null };
  nonce: string | undefined;
  /** The signed-in person's company and ID. */
  companyId: string;
  userId: string;
  secrets: SecretStore;
  fetch: FetchLike;
  clock: Clock;
}): Promise<FinishResult> {
  const result = await handleQuickBooksCallback({
    config: input.config,
    configFor: input.configFor,
    query: input.query,
    expectedNonce: input.nonce,
    fetch: input.fetch,
    clock: input.clock,
  });
  if (!result.ok) return result;
  if (result.state.companyId !== input.companyId || result.state.userId !== input.userId)
    return {
      ok: false,
      code: 'wrong-company',
      reason: 'this connection was started for another company or person',
    };
  const record = await saveQuickBooksConnection({
    callback: result,
    secrets: input.secrets,
    environment: result.environment,
    nowIso: new Date(input.clock.now()).toISOString(),
  });
  return { ok: true, record, realmHash: hashRealmId(result.secret.realmId) };
}
