import { cookies } from 'next/headers';
import { env } from '@/env';
import { activeCookie, ACTIVE_COOKIE, sessionEnded } from '@/lib/auth/session-limits';
import { crossSite, refusedCrossSite } from '@/lib/nova/request-guard';
import { createClient } from '@/lib/supabase/server';

/**
 * An open page says "they are still here" (security sprint SEC3.D). The time is the server's, never the
 * browser's. A sign-in that is over can't be brought back: it gets a 401 and the page goes to sign-in.
 */
export async function POST(request: Request): Promise<Response> {
  if (crossSite(request)) return refusedCrossSite();
  const store = await cookies();
  const now = Date.now();
  const { data } = await (await createClient()).auth.getClaims();
  if (!data || sessionEnded(data.claims, store.get(ACTIVE_COOKIE)?.value, now))
    return Response.json({ ok: false }, { status: 401 });
  store.set(activeCookie(now, env().APP_URL.startsWith('https://')));
  return new Response(null, { status: 204 });
}
