import { Heading, Text } from '@react-email/components';
import { EmailButton, EmailLayout, emailStyles, Signoff } from './layout';

export interface WelcomeProps {
  companyName: string;
  /** The company's owner (the founder) gets the "what happens next" steps; a teammate doesn't. */
  isOwner: boolean;
  /** Where the button goes: the app's home. */
  appUrl: string;
}

export const welcomeSubject = (p: Pick<WelcomeProps, 'companyName'>) =>
  p.companyName ? `You're in: ${p.companyName} on StratiqAI` : "You're in: welcome to StratiqAI";

function Step({ n, children }: { n: number; children: string }) {
  return (
    <Text style={emailStyles.step}>
      <span style={emailStyles.stepNumber}>{`${n}. `}</span>
      {children}
    </Text>
  );
}

/**
 * The welcome (S3.5.1), sent right after someone sets their password from an invite (Arnav, 23 Nov
 * 2026: "After setting a password"). It promises only what V1 does (lesson E19).
 */
export function WelcomeEmail(p: WelcomeProps) {
  const company = p.companyName || 'your company';
  return (
    <EmailLayout
      preview={p.isOwner ? "You're in. Here's what happens next." : `You've joined ${company} on StratiqAI.`}
      footer="You're getting this because you just set your StratiqAI password."
    >
      <Heading as="h1" style={emailStyles.heading}>
        You&apos;re in.
      </Heading>
      {p.isOwner ? (
        <>
          <Text style={emailStyles.text}>
            {`Your StratiqAI login for ${company} is set up. Here's what happens next:`}
          </Text>
          <Step n={1}>
            Connect QuickBooks and Stripe, one click each. StratiqAI only reads; it never changes your books
            or moves money.
          </Step>
          <Step n={2}>Nova reads your books and checks them.</Step>
          <Step n={3}>You see how long your money lasts, in plain English, and can ask Nova why.</Step>
        </>
      ) : (
        <Text style={emailStyles.text}>
          {`You've joined ${company} on StratiqAI. Your team's numbers, runway and Nova are waiting for you.`}
        </Text>
      )}
      <EmailButton href={p.appUrl}>Open StratiqAI</EmailButton>
      <Signoff />
    </EmailLayout>
  );
}
