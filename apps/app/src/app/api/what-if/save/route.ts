import 'server-only';
import { rememberDecision } from '@stratiq/db/memories';
import { saveWhatIf, saveWhatIfDeps } from '@stratiq/jobs';
import { companyAdminClient } from '@/lib/auth/company-access';
import { getSession } from '@/lib/auth/session';
import { memoryRateLimiter } from '@/lib/rate-limit';
import { drillTarget } from '@/lib/run/drill';
import { PRACTICE_SAVE_OFF, saveReply, saveRequestFor } from '@/lib/what-if/save';

/**
 * `POST /api/what-if/save` · save a what-if with a reason (S10.2.2, S10.3.3): the body is `{ whatIf, reason }`.
 * The signed-in person's own company only, never named in the request. The save (`saveWhatIf`) checks the
 * role (owner or admin), the inputs, the reason and that something changed, then runs the full engine on
 * today's numbers and saves the version, the run and the history entry together. It writes with the server's
 * key, naming the person in `x-sq-actor`, so the database checks the role again and the audit log names them.
 * The practice tour saves nothing.
 *
 * A save runs the whole engine, so it is limited to 10 a minute per person.
 */
const limiter = memoryRateLimiter({ limit: 10, windowMs: 60_000 });
const MAX_BODY = 6_000;

const bad = (problems: string[], status = 400) => Response.json({ ok: false, problems }, { status });

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return bad(['That what-if is too big.'], 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return bad(['A save is a what-if and a reason.']);
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    return bad(['A save is a what-if and a reason.']);
  if ((body as { practice?: unknown }).practice === true) return bad([PRACTICE_SAVE_OFF], 403);

  const session = await getSession();
  const target = drillTarget(
    { practice: false },
    session ? { companyId: session.membership?.company.id ?? null } : null,
  );
  if (target.kind === 'refused' || !session)
    return bad(
      [
        target.kind === 'refused' && target.status === 403
          ? 'You’re not part of a company yet.'
          : 'Sign in first.',
      ],
      401,
    );
  if (target.kind === 'practice') return bad([PRACTICE_SAVE_OFF], 403);

  const limit = await limiter.check(`user:${session.user.id}`);
  if (!limit.allowed)
    return Response.json(
      { ok: false, problems: ['Too many saves at once. Wait a moment.'] },
      { status: 429, headers: { 'retry-after': String(limit.retryAfterSeconds) } },
    );

  // Any member gets this far: the save itself refuses the wrong role in words, and logs that it did.
  const db = await companyAdminClient(session, target.companyId, 'viewer');
  // The person and the company come from the session only; the body gives just the what-if and the reason.
  const outcome = await saveWhatIf(
    saveWhatIfDeps(db),
    saveRequestFor({ userId: session.user.id, companyId: target.companyId }, body),
  );
  // S12.2.4 · A saved decision becomes a memory on its own (no question); a failed memory never fails the save.
  if (outcome.status === 'saved')
    await rememberDecision(db, target.companyId, outcome.decisionEventId).catch(() => undefined);
  const reply = saveReply(outcome);
  return Response.json(reply.body, { status: reply.status });
}
