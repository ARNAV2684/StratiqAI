import { stripeTokenStore, type SecretStore } from '../shared/secret-store';
import type { FetchLike } from '../shared/types';
import { str } from '../shared/types';
import { STRIPE_CONNECT_DEAUTHORIZE_URL, type StripeConnectConfig } from './connect-oauth';
import type { StripeConnectionRecord } from './connection';

export type StripeDeauthorizeResult = { ok: true; alreadyRevoked: boolean } | { ok: false; reason: string };

/**
 * Tell Stripe to revoke our access to a connected account (S6.1.3). An account that was already
 * revoked counts as a success, so a disconnect can always be finished.
 */
export async function deauthorizeStripeAccount(input: {
  config: Pick<StripeConnectConfig, 'clientId' | 'platformKey'>;
  accountId: string;
  fetch: FetchLike;
}): Promise<StripeDeauthorizeResult> {
  const response = await input.fetch(STRIPE_CONNECT_DEAUTHORIZE_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.config.platformKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: input.config.clientId,
      stripe_user_id: input.accountId,
    }).toString(),
  });
  if (response.ok) return { ok: true, alreadyRevoked: false };
  let body: unknown;
  try {
    body = JSON.parse(await response.text());
  } catch {
    body = null;
  }
  // When access is already gone Stripe answers with "This application is not connected to stripe account …".
  if (/not connected/i.test(str(body, 'error_description') ?? '')) return { ok: true, alreadyRevoked: true };
  return {
    ok: false,
    reason: `Stripe refused to revoke access (${str(body, 'error') ?? `HTTP ${response.status}`})`,
  };
}

export interface StripeDisconnectOutcome {
  /** The updated row for the `connections` table. The company's data stays, marked "disconnected". */
  connection: StripeConnectionRecord;
  /** False when Stripe could not be reached: our side is disconnected anyway and the secret is gone. */
  revokedAtStripe: boolean;
  /** A line for the audit log. Holds no account ID. */
  audit: { action: 'stripe-data.disconnected'; companyId: string; by: string; at: string; note: string };
}

/**
 * Disconnect a company's Stripe (S6.1.3):
 * 1. revoke at Stripe (connect connections only; a pasted key is revoked by the founder in Stripe);
 * 2. delete the secret, so nothing can read the account any more;
 * 3. return the connection marked `disconnected`. Raw and cleaned rows are kept, never erased.
 * The local steps always happen, even when Stripe is unreachable: the founder asked us to stop.
 */
export async function disconnectStripe(input: {
  connection: StripeConnectionRecord;
  secrets: SecretStore;
  config?: Pick<StripeConnectConfig, 'clientId' | 'platformKey'>;
  fetch: FetchLike;
  userId: string;
  nowIso: string;
}): Promise<StripeDisconnectOutcome> {
  const tokens = stripeTokenStore(input.secrets);
  const secret = await tokens.load(input.connection.companyId);
  let revokedAtStripe = false;
  let note = 'no stored secret';
  if (secret?.kind === 'connect') {
    if (!input.config) note = 'Connect is not configured; access not revoked at Stripe';
    else {
      let result: StripeDeauthorizeResult;
      try {
        result = await deauthorizeStripeAccount({
          config: input.config,
          accountId: secret.accountId,
          fetch: input.fetch,
        });
      } catch {
        result = { ok: false, reason: 'Stripe could not be reached' };
      }
      revokedAtStripe = result.ok;
      note = result.ok
        ? result.alreadyRevoked
          ? 'already revoked at Stripe'
          : 'revoked at Stripe'
        : result.reason;
    }
  } else if (secret?.kind === 'app-oauth') {
    // Stripe documents no revoke call for app tokens: the founder uninstalls the app in Stripe, and
    // Stripe then sends account.application.deauthorized. Our copy of the tokens is deleted below.
    note = 'app tokens deleted; the founder uninstalls the StratiqAI app in Stripe to end access there';
  } else if (secret?.kind === 'direct-key') {
    note = 'pasted key deleted; the founder revokes the key in Stripe';
  }
  await tokens.clear(input.connection.companyId);
  return {
    connection: { ...input.connection, status: 'disconnected', disconnectedAt: input.nowIso },
    revokedAtStripe,
    audit: {
      action: 'stripe-data.disconnected',
      companyId: input.connection.companyId,
      by: input.userId,
      at: input.nowIso,
      note,
    },
  };
}
