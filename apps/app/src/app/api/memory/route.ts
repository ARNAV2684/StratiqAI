import { memoryCaller, memoryClients, pauseView, viewsOf } from '@/lib/memory/server';
import type { MemoryListAnswer } from '@/lib/memory/view';

/**
 * `GET /api/memory?show=kept|suggestions[&ids=a,b,…][&practice=1]` · S12.4.1, S12.4.3, S12.2.2.
 *
 * - `show=kept` (the default): the company's kept memories, newest first, for the "What I remember" list;
 * - `show=suggestions`: the person's own open suggestions ("Want me to remember that?"); the table's policy
 *   shows a suggestion only to the person whose chat it came from;
 * - `ids`: those memories only (the chips under an answer read their memories by id, `Answer.recalled`).
 *
 * Read with the member's own client; nothing is worked out here. The practice tour and the practice company
 * have no memories. Each memory comes with its words, where it came from and its dates; `canEdit` says
 * whether this person keeps, edits and forgets (everyone except viewers; the database checks it again).
 */
const IDS_MAX = 20;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const bad = (problems: string[], status = 400) => Response.json({ ok: false, problems }, { status });

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const show = q.get('show') ?? 'kept';
  if (show !== 'kept' && show !== 'suggestions') return bad(['Which memories?']);
  const idsParam = q.get('ids');
  const ids = idsParam === null ? null : idsParam.split(',').filter(Boolean);
  if (ids && (ids.length === 0 || ids.length > IDS_MAX || !ids.every((id) => ID.test(id))))
    return bad(['Which memories?']);

  const caller = await memoryCaller(q.get('practice') === '1');
  if (caller.kind === 'refused')
    return bad(
      [caller.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.'],
      caller.status,
    );
  if (caller.kind === 'practice')
    return Response.json({
      ok: true,
      practice: true,
      canEdit: false,
      paused: false,
      pause: null,
      memories: [],
    } satisfies MemoryListAnswer);

  const { reads, decisions, pause, members } = await memoryClients(caller);
  // S12.4.2: the company's switch. A failed read fails the whole answer: the screens then show nothing.
  const state = await pause.read(caller.companyId);
  const memories = ids
    ? await reads.byIds({ companyId: caller.companyId, ids })
    : await reads.list({ companyId: caller.companyId, show });
  const views = await viewsOf(
    // A suggestion is never shown as a kept memory, nor a kept one as a suggestion.
    memories.filter((m) => (show === 'suggestions' ? m.status === 'proposed' : m.status !== 'proposed')),
    { companyId: caller.companyId, decisions, now: new Date() },
  );
  return Response.json({
    ok: true,
    practice: false,
    canEdit: caller.canEdit,
    paused: state.paused,
    pause: await pauseView(state, () => members(caller.companyId), caller.userId),
    memories: views,
  } satisfies MemoryListAnswer);
}
