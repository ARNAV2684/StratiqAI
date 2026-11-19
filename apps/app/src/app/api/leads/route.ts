import { insertLead } from '@stratiq/db';
import { env } from '@/env';
import { emailSender } from '@/lib/email';
import { handleLead } from '@/lib/leads/handle';
import { limiter } from '@/lib/rate-limit';
import { clientIp } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';

const MAX_BODY_BYTES = 20_000;

/**
 * `POST /api/leads` · the early-access form's backend (S3.3). Contract: docs/api/leads.md.
 *
 * The website calls this server to server and passes the visitor's address in `x-forwarded-for`.
 * No sign-in is needed, so the lead is stored with the server's own client; nothing else is
 * reachable from here.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  let body: unknown;
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ ok: false, errors: { body: 'The request is too large' } }, { status: 400 });
  }
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, errors: { body: 'Send a JSON object' } }, { status: 400 });
  }

  const e = env();
  const ip = clientIp((name) => request.headers.get(name));
  const userAgent = (request.headers.get('user-agent') ?? '').slice(0, 300);
  const admin = createAdminClient({ context: { ip, userAgent } });

  try {
    const result = await handleLead(body, ip, {
      limiter: limiter('leads'),
      saveLead: (lead) => insertLead(admin, lead),
      email: emailSender(),
      teamInbox: e.TEAM_INBOX,
      appUrl: e.APP_URL,
      now: Date.now,
      onEmailFailure: (which, error) => console.error(`leads: the ${which} email was not sent (${error})`),
    });
    return Response.json(result.body, { status: result.status, headers: result.headers });
  } catch (error) {
    console.error(`leads: could not store the lead (${error instanceof Error ? error.name : 'error'})`);
    return Response.json(
      { ok: false, error: 'Something went wrong. Try again in a minute.' },
      { status: 500 },
    );
  }
}
