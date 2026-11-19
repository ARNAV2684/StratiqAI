import { Button, Heading, Text } from '@react-email/components';
import { EmailLayout, emailStyles } from './layout';

export interface LeadAlertProps {
  name: string;
  workEmail: string;
  company: string;
  /** Already in plain English, for example "Series A". */
  stage: string;
  heardFrom?: string | null;
  challenge?: string | null;
  loiInterest: boolean;
  planInterest?: string | null;
  /** The lead's page in the admin console. */
  adminUrl: string;
}

export const leadAlertSubject = (p: Pick<LeadAlertProps, 'name' | 'company'>) =>
  `New early-access request: ${p.name} at ${p.company}`;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <Text style={emailStyles.label}>{label}</Text>
      <Text style={emailStyles.value}>{value}</Text>
    </>
  );
}

/** To the team inbox when the website's early-access form is submitted (S3.3.2). */
export function LeadAlertEmail(p: LeadAlertProps) {
  return (
    <EmailLayout
      preview={`${p.name} at ${p.company} asked for early access.`}
      footer="Sent to the StratiqAI team inbox because someone filled in the early-access form."
    >
      <Heading as="h1" style={emailStyles.heading}>
        New early-access request
      </Heading>
      <Row label="Name" value={p.name} />
      <Row label="Work email" value={p.workEmail} />
      <Row label="Company" value={p.company} />
      <Row label="Stage" value={p.stage} />
      {p.planInterest ? <Row label="Plan they asked about" value={p.planInterest} /> : null}
      <Row label="Interested in a letter of intent" value={p.loiInterest ? 'Yes' : 'No'} />
      {p.heardFrom ? <Row label="How they heard about us" value={p.heardFrom} /> : null}
      {p.challenge ? <Row label="Their biggest finance challenge" value={p.challenge} /> : null}
      <Button href={p.adminUrl} style={emailStyles.button}>
        Open this lead in the admin console
      </Button>
    </EmailLayout>
  );
}
