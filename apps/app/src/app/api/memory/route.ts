import { memoryKindFor } from '@stratiq/ai';
import { BODY_MAX, isMemoryPaused } from '@stratiq/db/memories';
import { memoryCaller, memoryReader, memoryWriter, pauseView, viewsOf } from '@/lib/memory/server';
import { FAILED, NOT_ALLOWED, PAUSED, type MemoryListAnswer } from '@/lib/memory/view';
import { crossSite, isJson, refusedCrossSite } from '@/lib/nova/request-guard';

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

  const { reads, decisions, readPause, members } = await memoryReader();
  // S12.4.2: the company's switch. A failed read fails the whole answer: the screens then show nothing.
  const state = await readPause(caller.companyId);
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

const refuse = (message: string, status: number) => Response.json({ ok: false, message }, { status });

/**
 * `POST /api/memory { "body": string, "conversationId"?: string }` · "Save to memory" (Arnav, 8 Dec 2026: "user
 * can have an option to add anything which he wants to the memory").
 *
 * The person's own words, kept at once, exactly as "Remember that…" in the chat does, with no model called. Saved
 * while a chat is open, it belongs to that chat: the database refuses a chat that isn't theirs. The company and
 * the person come from the session, never the body; viewers, the practice company and other sites save nothing.
 * Words Nova already keeps are not saved twice (`alreadyKept`).
 */
export async function POST(request: Request) {
  if (crossSite(request)) return refusedCrossSite();
  if (!isJson(request)) return refuse('Send the memory as JSON.', 415);
  let input: { body?: unknown; conversationId?: unknown } | null;
  try {
    input = (await request.json()) as typeof input;
  } catch {
    return refuse('Send the memory as JSON.', 400);
  }
  const body = typeof input?.body === 'string' ? input.body.trim() : '';
  if (!body || body.length > BODY_MAX) return refuse(`Write the memory in 1 to ${BODY_MAX} characters.`, 400);
  const conversationId = input?.conversationId ?? null;
  if (conversationId !== null && (typeof conversationId !== 'string' || !ID.test(conversationId)))
    return refuse('Which chat?', 400);

  const caller = await memoryCaller(false);
  if (caller.kind === 'refused')
    return refuse(
      caller.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.',
      caller.status,
    );
  if (caller.kind === 'practice') return refuse('The practice company’s memories can’t be changed.', 403);
  if (!caller.canEdit) return refuse(NOT_ALLOWED, 403);

  const { companyId, userId } = caller;
  const { reads, decisions } = await memoryReader();
  const { writes } = await memoryWriter(caller);
  try {
    const kept = await reads.list({ companyId, show: 'kept' });
    const same = kept.find(
      (m) => !m.validTo && !m.replacedById && m.body?.trim().toLowerCase() === body.toLowerCase(),
    );
    const id =
      same?.id ??
      (await writes.remember({
        companyId,
        userId,
        memory: { kind: memoryKindFor(body), body },
        from: conversationId ? { kind: 'chat', conversationId, quote: body } : { kind: 'memory_page' },
      }));
    const [now] = same ? [same] : await reads.byIds({ companyId, ids: [id] });
    const [view] = now ? await viewsOf([now], { companyId, decisions, now: new Date() }) : [];
    return Response.json({ ok: true, memory: view ?? null, alreadyKept: Boolean(same) });
  } catch (error) {
    // The database's refusal names no value; nor does this.
    return refuse(isMemoryPaused(error) ? PAUSED : FAILED, 409);
  }
}
