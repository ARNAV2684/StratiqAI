/**
 * S11.4.5 · Thumbs up or down on one of Nova's answers, with an optional note (`POST /api/nova/feedback`).
 *
 * Arnav, 2 Dec 2026: "You go with all recommended options and build". The choices taken (S11's page, chunk J):
 * - only the person who asked rates an answer, in their own chat that isn't deleted; a second press changes the
 *   thumb and the last one counts (one per answer);
 * - the note is optional, up to `NOTE_MAX` characters; an empty note is no note;
 * - the practice tour saves nothing: its answers have no saved message, so the screen never calls the route.
 *
 * Types and the checks only, so the screen and the route share them; the database is reached through `deps`.
 */

export const NOTE_MAX = 500;

export type Rating = 'up' | 'down';

export interface Feedback {
  messageId: string;
  rating: Rating;
  /** Trimmed; null when there is none. */
  note: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

export function parseFeedback(body: unknown): Parsed<Feedback> {
  const o =
    typeof body === 'object' && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const errors: Record<string, string> = {};
  const messageId = typeof o.messageId === 'string' && UUID.test(o.messageId) ? o.messageId : null;
  if (!messageId) errors.messageId = 'That answer couldn’t be found.';
  const rating = o.rating === 'up' || o.rating === 'down' ? o.rating : null;
  if (!rating) errors.rating = 'Choose thumbs up or thumbs down.';
  let note: string | null = null;
  if (o.note !== undefined && o.note !== null) {
    if (typeof o.note !== 'string') errors.note = 'The note couldn’t be read.';
    else {
      const t = o.note.trim();
      if (t.length > NOTE_MAX) errors.note = `Keep the note under ${NOTE_MAX} characters.`;
      else note = t === '' ? null : t;
    }
  }
  if (Object.keys(errors).length > 0 || !messageId || !rating) return { ok: false, errors };
  return { ok: true, value: { messageId, rating, note } };
}

export type Member = { userId: string; companyId: string | null } | null;

export interface FeedbackDeps {
  member: Member;
  /** True when the message is an answer in one of this person's own chats that isn't deleted. */
  ownsAnswer(companyId: string, input: { userId: string; messageId: string }): Promise<boolean>;
  /** Keeps the person's latest thumb and note for the answer (replacing an earlier one). */
  save(input: { companyId: string; userId: string } & Feedback): Promise<void>;
}

export type FeedbackResult =
  | { ok: true; status: 200; body: { ok: true } }
  | {
      ok: false;
      status: 400 | 401 | 403 | 404;
      body: { ok: false; code: string; message: string; errors?: Record<string, string> };
    };

const no = (
  status: 400 | 401 | 403 | 404,
  code: string,
  message: string,
  errors?: Record<string, string>,
): FeedbackResult => ({
  ok: false,
  status,
  body: { ok: false, code, message, ...(errors ? { errors } : {}) },
});

export async function giveFeedback(deps: FeedbackDeps, body: unknown): Promise<FeedbackResult> {
  if (!deps.member) return no(401, 'signed_out', 'Sign in first.');
  const { companyId, userId } = deps.member;
  if (!companyId) return no(403, 'no_company', 'You’re not part of a company yet.');
  const parsed = parseFeedback(body);
  if (!parsed.ok) return no(400, 'bad_request', 'That feedback couldn’t be saved.', parsed.errors);
  if (!(await deps.ownsAnswer(companyId, { userId, messageId: parsed.value.messageId })))
    return no(404, 'no_such_answer', 'That answer couldn’t be found. Its chat may have been deleted.');
  await deps.save({ companyId, userId, ...parsed.value });
  return { ok: true, status: 200, body: { ok: true } };
}
