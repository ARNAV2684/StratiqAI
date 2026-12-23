import type { FetchLike, StripeAppAccess, StripeAppConfig } from '@stratiq/connectors/stripe-data';
import { stripeAppFromEnv, systemClock } from '@stratiq/connectors/stripe-data';
import {
  createServerDb,
  markStripeConnection,
  SupabaseKeyedLock,
  SupabaseCursorStore,
  SupabaseEventLedger,
  SupabaseRawStore,
  updateStripeSyncProgress,
  VaultSecretStore,
  writeStripeCleanRows,
} from '@stratiq/db/connectors';
import type { Db } from '@stratiq/db';
import { oauthStateSecret } from '../quickbooks/deps';
import type { StripeSyncDeps } from './sync';

/**
 * The real stores for a sync, from the server's environment. The jobs run inside the app's
 * `/api/inngest` route, so they see the same `.env.local` as the app: the cloud project StratiqAI
 * locally, CI's throwaway database in CI.
 */
export function serverDbFromEnv(env: NodeJS.ProcessEnv = process.env): Db {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set.');
  return createServerDb(url, key);
}

/** Where Stripe sends the founder back after approving the StratiqAI app. Must be in the app's manifest. */
export const STRIPE_APP_CALLBACK_PATH = '/api/connect/stripe/callback';

/** The Stripe App's settings for this server (ADR-0103). Null while the flag is off or a value is missing. */
export function stripeAppConfig(env: NodeJS.ProcessEnv = process.env): StripeAppConfig | null {
  const appUrl = (env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const result = stripeAppFromEnv(env, `${appUrl}${STRIPE_APP_CALLBACK_PATH}`, oauthStateSecret(env));
  return result.enabled ? result.config : null;
}

/** What a sync or the webhook needs to refresh a Stripe App connection's access token. */
export function stripeAppAccess(db: Db, env: NodeJS.ProcessEnv = process.env): StripeAppAccess | undefined {
  const config = stripeAppConfig(env);
  if (!config) return undefined;
  return {
    tokenKey: config.tokenKey,
    allowLive: config.allowLive,
    fetch: globalThis.fetch as unknown as FetchLike,
    clock: systemClock,
    lock: new SupabaseKeyedLock(db),
    // The approval is gone (uninstalled or expired): the row says so; the data already read is kept.
    onBroken: (companyId) =>
      markStripeConnection(db, companyId, { status: 'error', atIso: new Date().toISOString() }),
  };
}

export function stripeSyncDeps(db: Db, env: NodeJS.ProcessEnv = process.env): StripeSyncDeps {
  return {
    rawStore: new SupabaseRawStore(db),
    cursorStore: new SupabaseCursorStore(db),
    eventLedger: new SupabaseEventLedger(db),
    secrets: new VaultSecretStore(db),
    sink: {
      progress: (syncRunId, counts) => updateStripeSyncProgress(db, syncRunId, counts),
      writeClean: (rows, syncedAt) => writeStripeCleanRows(db, rows, syncedAt),
    },
    // The global fetch has every field the connector uses.
    fetch: globalThis.fetch as unknown as FetchLike,
    clock: systemClock,
    platformKey: env.STRIPE_PLATFORM_SECRET_KEY || undefined,
    app: stripeAppAccess(db, env),
  };
}
