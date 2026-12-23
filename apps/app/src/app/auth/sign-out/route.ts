import { NextResponse, type NextRequest } from 'next/server';
import { logEvent } from '@/lib/audit';
import { safeNext } from '@/lib/auth/paths';
import { ENDED_PARAM } from '@/lib/auth/session-limits';
import { createClient } from '@/lib/supabase/server';

/**
 * Sign out (S3.2.4). POST only, so a link or an image can't sign someone out. The form field
 * `to=admin` returns staff to the admin sign-in page. `ended=1` is an open page left alone for an hour (SEC3.D):
 * it ends this browser's sign-in only, and the sign-in page says why and keeps where they were.
 */
export async function POST(request: NextRequest) {
  // No form body: use the defaults.
  const form = await request.formData().catch(() => new FormData());
  const ended = form.get('ended') === '1';
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    await logEvent('auth.signed_out', { actorId: data.user.id, details: ended ? { idle: true } : {} });
    await supabase.auth.signOut({ scope: ended ? 'local' : 'global' });
  }
  const to = new URL(form.get('to') === 'admin' ? '/admin/sign-in' : '/sign-in', request.url);
  if (ended) {
    to.searchParams.set(ENDED_PARAM, '1');
    const next = safeNext(form.get('next'));
    if (next) to.searchParams.set('next', next);
  }
  return NextResponse.redirect(to, { status: 303 });
}
