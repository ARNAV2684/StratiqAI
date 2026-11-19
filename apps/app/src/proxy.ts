import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { areaOf, signInPathFor } from '@/lib/auth/paths';

/**
 * The proxy (Next.js 16's name for middleware) does two things on every page request (S3.2.5):
 *
 *   1. Keeps the Supabase session fresh, and passes the refreshed cookies on to the page.
 *   2. A fast first check: a signed-out visitor asking for the app, onboarding or the admin
 *      console is sent to the right sign-in page.
 *
 * It is not the security boundary. Roles and memberships are checked on the server in each layout
 * (`lib/auth/session.ts`), and row-level security guards the data itself.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response; // The app refuses to start without these; nothing to do here.

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Reads and, when needed, refreshes the session. Don't put code between this and the client above.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  if (!signedIn && areaOf(pathname) !== 'public') {
    const target = request.nextUrl.clone();
    const [path, query] = signInPathFor(pathname, search).split('?');
    target.pathname = path ?? '/sign-in';
    target.search = query ? `?${query}` : '';
    const redirect = NextResponse.redirect(target);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except static files and the routes that never carry a person's session.
    '/((?!_next/static|_next/image|favicon.ico|api/webhooks|api/inngest|api/leads|api/ping|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)',
  ],
};
