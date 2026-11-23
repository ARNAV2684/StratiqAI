import { Heading, Text } from '@react-email/components';
import { EmailButton, EmailLayout, emailStyles, Signoff } from './layout';

export interface PasswordResetProps {
  /** The one-time link to "choose a new password". For Supabase Auth it is a template placeholder. */
  resetUrl: string;
}

export const passwordResetSubject = () => 'Reset your StratiqAI password';

/**
 * Forgot password (S3.2.4, S3.5.1). Supabase Auth sends it, so it is rendered once into
 * `supabase/templates/recovery.html` with Supabase's link placeholder (`pnpm email:auth-templates`).
 */
export function PasswordResetEmail(p: PasswordResetProps) {
  return (
    <EmailLayout
      preview="Choose a new password for your StratiqAI login."
      footer="You're getting this because someone asked to reset the password for this StratiqAI login."
    >
      <Heading as="h1" style={emailStyles.heading}>
        Reset your StratiqAI password
      </Heading>
      <Text style={emailStyles.text}>
        Someone asked to reset the password for this StratiqAI login. If it was you, choose a new one.
      </Text>
      <EmailButton href={p.resetUrl}>Choose a new password</EmailButton>
      <Text style={emailStyles.muted}>
        This link works once and for 24 hours. If you didn&apos;t ask for it, ignore this email: your password
        stays the same.
      </Text>
      <Signoff />
    </EmailLayout>
  );
}
