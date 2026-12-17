import { createHmac } from 'node:crypto';
import {
  quickBooksConfigFor,
  quickBooksOAuthSettingsFromEnv,
  systemClock,
  type FetchLike,
  type QuickBooksEnvironment,
  type QuickBooksOAuthConfig,
  type QuickBooksOAuthSettings,
} from '@stratiq/connectors/quickbooks';
import {
  markQuickBooksConnection,
  retireQuickBooksCleanRows,
  setQuickBooksApprovalExpiry,
  SupabaseCursorStore,
  SupabaseKeyedLock,
  SupabaseRawStore,
  updateQuickBooksSyncProgress,
  VaultSecretStore,
  writeQuickBooksCleanRows,
} from '@stratiq/db/connectors';
import type { Db } from '@stratiq/db';
import type { QuickBooksSyncDeps } from './sync';

/** Where Intuit sends the founder back. It must be registered on the Intuit app (docs/runbooks/quickbooks.md). */
export const QUICKBOOKS_CALLBACK_PATH = '/api/connect/quickbooks/callback';

/**
 * The secret that signs the OAuth `state` (ADR-0071). `OAUTH_STATE_SECRET` when set; otherwise one
 * derived from the server's Supabase secret key, so no new secret is needed to start. It never leaves
 * the server.
 */
export function oauthStateSecret(env: NodeJS.ProcessEnv = process.env): string {
  if (env.OAUTH_STATE_SECRET) return env.OAUTH_STATE_SECRET;
  if (!env.SUPABASE_SECRET_KEY) throw new Error('OAUTH_STATE_SECRET or SUPABASE_SECRET_KEY must be set.');
  return createHmac('sha256', env.SUPABASE_SECRET_KEY).update('stratiqai-oauth-state-v1').digest('hex');
}

/**
 * Both Intuit key pairs from the server's environment (ADR-0108): the development keys for Intuit's
 * sandbox companies, and the production keys for real ones, on only while
 * `INTUIT_ALLOW_PRODUCTION=true` (Arnav, 17 Dec 2026).
 */
export function quickBooksOAuthSettings(env: NodeJS.ProcessEnv = process.env): QuickBooksOAuthSettings {
  const appUrl = (env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  return quickBooksOAuthSettingsFromEnv(env, `${appUrl}${QUICKBOOKS_CALLBACK_PATH}`, oauthStateSecret(env));
}

/**
 * One environment's settings: a connection's own (`environment`), or by default the one "Connect to
 * QuickBooks" uses. Null while that environment is off.
 */
export function quickBooksOAuthConfig(
  env: NodeJS.ProcessEnv = process.env,
  environment?: QuickBooksEnvironment,
): QuickBooksOAuthConfig | null {
  const result = quickBooksConfigFor(quickBooksOAuthSettings(env), environment);
  return result.enabled ? result.config : null;
}

/** A connection's environment, from its row (anything but "production" is Intuit's sandbox). */
export const quickBooksEnvironmentOf = (row: { environment: string | null }): QuickBooksEnvironment =>
  row.environment === 'production' ? 'production' : 'sandbox';

export function quickBooksSyncDeps(db: Db, oauth: QuickBooksOAuthConfig): QuickBooksSyncDeps {
  return {
    rawStore: new SupabaseRawStore(db),
    cursorStore: new SupabaseCursorStore(db),
    secrets: new VaultSecretStore(db),
    sink: {
      progress: (syncRunId, counts) => updateQuickBooksSyncProgress(db, syncRunId, counts),
      writeClean: (companyId, rows, months, syncedAt) =>
        writeQuickBooksCleanRows(db, { companyId, rows, months, syncedAt }),
      approvalExpires: (companyId, iso) => setQuickBooksApprovalExpiry(db, companyId, iso),
      broken: (companyId) =>
        markQuickBooksConnection(db, companyId, { status: 'error', atIso: new Date().toISOString() }),
      retireClean: (companyId, atIso) => retireQuickBooksCleanRows(db, { companyId, atIso }),
    },
    fetch: globalThis.fetch as unknown as FetchLike,
    clock: systemClock,
    oauth,
    lock: new SupabaseKeyedLock(db),
  };
}
