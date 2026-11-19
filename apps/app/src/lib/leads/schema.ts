import { z } from 'zod';
import { LEAD_STAGES, PLAN_CODES } from '@stratiq/db';

/**
 * The lead form contract (S3.3.1), exactly as written in `docs/plan/lanes.md` and
 * `docs/api/leads.md`. The website's own route forwards the form here, server to server.
 */
const optionalText = (max: number, message: string) =>
  z
    .string({ error: message })
    .trim()
    .max(max, message)
    .optional()
    .transform((v) => (v ? v : undefined));

export const leadSchema = z.object({
  name: z
    .string({ error: 'Enter your name' })
    .trim()
    .min(2, 'Enter your name (at least 2 characters)')
    .max(120, 'Keep your name under 120 characters'),
  work_email: z
    .string({ error: 'Enter your work email' })
    .trim()
    .toLowerCase()
    .max(320, 'Enter a valid email address')
    .pipe(z.email('Enter a valid email address')),
  company: z
    .string({ error: 'Enter your company name' })
    .trim()
    .min(1, 'Enter your company name')
    .max(160, 'Keep the company name under 160 characters'),
  stage: z.enum(LEAD_STAGES, { error: 'Choose your company stage' }),
  heard_from: optionalText(200, 'Keep this under 200 characters'),
  challenge: optionalText(2000, 'Keep this under 2,000 characters'),
  loi_interest: z.boolean({ error: 'This must be true or false' }).optional().default(false),
  plan_interest: z.enum(PLAN_CODES, { error: 'Choose one of the listed plans' }).optional(),
  // Honeypot: people never see this field, so anything in it came from a bot.
  website: z.string().optional(),
  // When the form was first shown, in milliseconds since 1970.
  started_at: z
    .number({ error: 'started_at must be a number of milliseconds' })
    .finite('started_at must be a number of milliseconds'),
});

export type LeadInput = z.infer<typeof leadSchema>;

export type ParsedLead = { ok: true; lead: LeadInput } | { ok: false; errors: Record<string, string> };

/** Validates a request body. Errors are one plain message per field. */
export function parseLead(body: unknown): ParsedLead {
  if (body === null || typeof body !== 'object' || Array.isArray(body))
    return { ok: false, errors: { body: 'Send a JSON object' } };
  const result = leadSchema.safeParse(body);
  if (result.success) return { ok: true, lead: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? 'body');
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}

/** Submitting faster than this after the form appeared is treated as a bot. */
export const MIN_FILL_MS = 2000;

/** Honeypot filled, or the form came back too fast (or from the future): a bot. */
export function looksLikeBot(lead: Pick<LeadInput, 'website' | 'started_at'>, nowMs: number): boolean {
  if (lead.website && lead.website.trim().length > 0) return true;
  return nowMs - lead.started_at < MIN_FILL_MS;
}
