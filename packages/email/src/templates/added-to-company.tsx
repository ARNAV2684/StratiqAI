import { Heading, Text } from '@react-email/components';
import { EmailButton, EmailLayout, emailStyles, Signoff } from './layout';

export interface AddedToCompanyProps {
  companyName: string;
  /** The role they are invited as, in words: "Advisor (CFO)", "Member", "Viewer". */
  roleLabel: string;
  /** Where the button goes: the app's "accept invites" page, which asks them to sign in first. */
  acceptUrl: string;
}

export const addedToCompanySubject = (p: Pick<AddedToCompanyProps, 'companyName'>) =>
  p.companyName
    ? `You're invited to ${p.companyName} on StratiqAI`
    : "You're invited to a company on StratiqAI";

/**
 * To someone who already has a StratiqAI login and is invited to another company (security sprint SEC2.E,
 * ADR-0106): a fractional CFO invited by a client's owner, say. Nothing happens until they sign in and
 * accept; the link carries no token, so a forwarded email opens nothing.
 */
export function AddedToCompanyEmail(p: AddedToCompanyProps) {
  const company = p.companyName || 'a company';
  return (
    <EmailLayout
      preview={`${company} invited you to StratiqAI as ${p.roleLabel}.`}
      footer="You're getting this because a company on StratiqAI invited this address. If you weren't expecting it, you can ignore it."
    >
      <Heading as="h1" style={emailStyles.heading}>
        {`You're invited to ${company}`}
      </Heading>
      <Text style={emailStyles.text}>
        {`${company} invited you to work with them on StratiqAI as ${p.roleLabel}. Sign in with your usual StratiqAI login to accept. You'll find ${company} in the company list at the foot of the menu.`}
      </Text>
      <EmailButton href={p.acceptUrl}>Sign in and accept</EmailButton>
      <Text style={emailStyles.muted}>The invite stays open for 7 days.</Text>
      <Signoff />
    </EmailLayout>
  );
}
