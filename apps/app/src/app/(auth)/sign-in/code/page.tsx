import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EnterCode } from '@/components/two-step/enter-code';
import { safeNext } from '@/lib/auth/paths';
import { landingPathFor, getSession } from '@/lib/auth/session';
import { readLogin } from '@/lib/auth/two-step';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Enter your code · StratiqAI' };

/** The second step at sign-in (SEC3.A). Only someone whose password was just accepted has anything to do here. */
export default async function CodePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; area?: string | string[] }>;
}) {
  const { next, area } = await searchParams;
  const admin = area === 'admin';
  const session = await getSession();
  if (session) redirect(landingPathFor(session, admin));
  if (!(await readLogin(await createClient()))) redirect(admin ? '/admin/sign-in' : '/sign-in');
  return <EnterCode next={safeNext(next)} admin={admin} />;
}
