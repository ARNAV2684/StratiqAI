import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import type { Db } from './types';

/**
 * The server's own client, for code outside the app (the background jobs). It uses the secret key
 * and bypasses row-level security: never call it from anything that reaches a browser. The app has
 * its own, behind `server-only` (apps/app/src/lib/supabase/admin.ts).
 */
export function createServerDb(url: string, secretKey: string): Db {
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
