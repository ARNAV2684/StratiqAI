import 'server-only';
import { renderEmail } from '@stratiq/email';
import { env } from '@/env';
import { logEvent } from '@/lib/audit';
import { emailSender } from '@/lib/email';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * The welcome email (S3.5.1), sent right after someone sets their password from an invite (Arnav,
 * 23 Nov 2026: "After setting a password"). The company's owner gets "what happens next"; a teammate
 * gets a shorter note. It never blocks sign-in: a failure is logged and the person lands in the app.
 */
export async function sendWelcomeEmail(userId: string, to: string | undefined): Promise<void> {
  if (!to) return;
  try {
    const admin = createAdminClient({ userId, context: await requestContext() });
    const { data: membership } = await admin
      .from('memberships')
      .select('role, company_id, company:companies(name)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    // Staff and people without a company (an invite that was cancelled meanwhile) get no welcome.
    if (!membership) return;

    const appUrl = `${env().APP_URL.replace(/\/$/, '')}/`;
    const email = await renderEmail('welcome', {
      companyName: membership.company?.name ?? '',
      isOwner: membership.role === 'owner',
      appUrl,
    });
    const result = await emailSender().send({ to, ...email, tag: 'welcome' });
    if (!result.ok) {
      console.error(`welcome: email not sent (${result.adapter}: ${result.error ?? 'unknown'})`);
      return;
    }
    await logEvent('email.welcome_sent', { actorId: userId, companyId: membership.company_id });
  } catch (error) {
    console.error(`welcome: ${error instanceof Error ? error.message : 'failed'}`);
  }
}
