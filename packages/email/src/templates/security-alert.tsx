import { Heading, Text } from '@react-email/components';
import { EmailButton, EmailLayout, emailStyles } from './layout';

export interface SecurityAlertProps {
  /** What happened, as the subject says it after "StratiqAI alert: ". */
  title: string;
  /** What it may mean, in a sentence or two. */
  what: string;
  facts: { label: string; value: string }[];
  /** The first thing to do. */
  todo: string;
  button: string;
  url: string;
}

export const securityAlertSubject = (p: Pick<SecurityAlertProps, 'title'>) => `StratiqAI alert: ${p.title}`;

/** To the one person named for alerts (SEC5.E). Never an amount, a password or a client's email address. */
export function SecurityAlertEmail(p: SecurityAlertProps) {
  return (
    <EmailLayout
      preview={p.what}
      footer="Sent to you because you are named to receive StratiqAI's security alerts. Clients never get these."
    >
      <Heading as="h1" style={emailStyles.heading}>
        {p.title.charAt(0).toUpperCase() + p.title.slice(1)}
      </Heading>
      <Text style={emailStyles.text}>{p.what}</Text>
      {p.facts.map((f) => (
        <div key={f.label}>
          <Text style={emailStyles.label}>{f.label}</Text>
          <Text style={emailStyles.value}>{f.value}</Text>
        </div>
      ))}
      <Text style={emailStyles.text}>{p.todo}</Text>
      <EmailButton href={p.url}>{p.button}</EmailButton>
    </EmailLayout>
  );
}
