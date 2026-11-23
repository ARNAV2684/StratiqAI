import { Heading, Text } from '@react-email/components';
import { EmailButton, EmailLayout, emailStyles, Signoff } from './layout';

export interface InviteProps {
  /** The one-time link to "set your password". For Supabase Auth it is a template placeholder. */
  setPasswordUrl: string;
}

export const inviteSubject = () => "You're invited to StratiqAI";

/**
 * The invite (S3.2.2, S3.5.1). Supabase Auth sends it, so it is rendered once into
 * `supabase/templates/invite.html` with Supabase's link placeholder (`pnpm email:auth-templates`).
 * It goes to founders invited by our team and to teammates invited by an owner, so it names no role.
 */
export function InviteEmail(p: InviteProps) {
  return (
    <EmailLayout
      preview="Your StratiqAI account is ready. Choose your own password to get started."
      footer="You're getting this because someone invited this address to StratiqAI. If you weren't expecting it, you can ignore it."
    >
      <Heading as="h1" style={emailStyles.heading}>
        You&apos;re invited to StratiqAI
      </Heading>
      <Text style={emailStyles.text}>
        Your StratiqAI account is ready. Choose your own password to get started. Only you will know it.
      </Text>
      <EmailButton href={p.setPasswordUrl}>Set your password</EmailButton>
      <Text style={emailStyles.muted}>
        This link works once and for 24 hours. If it has run out, open it anyway and ask for a new one on that
        page.
      </Text>
      <Signoff />
    </EmailLayout>
  );
}
