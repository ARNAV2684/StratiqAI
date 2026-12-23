import { BODY_MAX } from '@stratiq/db/memories';
import { memoryCaller, memoryReader, memoryWriter, viewsOf } from '@/lib/memory/server';
import { FAILED, GONE, NOT_ALLOWED } from '@/lib/memory/view';
import { crossSite, isJson, refusedCrossSite } from '@/lib/nova/request-guard';

/**
 * `POST /api/memory/:id` · S12.4.2, S12.2.2: one act on one memory, as the signed-in person.
 *
 * Body `{ "action": "keep" | "edit" | "forget" | "turn_down", "body"?: string }`:
 * - `keep`: a suggestion is kept as it is ("Keep");
 * - `edit`: new words for a kept memory, or a suggestion kept with changes ("Edit");
 * - `forget`: gone for good: the database empties its words, quote and fingerprint (Arnav, 4 Dec 2026: the
 *   screen asks once first, "Ask once to confirm");
 * - `turn_down`: a suggestion the person says no to; it was never a memory, so it goes.
 *
 * Every write goes through `@stratiq/db/memories` acting for the person (`x-sq-actor`): the database refuses a
 * viewer, another company's memory and anyone else's suggestion, and logs each change without its words.
 * The answer carries the memory as it now is (none after a forget or a no). The practice tour changes nothing.
 */
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS = ['keep', 'edit', 'forget', 'turn_down'] as const;
type Action = (typeof ACTIONS)[number];

const refuse = (message: string, status: number) => Response.json({ ok: false, message }, { status });

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (crossSite(request)) return refusedCrossSite();
  if (!isJson(request)) return refuse('Send the change as JSON.', 415);
  const { id } = await ctx.params;
  if (!ID.test(id)) return refuse('Which memory?', 400);

  let input: { action?: unknown; body?: unknown };
  try {
    input = (await request.json()) as typeof input;
  } catch {
    return refuse('Send the change as JSON.', 400);
  }
  const action = input?.action as Action;
  if (!ACTIONS.includes(action)) return refuse('What should happen to it?', 400);
  const body = typeof input.body === 'string' ? input.body.trim() : null;
  if (action === 'edit' && (!body || body.length > BODY_MAX))
    return refuse(`Write the memory in 1 to ${BODY_MAX} characters.`, 400);

  const caller = await memoryCaller(false);
  if (caller.kind === 'refused')
    return refuse(
      caller.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.',
      caller.status,
    );
  if (caller.kind === 'practice') return refuse('The practice company’s memories can’t be changed.', 403);
  if (!caller.canEdit) return refuse(NOT_ALLOWED, 403);

  const { reads, decisions } = await memoryReader();
  const { writes } = await memoryWriter(caller);
  const target = { companyId: caller.companyId, memoryId: id };
  let done: boolean;
  try {
    done =
      action === 'keep'
        ? await writes.keep(target)
        : action === 'edit'
          ? await writes.edit({ ...target, changes: { body: body! } })
          : action === 'forget'
            ? await writes.forget(target)
            : await writes.turnDown(target);
  } catch {
    // The database's refusal (a role lock, a suggestion that isn't theirs) names no value; nor does this.
    return refuse(FAILED, 409);
  }
  if (!done) return refuse(GONE, 404);
  if (action === 'forget' || action === 'turn_down') return Response.json({ ok: true, memory: null });

  const [now] = await reads.byIds({ companyId: caller.companyId, ids: [id] });
  const [view] = now ? await viewsOf([now], { companyId: caller.companyId, decisions, now: new Date() }) : [];
  return Response.json({ ok: true, memory: view ?? null });
}
