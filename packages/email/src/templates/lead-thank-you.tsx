import { Heading, Text } from '@react-email/components';
import { EmailLayout, emailStyles } from './layout';

export interface LeadThankYouProps {
  /** The person's name as they typed it. Only the first word is used in the greeting. */
  name: string;
  company: string;
}

export const leadThankYouSubject = () => 'Thanks for your interest in StratiqAI';

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** The automatic reply to someone who filled in the early-access form (S3.3.3). */
export function LeadThankYouEmail(p: LeadThankYouProps) {
  return (
    <EmailLayout
      preview="We have your details and will be in touch."
      footer="You're getting this because you asked for early access to StratiqAI. If that wasn't you, ignore this email."
    >
      <Heading as="h1" style={emailStyles.heading}>
        {`Thanks, ${firstName(p.name)}. We'll be in touch.`}
      </Heading>
      <Text style={emailStyles.text}>
        {`We have your early-access request for ${p.company}. Someone from our team will email you within two working days to set up a short call.`}
      </Text>
      <Text style={emailStyles.text}>
        StratiqAI connects to your QuickBooks and Stripe, shows your runway, and answers questions from your
        real numbers. There is nothing you need to prepare before we talk.
      </Text>
      <Text style={emailStyles.text}>The StratiqAI team</Text>
    </EmailLayout>
  );
}
