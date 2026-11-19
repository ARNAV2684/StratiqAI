import { createHash } from 'node:crypto';
import { connectionSecretRef, quickBooksTokenStore, type SecretStore } from '../shared/secret-store';
import type { FetchLike } from '../shared/types';
import {
  INTUIT_ACCOUNTING_SCOPE,
  revokeQuickBooksToken,
  type QuickBooksCallbackResult,
  type QuickBooksEnvironment,
  type QuickBooksOAuthConfig,
} from './oauth';

/**
 * What the `connections` table may hold for a QuickBooks connection (S7.1.2). No token and no company
 * ID (realm): those sit in the secret store under `tokenRef`.
 */
export interface QuickBooksConnectionRecord {
  companyId: string;
  source: 'quickbooks';
  status: 'connected' | 'disconnected' | 'broken';
  scopes: string[];
  tokenRef: string;
  /** SHA-256 of the realm ID, so the webhook route can find the company for a notification. */
  externalAccountHash: string;
  environment: QuickBooksEnvironment;
  /** When the sign-in approval lapses if it is never refreshed (ISO). Drives the early warning. */
  refreshTokenExpiresAt: string;
  connectedBy: string;
  connectedAt: string;
  disconnectedAt: string | null;
}

export function hashRealmId(realmId: string): string {
  return createHash('sha256').update(`quickbooks-realm:${realmId}`).digest('hex');
}

/** After a good callback: tokens and realm ID into the secret store; a secret-free row comes back. */
export async function saveQuickBooksConnection(input: {
  callback: Extract<QuickBooksCallbackResult, { ok: true }>;
  secrets: SecretStore;
  environment: QuickBooksEnvironment;
  nowIso: string;
}): Promise<QuickBooksConnectionRecord> {
  const { companyId, userId } = input.callback.state;
  await quickBooksTokenStore(input.secrets).save(companyId, input.callback.secret);
  return {
    companyId,
    source: 'quickbooks',
    status: 'connected',
    scopes: [INTUIT_ACCOUNTING_SCOPE],
    tokenRef: connectionSecretRef(companyId, 'quickbooks'),
    externalAccountHash: hashRealmId(input.callback.secret.realmId),
    environment: input.environment,
    refreshTokenExpiresAt: new Date(input.callback.secret.refreshTokenExpiresAt * 1000).toISOString(),
    connectedBy: userId,
    connectedAt: input.nowIso,
    disconnectedAt: null,
  };
}

export interface QuickBooksDisconnectOutcome {
  connection: QuickBooksConnectionRecord;
  revokedAtIntuit: boolean;
  audit: { action: 'quickbooks.disconnected'; companyId: string; by: string; at: string; note: string };
}

/**
 * Disconnect (S7.1.4): revoke at Intuit, delete the tokens, return the connection marked
 * `disconnected`. The data stays, marked. Our side always disconnects, even when Intuit is unreachable.
 */
export async function disconnectQuickBooks(input: {
  connection: QuickBooksConnectionRecord;
  secrets: SecretStore;
  config: Pick<QuickBooksOAuthConfig, 'clientId' | 'clientSecret'>;
  fetch: FetchLike;
  userId: string;
  nowIso: string;
}): Promise<QuickBooksDisconnectOutcome> {
  const tokens = quickBooksTokenStore(input.secrets);
  const secret = await tokens.load(input.connection.companyId);
  let revokedAtIntuit = false;
  let note = 'no stored tokens';
  if (secret) {
    try {
      const result = await revokeQuickBooksToken({
        config: input.config,
        refreshToken: secret.refreshToken,
        fetch: input.fetch,
      });
      revokedAtIntuit = result.ok;
      note = result.ok
        ? result.alreadyRevoked
          ? 'already revoked at Intuit'
          : 'revoked at Intuit'
        : result.reason;
    } catch {
      note = 'Intuit could not be reached; access not revoked at Intuit';
    }
  }
  await tokens.clear(input.connection.companyId);
  return {
    connection: { ...input.connection, status: 'disconnected', disconnectedAt: input.nowIso },
    revokedAtIntuit,
    audit: {
      action: 'quickbooks.disconnected',
      companyId: input.connection.companyId,
      by: input.userId,
      at: input.nowIso,
      note,
    },
  };
}
