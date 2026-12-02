import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import { getSession } from '@/lib/auth/session';
import { memoryRateLimiter } from '@/lib/rate-limit';
import { requestContext } from '@/lib/request-context';
import { drillTarget, practiceSource } from '@/lib/run/drill';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import { whatIfTrial } from '@/lib/what-if/trial';
import { createClient } from '@/lib/supabase/server';

/**
 * `POST /api/what-if/trial` · a trial run for the scenarios page (S10.2.1, S10.3.2): the body is
 * `{ whatIf, practice? }`. Nothing is saved and nothing goes in the history or the audit log (a trial is not a
 * decision, docs/engine/assumptions.md). Everyone in the company may try one; saving is chunk F's.
 * - `practice: true` (the tour, no sign-in) works on the practice company's saved run only.
 * - Otherwise the signed-in member's own company's latest run, read with their own client, so the database's
 *   policies decide what can be read. A company is never named in the request.
 *
 * The page sends one request at a time while a slider moves, so the limit is generous: 240 a minute.
 */
const limiter = memoryRateLimiter({ limit: 240, windowMs: 60_000 });
/** A what-if is a few numbers and at most 5 hire lines; anything much bigger isn't one. */
const MAX_BODY = 4_000;

const bad = (problems: string[], status = 400) => Response.json({ ok: false, problems }, { status });

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return bad(['That what-if is too big.'], 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return bad(['A what-if is a set of inputs.']);
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    return bad(['A what-if is a set of inputs.']);
  const { whatIf, practice } = body as { whatIf?: unknown; practice?: unknown };

  const session = practice === true ? null : await getSession();
  const target = drillTarget(
    { practice: practice === true },
    session ? { companyId: session.membership?.company.id ?? null } : null,
  );
  if (target.kind === 'refused')
    return bad(
      [target.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.'],
      target.status,
    );

  const who = session ? `user:${session.user.id}` : `ip:${(await requestContext()).ip}`;
  const limit = await limiter.check(who);
  if (!limit.allowed)
    return Response.json(
      { ok: false, problems: ['Too many tries at once. Wait a moment.'] },
      { status: 429, headers: { 'retry-after': String(limit.retryAfterSeconds) } },
    );

  const answer =
    target.kind === 'practice'
      ? await whatIfTrial(practiceSource, PRACTICE_CO_ID, whatIf)
      : await whatIfTrial(supabaseEngineReadSource(await createClient()), target.companyId, whatIf);
  return answer.ok ? Response.json(answer) : bad(answer.problems, 422);
}
