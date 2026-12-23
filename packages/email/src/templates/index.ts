import { render } from '@react-email/render';
import { createElement, type ComponentType } from 'react';
import { LeadAlertEmail, leadAlertSubject, type LeadAlertProps } from './lead-alert';
import { LeadThankYouEmail, leadThankYouSubject, type LeadThankYouProps } from './lead-thank-you';
import { InviteEmail, inviteSubject, type InviteProps } from './invite';
import { AddedToCompanyEmail, addedToCompanySubject, type AddedToCompanyProps } from './added-to-company';
import { PasswordResetEmail, passwordResetSubject, type PasswordResetProps } from './password-reset';
import { BooksReadyEmail, booksReadySubject, type BooksReadyProps } from './books-ready';
import { WelcomeEmail, welcomeSubject, type WelcomeProps } from './welcome';
import { SecurityAlertEmail, securityAlertSubject, type SecurityAlertProps } from './security-alert';
import { MorningEmail, morningSubject, type MorningEmailProps } from './morning';

export type { SecurityAlertProps } from './security-alert';
export type { MorningEmailProps, MorningItem, MorningPriority, MorningRunway } from './morning';

/**
 * Every email the app sends through the adapter (S3.5.1). Each template is a React Email
 * component plus its subject line. The catalogue for people is docs/runbooks/emails.md.
 */
export interface TemplateProps {
  invite: InviteProps;
  'added-to-company': AddedToCompanyProps;
  'password-reset': PasswordResetProps;
  welcome: WelcomeProps;
  'books-ready': BooksReadyProps;
  'lead-alert': LeadAlertProps;
  'lead-thank-you': LeadThankYouProps;
  morning: MorningEmailProps;
  'security-alert': SecurityAlertProps;
}
export type TemplateName = keyof TemplateProps;

interface TemplateDefinition<P> {
  component: ComponentType<P>;
  subject: (props: P) => string;
  /** One line for the catalogue and the preview page. */
  description: string;
  /** Example values for the preview page and the tests. Never real people. */
  sample: P;
}

