import type { Clock } from '@stratiq/connectors/quickbooks';

/**
 * A long read, split into job steps. The host stops any one step at 300 seconds (`maxDuration` in the app's
 * `api/inngest` route), so a step ends itself well before that and the next one goes on from the saved cursor.
 */

/** How long one step reads before it hands over. The page or report under way is finished first. */
export const PART_MS = 120_000;

/** Runs one named job step and remembers its result (Inngest's `step.run`). */
export type RunStep = <T>(id: string, work: () => Promise<T>) => Promise<T>;

/** For scripts, which nothing stops: each part runs here, one after another. */
export const runHere: RunStep = (_id, work) => work();

/** True once `PART_MS` have passed since this call. */
export function outOfTimeAfterPart(clock: Clock): () => boolean {
  const end = clock.now() + PART_MS;
  return () => clock.now() >= end;
}

/** Runs `work` in as many steps as it needs: `id`, `id-part-2` … Each is given what the one before returned. */
export async function inParts<T extends { done: boolean }>(
  run: RunStep,
  id: string,
  work: (previous: T | null) => Promise<T>,
): Promise<T> {
  let last: T | null = null;
  for (let part = 1; ; part += 1) {
    const previous: T | null = last;
    last = await run(part === 1 ? id : `${id}-part-${part}`, () => work(previous));
    if (last.done) return last;
  }
}
