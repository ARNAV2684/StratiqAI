import { createHmac } from 'node:crypto';
import {
  quickBooksOAuthFromEnv,
  systemClock,
  type FetchLike,
  type QuickBooksOAuthConfig,
} from '@stratiq/connectors/quickbooks';
import {
  markQuickBooksConnection,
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
 * Intuit's settings from the server's environment (Arnav, 27 Nov 2026: the sandbox keys, for the live
 * connect). Null while the keys are empty.
 */
export function quickBooksOAuthConfig(env: NodeJS.ProcessEnv = process.env): QuickBooksOAuthConfig | null {
  const appUrl = (env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const result = quickBooksOAuthFromEnv(env, `${appUrl}${QUICKBOOKS_CALLBACK_PATH}`, oauthStateSecret(env));
  return result.enabled ? result.config : null;
}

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
    },
    fetch: globalThis.fetch as unknown as FetchLike,
    clock: systemClock,
    oauth,
    lock: new SupabaseKeyedLock(db),
  };
}
