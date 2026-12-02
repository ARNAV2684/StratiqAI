import { listCompanyMembers } from '@stratiq/db';
import { decisionReads, mayDecide } from '@stratiq/db/decisions';
import { getSession } from '@/lib/auth/session';
import { drillTarget } from '@/lib/run/drill';
import { namesOf, versionsView } from '@/lib/what-if/history';
import { createClient } from '@/lib/supabase/server';

/**
 * `GET /api/what-if/versions?before=…[&practice=1]` · the company's saved what-if versions, newest first, 20 at
 * a time (S10.3.3), each with who saved it, when, why and Nova's prediction from that day, plus whether this
 * person may save (owner and admins; Arnav, 30 Nov 2026). Read with the member's own client, so the tables'
 * policies decide what comes back. The practice tour has none: it saves nothing.
 */
const PAGE = 20;
/** Nova's predictions are read for the newest saves; older versions show without one. */
const PREDICTIONS = 100;

const bad = (problems: string[], status = 400) => Response.json({ ok: false, problems }, { status });

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const practice = q.get('practice') === '1';
  const beforeText = q.get('before');
  const before = beforeText === null ? undefined : Number(beforeText);
  if (before !== undefined && (!Number.isInteger(before) || before < 1 || before > 1_000_000))
    return bad(['Which versions?']);

  const session = practice ? null : await getSession();
  const target = drillTarget(
    { practice },
    session ? { companyId: session.membership?.company.id ?? null } : null,
  );
  if (target.kind === 'refused')
    return bad(
      [target.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.'],
      target.status,
    );
  if (target.kind === 'practice')
    return Response.json({ ok: true, practice: true, canSave: false, versions: [], more: false });

  const db = await createClient();
  const reads = decisionReads(db);
  const [versions, predictions, members] = await Promise.all([
    reads.assumptionVersions(target.companyId, { before, limit: PAGE }),
    reads.predictions(target.companyId, { limit: PREDICTIONS }),
    listCompanyMembers(db, target.companyId),
  ]);
  return Response.json({
    ok: true,
    practice: false,
    canSave: mayDecide(session?.membership?.role ?? null),
    versions: versionsView(versions, predictions, namesOf(members)),
    more: versions.length === PAGE,
  });
}
