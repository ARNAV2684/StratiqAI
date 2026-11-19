/**
 * The lead form contract shared with the app (docs/plan/lanes.md, "The lead form contract").
 * The same checks run in the browser (for friendly messages) and in the website's own route
 * (so nothing malformed is forwarded). The app's /api/leads checks again and has the last word.
 */

export const STAGES = [
  { value: 'pre-seed', label: 'Pre-seed' },
  { value: 'seed', label: 'Seed' },
  { value: 'series-a', label: 'Series A' },
  { value: 'series-b-plus', label: 'Series B or later' },
  { value: 'other', label: 'Other' },
] as const;

export const PLAN_INTERESTS = [
  { value: 'design-partner', label: 'Design Partner' },
  { value: 'early-bird', label: 'Early Bird' },
  { value: 'standard', label: 'Standard' },
] as const;

export type Stage = (typeof STAGES)[number]['value'];
export type PlanInterest = (typeof PLAN_INTERESTS)[number]['value'];

export const LIMITS = {
  nameMin: 2,
  nameMax: 120,
  companyMax: 160,
  heardFromMax: 200,
  challengeMax: 2000,
  emailMax: 254,
} as const;

/** What is sent to the app. Field names are the contract's. */
export type LeadPayload = {
  name: string;
  work_email: string;
  company: string;
  stage: Stage;
  heard_from?: string;
  challenge?: string;
  loi_interest: boolean;
  plan_interest?: PlanInterest;
  /** Honeypot: people never see it, so it must be empty. */
  website: string;
  /** When the form was first shown, in milliseconds. */
  started_at: number;
};

export type LeadField = keyof LeadPayload;
export type LeadErrors = Partial<Record<LeadField, string>>;

export type LeadCheck = { ok: true; lead: LeadPayload } | { ok: false; errors: LeadErrors };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function isHoneypotHit(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) return false;
  const website = (input as Record<string, unknown>).website;
  return typeof website === 'string' && website.trim() !== '';
}

/** Checks raw input (form values or a parsed JSON body) and returns a clean payload or messages. */
export function checkLead(input: unknown): LeadCheck {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const errors: LeadErrors = {};

  const name = text(raw.name);
  if (name.length < LIMITS.nameMin) errors.name = 'Enter your name.';
  else if (name.length > LIMITS.nameMax) errors.name = `Keep your name under ${LIMITS.nameMax} characters.`;

  const work_email = text(raw.work_email);
  if (!work_email) errors.work_email = 'Enter your work email.';
  else if (work_email.length > LIMITS.emailMax || !EMAIL.test(work_email))
    errors.work_email = 'Enter your work email, like name@company.com.';

  const company = text(raw.company);
  if (!company) errors.company = 'Enter your company name.';
  else if (company.length > LIMITS.companyMax)
    errors.company = `Keep the company name under ${LIMITS.companyMax} characters.`;

  const stage = text(raw.stage);
  if (!STAGES.some((s) => s.value === stage)) errors.stage = 'Choose the stage closest to yours.';

  const heard_from = text(raw.heard_from);
  if (heard_from.length > LIMITS.heardFromMax)
    errors.heard_from = `Keep this under ${LIMITS.heardFromMax} characters.`;

  const challenge = text(raw.challenge);
  if (challenge.length > LIMITS.challengeMax)
    errors.challenge = `Keep this under ${LIMITS.challengeMax.toLocaleString('en-US')} characters.`;

  const plan_interest = text(raw.plan_interest);
  if (plan_interest && !PLAN_INTERESTS.some((p) => p.value === plan_interest))
    errors.plan_interest = 'Choose one of the plans, or leave this as "Not sure yet".';

  const started_at =
    typeof raw.started_at === 'number' && Number.isFinite(raw.started_at) ? raw.started_at : 0;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const lead: LeadPayload = {
    name,
    work_email,
    company,
    stage: stage as Stage,
    loi_interest: raw.loi_interest === true,
    website: text(raw.website),
    started_at,
  };
  if (heard_from) lead.heard_from = heard_from;
  if (challenge) lead.challenge = challenge;
  if (plan_interest) lead.plan_interest = plan_interest as PlanInterest;
  return { ok: true, lead };
}
