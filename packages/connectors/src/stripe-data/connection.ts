import { createHash } from 'node:crypto';
import {
  connectionSecretRef,
  stripeTokenStore,
  type SecretStore,
  type StripeConnectionSecret,
} from '../shared/secret-store';
import type { StripeCallbackResult } from './connect-oauth';
import type { StripeCredentials } from './credentials';

/**
 * What the `connections` table may hold for a Stripe data connection (S6.1.2). It carries no secret:
 * the account ID or key sits in the secret store under `tokenRef`.
 */
export interface StripeConnectionRecord {
  companyId: string;
  source: 'stripe';
  status: 'connected' | 'disconnected' | 'broken';
  method: 'connect' | 'direct-key';
  scopes: string[];
  /** Where the secret is. Never the secret. */
  tokenRef: string;
  /**
   * SHA-256 of the connected account ID. Lets the webhook route find the company for an incoming
   * event (`event.account`) without the account ID ever being stored outside the secret store.
   */
  externalAccountHash: string | null;
  livemode: boolean;
  connectedBy: string;
  connectedAt: string;
  disconnectedAt: string | null;
}

/** The lookup key for `StripeConnectionRecord.externalAccountHash`. */
export function hashStripeAccountId(accountId: string): string {
  return createHash('sha256').update(`stripe-account:${accountId}`).digest('hex');
}

/**
 * After a good callback: put the account ID into the secret store and return the row for the
 * `connections` table. The row is safe to store, log and send to the admin console.
 */
export async function saveStripeConnection(input: {
  callback: Extract<StripeCallbackResult, { ok: true }>;
  secrets: SecretStore;
  nowIso: string;
}): Promise<StripeConnectionRecord> {
  const { companyId, userId } = input.callback.state;
  await stripeTokenStore(input.secrets).save(companyId, {
    kind: 'connect',
    accountId: input.callback.accountId,
  });
  return {
    companyId,
    source: 'stripe',
    status: 'connected',
    method: 'connect',
    scopes: [input.callback.scope],
    tokenRef: connectionSecretRef(companyId, 'stripe'),
    externalAccountHash: hashStripeAccountId(input.callback.accountId),
    livemode: input.callback.livemode,
    connectedBy: userId,
    connectedAt: input.nowIso,
    disconnectedAt: null,
  };
}

/** The pasted-key fallback and the practice sandbox: same shape, the key in the secret store. */
export async function saveStripeDirectKeyConnection(input: {
  companyId: string;
  userId: string;
  key: string;
  secrets: SecretStore;
  nowIso: string;
}): Promise<StripeConnectionRecord> {
  await stripeTokenStore(input.secrets).save(input.companyId, { kind: 'direct-key', key: input.key });
  return {
    companyId: input.companyId,
    source: 'stripe',
    status: 'connected',
    method: 'direct-key',
    scopes: ['read_only'],
    tokenRef: connectionSecretRef(input.companyId, 'stripe'),
    externalAccountHash: null,
    livemode: false,
    connectedBy: input.userId,
    connectedAt: input.nowIso,
    disconnectedAt: null,
  };
}

/** Build the credentials for a sync from what the secret store holds. Null when not connected. */
export async function loadStripeCredentials(input: {
  companyId: string;
  secrets: SecretStore;
  /** The platform key from the server environment. Needed for `connect` connections only. */
  platformKey?: string;
}): Promise<StripeCredentials | null> {
  const secret: StripeConnectionSecret | null = await stripeTokenStore(input.secrets).load(input.companyId);
  if (!secret) return null;
  if (secret.kind === 'direct-key') return { kind: 'direct-key', key: secret.key };
  if (!input.platformKey) throw new Error('A connect connection needs the platform key.');
  return { kind: 'connect', platformKey: input.platformKey, accountId: secret.accountId };
}
