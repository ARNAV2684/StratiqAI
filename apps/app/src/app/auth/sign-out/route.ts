import { NextResponse, type NextRequest } from 'next/server';
import { logEvent } from '@/lib/audit';
import { createClient } from '@/lib/supabase/server';

/**
 * Sign out (S3.2.4). POST only, so a link or an image can't sign someone out. The form field
 * `to=admin` returns staff to the admin sign-in page.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    await logEvent('auth.signed_out', { actorId: data.user.id });
    await supabase.auth.signOut();
  }
  let to = '/sign-in';
  try {
    if ((await request.formData()).get('to') === 'admin') to = '/admin/sign-in';
  } catch {
    // No form body: use the default.
  }
  return NextResponse.redirect(new URL(to, request.url), { status: 303 });
}
