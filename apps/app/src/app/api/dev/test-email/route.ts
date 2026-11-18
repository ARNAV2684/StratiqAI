import { createEmailSender } from '@stratiq/email';
import { env } from '@/env';

/**
 * Local development only (S1.3.1): sends one test email through the app's email adapter.
 * With no Resend key it lands in the mail catcher at http://127.0.0.1:54324.
 * Refuses to run when a real email provider is configured.
 */
export async function POST() {
  const e = env();
  if (e.RESEND_API_KEY || process.env.NODE_ENV === 'production') {
    return Response.json(
      { error: 'the test email route only works with the local mail catcher' },
      { status: 403 },
    );
  }
  const sender = createEmailSender({ mailpitUrl: e.MAILPIT_URL, defaultFrom: e.EMAIL_FROM });
  const result = await sender.send({
    to: e.TEAM_INBOX,
    subject: 'StratiqAI test email',
    html: '<p>This is a test email from the StratiqAI local app. If you can read it, app emails are wired.</p>',
    text: 'This is a test email from the StratiqAI local app.',
    tag: 'test',
  });
  return Response.json(result, { status: result.ok ? 200 : 502 });
}