export const templates: { [K in TemplateName]: TemplateDefinition<TemplateProps[K]> } = {
  invite: {
    component: InviteEmail,
    subject: inviteSubject,
    description: 'Sent by Supabase Auth when our team (or an owner) invites someone: set your password.',
    sample: {
      setPasswordUrl: 'http://localhost:3000/auth/confirm?token_hash=sample&type=invite&next=/set-password',
    },
  },
  'added-to-company': {
    component: AddedToCompanyEmail,
    subject: addedToCompanySubject,
    description:
      "To someone who already has a login, invited to another company (a CFO invited by a client's owner): sign in and accept.",
    sample: {
      companyName: 'Example Robotics',
      roleLabel: 'Advisor (CFO)',
      acceptUrl: 'http://localhost:3000/accept-invites',
    },
  },
  'password-reset': {
    component: PasswordResetEmail,
    subject: passwordResetSubject,
    description: 'Sent by Supabase Auth when someone asks for a new password.',
    sample: {
      resetUrl: 'http://localhost:3000/auth/confirm?token_hash=sample&type=recovery&next=/reset-password',
    },
  },
  welcome: {
    component: WelcomeEmail,
    subject: welcomeSubject,
    description: 'Right after someone sets their password from an invite: what happens next.',
    sample: { companyName: 'Example Robotics', isOwner: true, appUrl: 'http://localhost:3000/' },
  },
  'books-ready': {
    component: BooksReadyEmail,
    subject: booksReadySubject,
    description: 'Once, when the first read of the books finishes after the founder left the page (S6.2.4).',
    sample: { companyName: 'Example Robotics', firstLookUrl: 'http://localhost:3000/onboarding' },
  },
  'lead-alert': {
    component: LeadAlertEmail,
    subject: leadAlertSubject,
    description: 'To the team inbox when the early-access form is submitted.',
    sample: {
      name: 'Sample Founder',
      workEmail: 'founder@example.com',
      company: 'Example Robotics',
      stage: 'Seed',
      heardFrom: 'A friend',
      challenge: 'We never know our runway without a spreadsheet weekend.',
      loiInterest: true,
      planInterest: 'Design Partner',
      adminUrl: 'http://localhost:3000/admin/leads/00000000-0000-4000-8000-000000000000',
    },
  },
  'lead-thank-you': {
    component: LeadThankYouEmail,
    subject: leadThankYouSubject,
    description: 'The automatic reply to someone who filled in the early-access form.',
    sample: { name: 'Sample Founder', company: 'Example Robotics' },
  },
  morning: {
    component: MorningEmail,
    subject: morningSubject,
    description:
      "Each morning, in the company's own time zone: new High and Medium items from the checks, the headline number and the runway date (S13.3.2, S13.5.4).",
    // Made-up company and figures for the preview (S13 chunk B). The daily job fills it from the saved
    // run and the open items (S13.3.1); the messages follow docs/engine/checks.md.
    sample: {
      companyName: 'Example Robotics',
      founderFirstName: 'Sam',
      dayLabel: 'Thursday, December 3',
      headline: { label: 'Available Cash', value: '$412,380.17' },
      runway: { kind: 'until', month: 'August 2027' },
      items: [
        {
          priority: 'high',
          title: "Stripe isn't connected",
          message:
            "Stripe isn't connected any more, so your numbers stop updating. They still show what we read on December 1.",
          url: 'http://localhost:3000/connections',
          action: 'Reconnect Stripe',
        },
        {
          priority: 'medium',
          title: 'Possible duplicate payment',
          message:
            'Two payments to Example Cloud Co of $1,200.00, 3 days apart (November 4 and November 7). If one is a mistake, your spending is $1,200.00 too high.',
          url: 'http://localhost:3000/alerts',
        },
        {
          priority: 'medium',
          title: 'A few customers bring in most of your MRR',
          message:
            'Example Labs, Sample Health and Demo Logistics bring in 58% of your MRR. Losing one of them would hit hard.',
          url: 'http://localhost:3000/revenue',
        },
      ],
      goodNews: {
        message: 'Example Hosting fell $310.00 in November.',
        url: 'http://localhost:3000/spending',
      },
      appUrl: 'http://localhost:3000/command',
      settingsUrl: 'http://localhost:3000/settings',
    },
  },
  'security-alert': {
    component: SecurityAlertEmail,
    subject: securityAlertSubject,
    description:
      'To the one person named for alerts: failed sign-ins, a failed sync, or our team opening a client’s numbers (SEC5.E).',
    sample: {
      title: '14 failed sign-ins in 15 minutes',
      what: 'Someone may be guessing a password. It may also be one person who forgot theirs.',
      facts: [
        { label: 'Started', value: 'December 3, 15:42 UTC' },
        { label: 'Different logins tried', value: '2' },
        {
          label: 'Tried most',
          value: 'Example Robotics (user id 00000000-0000-4000-8000-000000000000): 12 times',
        },
        { label: 'On our team’s sign-in page', value: '0' },
      ],
      todo: 'Ask the person, by phone, whether it was them. If it wasn’t, lock the login.',
      button: 'What to do',
      url: 'https://github.com/ARNAV2684/StratiqAI/blob/main/docs/runbooks/alerts.md#failed-sign-ins',
    },
  },
};

export const templateNames = Object.keys(templates) as TemplateName[];

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** Renders a template to a subject, HTML and a plain-text version. */
export async function renderEmail<K extends TemplateName>(
  name: K,
  props: TemplateProps[K],
): Promise<RenderedEmail> {
  const definition = templates[name];
  const element = createElement(definition.component as ComponentType<TemplateProps[K]>, props);
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { subject: definition.subject(props), html, text };
}

/** Renders a template with its example values, for the preview page. */
export async function renderSample(name: TemplateName): Promise<RenderedEmail> {
  return renderEmail(name, templates[name].sample as never);
}
