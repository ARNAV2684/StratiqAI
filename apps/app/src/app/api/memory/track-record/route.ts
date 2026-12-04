import { decisionOutcomes } from '@stratiq/db/memories';
import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import { memoryCaller } from '@/lib/memory/server';
import { outcomeView, trackCallsFrom, type TrackRecordAnswer } from '@/lib/memory/track-record';
import { createClient } from '@/lib/supabase/server';

/**
 * `GET /api/memory/track-record[?practice=1]` · S12.8.3 (S12 chunk E): Nova's track record for the Memory page.
 *
 * Read with the member's own client, the company named in every read; nothing is worked out here (rule 6):
 * - the latest run's saved `track_record_*` rows (S8.8.1's cash calls and its own "hits of calls");
 * - each saved what-if's call against what happened since (S12.8.2). A failed outcomes read leaves that part
 *   empty, never a failed panel.
 * The practice tour and the practice company keep their own panel: nothing is read for them.
 */
const bad = (problems: string[], status: number) => Response.json({ ok: false, problems }, { status });

export async function GET(request: Request) {
  const caller = await memoryCaller(new URL(request.url).searchParams.get('practice') === '1');
  if (caller.kind === 'refused')
    return bad(
      [caller.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.'],
      caller.status,
    );
  if (caller.kind === 'practice')
    return Response.json({ ok: true, practice: true } satisfies TrackRecordAnswer);

  const userDb = await createClient();
  const engine = supabaseEngineReadSource(userDb);
  const companyId = caller.companyId;
  try {
    const run = await engine.latestRun(companyId);
    const rows =
      run && run.companyId === companyId
        ? await engine.results(companyId, run.id, { metricPrefix: 'track_record_' })
        : [];
    const { outcomes } = await decisionOutcomes(userDb)
      .list(companyId)
      .catch(() => ({ outcomes: [] }));
    return Response.json({
      ok: true,
      practice: false,
      asOf: run && run.companyId === companyId ? run.asOf : null,
      ...trackCallsFrom(rows),
      decisions: outcomes.map(outcomeView),
    } satisfies TrackRecordAnswer);
  } catch {
    // The read's error names no value; the panel says it couldn't load.
    return bad(['Nova’s track record couldn’t be loaded. Try again in a moment.'], 500);
  }
}
