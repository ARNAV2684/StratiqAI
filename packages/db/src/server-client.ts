import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import type { Db } from './types';

/**
 * The server's own client, for code outside the app (the background jobs). It uses the secret key
 * and bypasses row-level security: never call it from anything that reaches a browser. The app has
 * its own, behind `server-only` (apps/app/src/lib/supabase/admin.ts).
 */
/** `actorId`: the person the job acts for, named in `x-sq-actor` so the audit log and the database's checks name them. */
export function createServerDb(url: string, secretKey: string, options: { actorId?: string } = {}): Db {
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(options.actorId ? { global: { headers: { 'x-sq-actor': options.actorId } } } : {}),
  });
}
