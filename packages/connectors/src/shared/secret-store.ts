import type { Source } from './types';

/**
 * The secret store (ADR-0021). The only place a connection token or a connected account ID may live.
 * The database lane implements it over Supabase Vault; tests use `InMemorySecretStore`.
 *
 * Rule (S6.1.2, S7.1.2): what goes in here never goes into a log, a URL, an error message, a cleaned
 * table or the browser. Tables hold only the reference (`tokenRef`), never the value.
 */
export interface SecretStore {
  /** Create or replace the secret stored under `ref`. */
  put(ref: string, value: string): Promise<void>;
  /** The secret, or null when there is none. */
  get(ref: string): Promise<string | null>;
  /** Remove the secret. Removing a missing secret is not an error. */
  delete(ref: string): Promise<void>;
}

/** The reference a connection row keeps instead of the secret itself. */
export function connectionSecretRef(companyId: string, source: Source): string {
  return `connection/${source}/${companyId}`;
}

/** What is kept for a Stripe data connection. */
export type StripeConnectionSecret =
  /** One-click: only the connected account ID. The platform key stays in the server environment. */
  | { kind: 'connect'; accountId: string }
  /** Pasted restricted key (fallback) or the practice sandbox. */
  | { kind: 'direct-key'; key: string }
  /** One-click through the StratiqAI Stripe App (ADR-0103): rotating OAuth tokens. */
  | StripeAppSecret;

/** What a Stripe App connection keeps. The refresh token is replaced on every refresh. */
export interface StripeAppSecret {
  kind: 'app-oauth';
  accountId: string;
  accessToken: string;
  /** Seconds since 1970. */
  accessTokenExpiresAt: number;
  refreshToken: string;
  /** Seconds since 1970. */
  refreshTokenExpiresAt: number;
  /** True for a founder's live Stripe; only possible with STRIPE_APP_ALLOW_LIVE=true (17 Dec 2026). */
  livemode: boolean;
}

/** What is kept for a QuickBooks connection. */
export interface QuickBooksConnectionSecret {
  realmId: string;
  accessToken: string;
  /** Seconds since 1970. */
  accessTokenExpiresAt: number;
  refreshToken: string;
  /** Seconds since 1970. */
  refreshTokenExpiresAt: number;
}

/** A typed view over a `SecretStore` for one kind of connection secret (the "token store"). */
export interface TokenStore<T> {
  save(companyId: string, secret: T): Promise<void>;
  load(companyId: string): Promise<T | null>;
  clear(companyId: string): Promise<void>;
}

export function tokenStore<T>(secrets: SecretStore, source: Source): TokenStore<T> {
  return {
    save: (companyId, secret) => secrets.put(connectionSecretRef(companyId, source), JSON.stringify(secret)),
    load: async (companyId) => {
      const raw = await secrets.get(connectionSecretRef(companyId, source));
      return raw === null ? null : (JSON.parse(raw) as T);
    },
    clear: (companyId) => secrets.delete(connectionSecretRef(companyId, source)),
  };
}

export const stripeTokenStore = (secrets: SecretStore): TokenStore<StripeConnectionSecret> =>
  tokenStore<StripeConnectionSecret>(secrets, 'stripe');
export const quickBooksTokenStore = (secrets: SecretStore): TokenStore<QuickBooksConnectionSecret> =>
  tokenStore<QuickBooksConnectionSecret>(secrets, 'quickbooks');

/** For tests and local scripts only. Nothing is encrypted and nothing survives the process. */
export class InMemorySecretStore implements SecretStore {
  private readonly values = new Map<string, string>();
  async put(ref: string, value: string): Promise<void> {
    this.values.set(ref, value);
  }
  async get(ref: string): Promise<string | null> {
    return this.values.get(ref) ?? null;
  }
  async delete(ref: string): Promise<void> {
    this.values.delete(ref);
  }
  /** Test helper: how many secrets are held. */
  get size(): number {
    return this.values.size;
  }
}
