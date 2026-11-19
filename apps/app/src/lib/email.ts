import 'server-only';
import { createEmailSender, type EmailSender } from '@stratiq/email';
import { env } from '@/env';

/** The app's email adapter: the local mail catcher, or Resend once its key is set. */
export function emailSender(): EmailSender {
  const e = env();
  return createEmailSender({
    resendApiKey: e.RESEND_API_KEY,
    mailpitUrl: e.MAILPIT_URL,
    defaultFrom: e.EMAIL_FROM,
  });
}
