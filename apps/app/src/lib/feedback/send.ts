/**
 * Review fix 16 (Arnav, 6 Dec 2026: 'Add a "Send feedback" button'). A signed-in person's note about the app,
 * emailed to the team inbox (`TEAM_INBOX`) with the page it was sent from. Nothing is stored: no new table.
 * Without a Resend key the email is printed to the server log, like the app's other emails.
 */
import type { EmailSender } from '@stratiq/email';
import type { RateLimiter } from '@/lib/rate-limit';

export const FEEDBACK_MAX = 2000;

export interface FeedbackFrom {
  userId: string;
  email: string;
  name: string | null;
  company: string | null;
}

export type FeedbackResult =
  { status: 200; body: { ok: true } } | { status: 400 | 429 | 502; body: { ok: false; error: string } };

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A page path only ("/spending"): never a query string, which can carry the founder's view. */
function pageOf(page: unknown): string {
  if (typeof page !== 'string' || !page.startsWith('/')) return 'unknown page';
  return page.split(/[?#]/)[0]!.slice(0, 200);
}

export async function sendFeedback(
  body: unknown,
  from: FeedbackFrom,
  deps: { email: EmailSender; teamInbox: string; limiter: RateLimiter },
): Promise<FeedbackResult> {
  const b = (body ?? {}) as { message?: unknown; page?: unknown };
  const message = typeof b.message === 'string' ? b.message.trim() : '';
  if (!message) return { status: 400, body: { ok: false, error: 'Write a few words first.' } };
  if (message.length > FEEDBACK_MAX)
    return { status: 400, body: { ok: false, error: `Keep it under ${FEEDBACK_MAX} characters.` } };
  const allowed = await deps.limiter.check(from.userId);
  if (!allowed.allowed)
    return {
      status: 429,
      body: { ok: false, error: 'That’s a lot of feedback in an hour. Try again later.' },
    };
  const page = pageOf(b.page);
  const who = from.name ? `${from.name} (${from.email})` : from.email;
  const company = from.company ?? 'no company';
  try {
    await deps.email.send({
      to: deps.teamInbox,
      replyTo: from.email,
      subject: `Feedback from ${company}`,
      text: `${message}\n\nFrom: ${who}\nCompany: ${company}\nPage: ${page}`,
      html: `<p style="white-space:pre-wrap">${escapeHtml(message)}</p><p>From: ${escapeHtml(who)}<br>Company: ${escapeHtml(company)}<br>Page: ${escapeHtml(page)}</p>`,
      tag: 'feedback',
    });
  } catch {
    return { status: 502, body: { ok: false, error: 'It didn’t send. Try again in a minute.' } };
  }
  return { status: 200, body: { ok: true } };
}
