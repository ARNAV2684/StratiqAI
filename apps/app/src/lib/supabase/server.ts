import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database, Db } from '@stratiq/db';
import { env } from '@/env';
import { auditHeaders, requestContext } from '@/lib/request-context';

/**
 * The Supabase client for the signed-in person (S3.2.1). It carries their session cookie, so every
 * query runs under row-level security as them. Make a new one per request; never share it.
 */
export async function createClient(): Promise<Db> {
  const e = env();
  const cookieStore = await cookies();
  const ctx = await requestContext();
  return createServerClient<Database>(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // A Server Component can't set cookies. The proxy refreshes the session instead.
        }
      },
    },
    global: { headers: auditHeaders(ctx) },
  });
}
