import { listCompanyMembers } from '@stratiq/db';
import { decisionReads } from '@stratiq/db/decisions';
import { getSession } from '@/lib/auth/session';
import { drillTarget } from '@/lib/run/drill';
import { HISTORY_FILTERS, historyView, namesOf } from '@/lib/what-if/history';
import { createClient } from '@/lib/supabase/server';

/**
 * `GET /api/decisions?filter=all|saved|dismissed|confirmed[&beforeAt=…&beforeId=…][&practice=1]` · the
 * company's decisions history, newest first, 20 at a time with "Show more" (S10.4.1; Arnav, 30 Nov 2026:
 * "Everything, 20 at a time"): who, when, why, and for a saved what-if its version, what changed and Nova's
 * prediction. Read with the member's own client. The practice tour has none: it saves nothing.
 */
/** The versions read to name each saved what-if's version number. */
const VERSIONS_NAMED = 100;

const bad = (problems: string[], status = 400) => Response.json({ ok: false, problems }, { status });

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const practice = q.get('practice') === '1';
  const filter = q.get('filter') ?? 'all';
  if (!Object.hasOwn(HISTORY_FILTERS, filter)) return bad(['Which decisions?']);
  const beforeAt = q.get('beforeAt');
  const beforeId = q.get('beforeId');
  if ((beforeAt === null) !== (beforeId === null)) return bad(['Which page?']);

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
  if (target.kind === 'practice') return Response.json({ ok: true, practice: true, entries: [], next: null });

  const db = await createClient();
  const reads = decisionReads(db);
  try {
    const [page, versions, members] = await Promise.all([
      reads.decisionEvents(target.companyId, {
        kinds: HISTORY_FILTERS[filter],
        before: beforeAt === null || beforeId === null ? undefined : { occurredAt: beforeAt, id: beforeId },
      }),
      reads.assumptionVersions(target.companyId, { limit: VERSIONS_NAMED }),
      listCompanyMembers(db, target.companyId),
    ]);
    const versionOfSet = new Map(versions.map((v) => [v.id, v.version]));
    return Response.json({ ok: true, practice: false, ...historyView(page, namesOf(members), versionOfSet) });
  } catch (error) {
    // A cursor the API didn't give is refused by the read itself; nothing else is echoed back.
    if (error instanceof Error && /cursor/.test(error.message)) return bad(['Which page?']);
    throw error;
  }
}
