import 'server-only';
import { cookies } from 'next/headers';
import { INTRO_COOKIE, INTRO_PATH, INTRO_SEEN } from '@/lib/intro';
import { listWaitingInvites } from '@/lib/invites/waiting';
import { createClient } from '@/lib/supabase/server';
import { ACCEPT_INVITES, APP_HOME } from './paths';
import { getSession, landingPathFor } from './session';
import { owedPath, readLogin } from './two-step';

/** After any successful sign-in: where does this person belong? */
export async function landing(next: string | null, preferAdmin: boolean): Promise<string> {
  const session = await getSession();
  if (!session) {
    // Their sign-in still owes a step, such as setting up their phone (SEC3.B): that comes first.
    const signIn = `${preferAdmin ? '/admin' : ''}/sign-in`;
    const from = next ? `${signIn}?next=${encodeURIComponent(next)}` : signIn;
    return owedPath(await readLogin(await createClient()), from) ?? signIn;
  }
  // An invite is waiting: the person says yes or no to it first (SEC2.E). Staff belong to no company.
  if (!session.staffRole && (await listWaitingInvites(session.user)).length > 0) return ACCEPT_INVITES;
  const home = landingPathFor(session, preferAdmin);
  // "next" is honoured only when the person would be allowed to land in that part of the app.
  if (next && home === '/admin' && next.startsWith('/admin')) return next;
  if (next && home === APP_HOME && !next.startsWith('/admin')) return next;
  // Nova's intro (Wake and Boot) once, after the first sign-in on this browser (S2.2.5).
  if (home === APP_HOME && (await cookies()).get(INTRO_COOKIE)?.value !== INTRO_SEEN) return INTRO_PATH;
  return home;
}
