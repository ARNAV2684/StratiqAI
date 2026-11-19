import { LEAD_STAGE_LABELS, PLAN_LABELS, type Insert } from '@stratiq/db';
import { renderEmail, type EmailSender } from '@stratiq/email';
import type { RateLimiter } from '@/lib/rate-limit';
import { looksLikeBot, parseLead } from './schema';

export interface LeadDeps {
  limiter: RateLimiter;
  /** Per work email (ST3). Over the limit, the form answers as if it worked and nothing is sent. */
  emailLimiter?: RateLimiter;
  /** Stores the lead and returns its id. */
  saveLead: (lead: Insert<'leads'>) => Promise<{ id: string }>;
  email: EmailSender;
  /** Where lead alerts go. */
  teamInbox: string;
  /** The client app's address, for the link to the admin console. */
  appUrl: string;
  now: () => number;
  /** Called when an email could not be sent. The lead is already stored. */
  onEmailFailure?: (which: 'lead-alert' | 'lead-thank-you', error: string) => void;
}

export interface LeadResponse {
  status: 201 | 400 | 429;
  body: { ok: true } | { ok: false; errors: Record<string, string> } | { ok: false; error: string };
  headers?: Record<string, string>;
}

/**
 * `POST /api/leads` without the HTTP (S3.3.1 to S3.3.3), so every path can be unit-tested:
 * rate limit per address → validation → honeypot and timing → store → two emails.
 *
 * A bot gets the same `201 {"ok":true}` as a person, and nothing is stored or sent.
 */
export async function handleLead(body: unknown, ip: string, deps: LeadDeps): Promise<LeadResponse> {
  const limit = await deps.limiter.check(ip);
  if (!limit.allowed)
    return {
      status: 429,
      body: { ok: false, error: 'Too many requests' },
      headers: { 'retry-after': String(limit.retryAfterSeconds) },
    };

  const parsed = parseLead(body);
  if (!parsed.ok) return { status: 400, body: { ok: false, errors: parsed.errors } };
  const lead = parsed.lead;
  if (looksLikeBot(lead, deps.now())) return { status: 201, body: { ok: true } };
  if (deps.emailLimiter && !(await deps.emailLimiter.check(lead.work_email)).allowed)
    return { status: 201, body: { ok: true } };

  const { id } = await deps.saveLead({
    name: lead.name,
    work_email: lead.work_email,
    company: lead.company,
    stage: lead.stage,
    heard_from: lead.heard_from ?? null,
    challenge: lead.challenge ?? null,
    loi_interest: lead.loi_interest,
    plan_interest: lead.plan_interest ?? null,
  });

  const [alert, thanks] = await Promise.all([
    renderEmail('lead-alert', {
      name: lead.name,
      workEmail: lead.work_email,
      company: lead.company,
      stage: LEAD_STAGE_LABELS[lead.stage],
      heardFrom: lead.heard_from,
      challenge: lead.challenge,
      loiInterest: lead.loi_interest,
      planInterest: lead.plan_interest ? PLAN_LABELS[lead.plan_interest] : null,
      adminUrl: `${deps.appUrl.replace(/\/$/, '')}/admin/leads/${id}`,
    }),
    renderEmail('lead-thank-you', { name: lead.name, company: lead.company }),
  ]);
  const [alertResult, thanksResult] = await Promise.all([
    deps.email.send({ to: deps.teamInbox, replyTo: lead.work_email, ...alert, tag: 'lead-alert' }),
    deps.email.send({ to: lead.work_email, ...thanks, tag: 'lead-thank-you' }),
  ]);
  // The lead is stored either way: an email problem must not lose it or fail the form.
  if (!alertResult.ok) deps.onEmailFailure?.('lead-alert', alertResult.error ?? 'unknown');
  if (!thanksResult.ok) deps.onEmailFailure?.('lead-thank-you', thanksResult.error ?? 'unknown');

  return { status: 201, body: { ok: true } };
}
