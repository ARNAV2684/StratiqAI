import { render } from '@react-email/render';
import { createElement, type ComponentType } from 'react';
import { LeadAlertEmail, leadAlertSubject, type LeadAlertProps } from './lead-alert';
import { LeadThankYouEmail, leadThankYouSubject, type LeadThankYouProps } from './lead-thank-you';
import { InviteEmail, inviteSubject, type InviteProps } from './invite';
import { PasswordResetEmail, passwordResetSubject, type PasswordResetProps } from './password-reset';
import { WelcomeEmail, welcomeSubject, type WelcomeProps } from './welcome';

/**
 * Every email the app sends through the adapter (S3.5.1). Each template is a React Email
 * component plus its subject line. The catalogue for people is docs/runbooks/emails.md.
 */
export interface TemplateProps {
  invite: InviteProps;
  'password-reset': PasswordResetProps;
  welcome: WelcomeProps;
  'lead-alert': LeadAlertProps;
  'lead-thank-you': LeadThankYouProps;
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
