import { renderEmail } from './templates/index';

/**
 * Supabase Auth sends the invite and password-reset emails itself, from its own HTML templates
 * (`supabase/templates/*.html`, wired in `supabase/config.toml`, and pasted into the cloud project's
 * Auth settings). Those files are generated from our React Email templates (S3.5.2), so all five
 * emails share one frame. Run `pnpm email:auth-templates` after changing a template; a test fails
 * if the files on disk no longer match.
 *
 * Supabase fills the `{{ … }}` placeholders when it sends. Each link goes to the app's /auth/confirm
 * page with a one-time token, so the session is created on the server (ADR-0060).
 */
const link = (type: 'invite' | 'recovery', next: string) =>
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=${type}&next=${next}`;

export const AUTH_TEMPLATE_FILES = {
  invite: 'invite.html',
  recovery: 'recovery.html',
} as const;

export async function renderAuthTemplates(): Promise<Record<keyof typeof AUTH_TEMPLATE_FILES, string>> {
  const [invite, recovery] = await Promise.all([
    renderEmail('invite', { setPasswordUrl: link('invite', '/set-password') }),
    renderEmail('password-reset', { resetUrl: link('recovery', '/reset-password') }),
  ]);
  return { invite: invite.html, recovery: recovery.html };
}
