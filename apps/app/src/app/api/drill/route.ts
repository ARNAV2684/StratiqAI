import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import { getSession } from '@/lib/auth/session';
import { companyDrillView, drillTarget, practiceDrillView, type DrillKey } from '@/lib/run/drill';
import { createClient } from '@/lib/supabase/server';

/**
 * `GET /api/drill?metric=…&period=…&scenario=…&page=…&size=…[&practice=1]` · the rows behind one saved number
 * (S9.3.4): the number, the numbers it is worked out from, and one page of its source rows.
 * - `practice=1` (the tour, no sign-in) reads the practice company's sample rows only.
 * - Otherwise the signed-in member reads their own company's latest run with their own client, so the database's
 *   policies decide what comes back. A company is never named in the request.
 */
const SCENARIOS = new Set(['', 'base', 'best', 'worst']);
const PERIOD = /^(\d{4}-\d{2}|as-of)$/;
/** A saved number's name: the metric, and for a keyed one its row's ID (`expense_by_vendor:qb:vendor:56`). */
const METRIC = /^[a-z0-9_]+(:[A-Za-z0-9_:.\-]+)?$/;
const MAX_PAGE = 100_000;
const MAX_SIZE = 1000;

const bad = (message: string, status = 400) => Response.json({ ok: false, message }, { status });

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const key: DrillKey = {
    metric: q.get('metric') ?? '',
    period: q.get('period') ?? '',
    scenario: q.get('scenario') ?? '',
  };
  if (key.metric.length > 200 || !METRIC.test(key.metric)) return bad('Which number?');
  if (!PERIOD.test(key.period)) return bad('Which month?');
  if (!SCENARIOS.has(key.scenario)) return bad('Which case?');
  const page = Number(q.get('page') ?? 0);
  const pageSize = Number(q.get('size') ?? 50);
  if (!Number.isInteger(page) || page < 0 || page > MAX_PAGE) return bad('Which page?');
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_SIZE) return bad('How many rows?');

  const practice = q.get('practice') === '1';
  const session = practice ? null : await getSession();
  const target = drillTarget(
    { practice },
    session ? { companyId: session.membership?.company.id ?? null } : null,
  );
  if (target.kind === 'refused')
    return bad(target.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.', target.status);

  const options = { page, pageSize };
  const view =
    target.kind === 'practice'
      ? await practiceDrillView(key, options)
      : await companyDrillView(
          supabaseEngineReadSource(await createClient()),
          target.companyId,
          key,
          options,
        );
  if (!view) return bad('There are no saved numbers yet.', 404);
  return Response.json({ ok: true, ...view });
}
