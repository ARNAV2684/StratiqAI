import { memoryCaller, memoryReader, memoryWriter, pauseView } from '@/lib/memory/server';
import { FAILED, NOT_ALLOWED, type PauseAnswer } from '@/lib/memory/view';
import { crossSite, isJson, refusedCrossSite } from '@/lib/nova/request-guard';

/**
 * `POST /api/memory/pause` with `{ "paused": true | false }` · S12.4.2, "Pause memory" for the whole company
 * (Arnav, 4 Dec 2026: "Both", "The whole company"). While paused Nova keeps no new memory and uses none;
 * nothing is deleted.
 *
 * Flipped through `@stratiq/db/memories`' `memoryPause` by the server's client acting for the person
 * (`x-sq-actor`): the database refuses a viewer and anyone without a named person, and writes who and when
 * itself. Viewers are refused here first. The practice tour and company change nothing. The answer is the
 * switch as the page shows it ("Paused by … on …"); a refusal names no value.
 */
const refuse = (message: string, status: number) =>
  Response.json({ ok: false, message } satisfies PauseAnswer, { status });

export async function POST(request: Request) {
  if (crossSite(request)) return refusedCrossSite();
  if (!isJson(request)) return refuse('Send the change as JSON.', 415);
  let input: { paused?: unknown };
  try {
    input = (await request.json()) as typeof input;
  } catch {
    return refuse('Send the change as JSON.', 400);
  }
  if (typeof input?.paused !== 'boolean') return refuse('Pause or turn back on?', 400);

  const caller = await memoryCaller(false);
  if (caller.kind === 'refused')
    return refuse(
      caller.status === 401 ? 'Sign in first.' : 'You’re not part of a company yet.',
      caller.status,
    );
  if (caller.kind === 'practice') return refuse('The practice company’s memory can’t be paused.', 403);
  if (!caller.canEdit) return refuse(NOT_ALLOWED, 403);

  const { members } = await memoryReader();
  const { setPause } = await memoryWriter(caller);
  try {
    const state = await setPause({ companyId: caller.companyId, paused: input.paused });
    const view = await pauseView(state, () => members(caller.companyId), caller.userId);
    if (!view) return refuse(FAILED, 409);
    return Response.json({ ok: true, pause: view } satisfies PauseAnswer);
  } catch {
    return refuse(FAILED, 409);
  }
}
