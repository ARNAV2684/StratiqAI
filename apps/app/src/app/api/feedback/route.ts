import { env } from '@/env';
import { getSession } from '@/lib/auth/session';
import { emailSender } from '@/lib/email';
import { sendFeedback } from '@/lib/feedback/send';
import { limiter } from '@/lib/rate-limit';

const MAX_BODY_BYTES = 20_000;

/**
 * `POST /api/feedback` `{ message, page }` · review fix 16 (6 Dec 2026): "Send feedback" from the top bar,
 * emailed to the team inbox. Signed-in people only; the practice tour sends nothing.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: 'Sign in to send feedback.' }, { status: 401 });
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES)
    return Response.json({ ok: false, error: 'That’s too long to send.' }, { status: 400 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: 'Send a JSON object.' }, { status: 400 });
  }
  const result = await sendFeedback(
    body,
    {
      userId: session.user.id,
      email: session.user.email,
      name: session.profile?.full_name?.trim() || null,
      company: session.membership?.company.name ?? null,
    },
    { email: emailSender(), teamInbox: env().TEAM_INBOX, limiter: limiter('feedback') },
  );
  return Response.json(result.body, { status: result.status });
}
