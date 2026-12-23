import type { Metadata } from 'next';
import { renderSample, templateNames, templates } from '@stratiq/email';

export const metadata: Metadata = {
  title: 'Emails · StratiqAI',
  description: "Every email StratiqAI sends, in the app's look, with example values (S3.5.1).",
};

/** Who sends each email. Invite and reset go through Supabase Auth; the rest through the app. */
const SENT_BY: Record<string, string> = {
  invite: 'Supabase Auth (template: supabase/templates/invite.html)',
  'password-reset': 'Supabase Auth (template: supabase/templates/recovery.html)',
  welcome: 'The app, after the password is set',
  'lead-alert': 'The app, when the early-access form is sent',
  'lead-thank-you': 'The app, when the early-access form is sent',
  morning: "The daily job, each morning in the company's time zone (S13.3.1)",
};

/**
 * Every email, rendered with its example values (S3.5.1). Example people only, never real ones.
 * The full list with triggers and senders is docs/runbooks/emails.md.
 */
export default async function EmailsPreviewPage() {
  const rendered = await Promise.all(
    templateNames.map(async (name) => ({ name, ...(await renderSample(name)) })),
  );
  return (
    <main className="container py-2xl">
      <header className="mb-2xl">
        <h1 className="text-2xl">Emails</h1>
        <p className="mt-2xs text-md text-muted">
          Every email StratiqAI sends, in the app&apos;s look, signed by the StratiqAI team. Example values
          only.
        </p>
      </header>
      <div className="grid gap-xl lg:grid-cols-2">
        {rendered.map((email) => (
          <section key={email.name} className="panel" aria-labelledby={`email-${email.name}`}>
            <div className="p-md">
              <h2 id={`email-${email.name}`} className="text-lg">
                {email.subject}
              </h2>
              <p className="mt-2xs text-sm text-muted">{templates[email.name].description}</p>
              <p className="mt-2xs text-xs text-muted">Sent by: {SENT_BY[email.name]}</p>
            </div>
            <iframe
              title={`Preview: ${email.subject}`}
              srcDoc={email.html}
              sandbox=""
              className="block h-[620px] w-full border-t border-rule bg-white"
            />
          </section>
        ))}
      </div>
    </main>
  );
}
