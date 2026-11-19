import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database, Db } from '@stratiq/db';
import { env } from '@/env';
import { auditHeaders, type RequestContext } from '@/lib/request-context';

/**
 * The server's own Supabase client (S3.2.1). It uses the secret key and **bypasses row-level
 * security**, so it lives only here, behind `server-only`: importing this file from anything that
 * reaches the browser fails the build.
 *
 * Use it only where a person's own session can't do the job: sending an invite, storing a lead
 * from the public form, webhooks and jobs. Always check who is asking first.
 *
 * `actor` tells the audit log who the server is acting for and from where.
 */
export function createAdminClient(actor?: { userId?: string; context?: RequestContext }): Db {
  const e = env();
  return createClient<Database>(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: actor?.context
        ? auditHeaders(actor.context, actor.userId)
        : actor?.userId
          ? { 'x-sq-actor': actor.userId }
          : {},
    },
  });
}
