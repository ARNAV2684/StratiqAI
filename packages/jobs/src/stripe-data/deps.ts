import type { FetchLike } from '@stratiq/connectors/stripe-data';
import { systemClock } from '@stratiq/connectors/stripe-data';
import {
  createServerDb,
  SupabaseCursorStore,
  SupabaseEventLedger,
  SupabaseRawStore,
  updateStripeSyncProgress,
  VaultSecretStore,
  writeStripeCleanRows,
} from '@stratiq/db/connectors';
import type { Db } from '@stratiq/db';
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
  };
}
