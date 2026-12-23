/**
 * S12.4.1, S12.4.2 · The memory screens' server side: who is asking, and the memories as `MemoryView`s.
 *
 * Reads go through the signed-in person's own client, so the table's policy decides what comes back (a
 * suggestion only to the person whose chat it came from). Writes go through `@stratiq/db/memories` with the
 * server's client acting for the person (`x-sq-actor`, as the chat route does since #476), handed over only to
 * someone who may change memories (`memoryWriter`); the database's role lock refuses a viewer as well. The
 * practice company and the practice tour have no memories: nothing is read or written for them.
 */
import { freshnessOf } from '@stratiq/ai';
import { listCompanyMembers, roleAtLeast } from '@stratiq/db';
import { decisionReads } from '@stratiq/db/decisions';
import {
  decisionOutcomes,
  memoryPause,
  memoryReads,
  memoryWrites,
  type Memory,
  type MemoryPauseState,
} from '@stratiq/db/memories';
import { companyAdminClient } from '@/lib/auth/company-access';
import { getSession, type Session } from '@/lib/auth/session';
import { drillTarget } from '@/lib/run/drill';
import { createClient } from '@/lib/supabase/server';
import { FORMER_TEAMMATE, changesInWords, namesOf, type MemberName } from '@/lib/what-if/history';
import type { OutcomeCheckView } from './track-record';
import { memoryView, type MemoryView, type PauseView } from './view';

/** The saved what-ifs read to give decision memories their record (the read's own page limit). */
export const DECISIONS_READ = 100;

export type MemoryCaller =
  | { kind: 'refused'; status: 401 | 403 }
  | { kind: 'practice' }
  | { kind: 'company'; companyId: string; userId: string; canEdit: boolean; session: Session };

/** Who is asking: refused, the practice tour or company, or a member of a real company. */
export async function memoryCaller(practice: boolean): Promise<MemoryCaller> {
  const session = practice ? null : await getSession();
  const target = drillTarget(
    { practice },
    session ? { companyId: session.membership?.company.id ?? null } : null,
  );
  if (target.kind !== 'company') return target;
  return {
    kind: 'company',
    companyId: target.companyId,
    userId: session!.user.id,
    canEdit: roleAtLeast(session!.membership?.role, 'member'),
    session: session!,
  };
}

/** The reads, with the person's own client. */
export async function memoryReader() {
  const userDb = await createClient();
  return {
    reads: memoryReads(userDb),
    // S12.8.2 (chunk E): with each saved what-if's call against what happened since, for decision memories.
    decisions: { ...decisionReads(userDb), outcomes: decisionOutcomes(userDb).list },
    /** S12.4.2: the switch. */
    readPause: memoryPause(userDb).read,
    members: (companyId: string) => listCompanyMembers(userDb, companyId),
  };
}

/** The writes, by the server acting for the person: for a member or higher, in their own company (SEC4.B). */
export async function memoryWriter(caller: { companyId: string; session: Session }) {
  const serverDb = await companyAdminClient(caller.session, caller.companyId, 'member');
  return { writes: memoryWrites(serverDb), setPause: memoryPause(serverDb).set };
}

/** The switch as the page shows it, with the name of who last flipped it; null when it was never switched. */
export async function pauseView(
  state: MemoryPauseState,
  members: () => Promise<readonly MemberName[]>,
  /** The person reading: when they flipped it themselves, the line says "you". */
  readerId?: string,
): Promise<PauseView | null> {
  if (!state.changedAt) return null;
  const mine = Boolean(readerId) && state.changedBy === readerId;
  const names = state.changedBy && !mine ? namesOf(await members()) : new Map<string, string>();
  return {
    paused: state.paused,
    by: mine ? 'you' : state.changedBy ? (names.get(state.changedBy) ?? FORMER_TEAMMATE) : FORMER_TEAMMATE,
    on: state.changedAt.slice(0, 10),
  };
}

const today = (now: Date) => now.toISOString().slice(0, 10);

/**
 * Memories as the screens show them, newest first. Decision memories get what changed and Nova's prediction
 * from the saved what-ifs (the newest `DECISIONS_READ`); an older one shows without them. Forgotten memories
 * have no words and are never shown.
 */
export async function viewsOf(
  memories: readonly Memory[],
  deps: {
    companyId: string;
    decisions: Pick<ReturnType<typeof decisionReads>, 'decisionEvents'> & {
      /** S12.8.2: each saved what-if's call against what happened since; absent = not known. */
      outcomes?: (companyId: string) => Promise<{
        outcomes: { decisionEventId: string; laterRun: unknown; checks: OutcomeCheckView[] }[];
      }>;
    };
    now: Date;
  },
): Promise<MemoryView[]> {
  const needsDecisions = memories.some((m) => m.kind === 'decision' && m.source.eventId);
  const events = needsDecisions
    ? (
        await deps.decisions.decisionEvents(deps.companyId, {
          kinds: ['assumptions_saved'],
          limit: DECISIONS_READ,
        })
      ).events
    : [];
  const byId = new Map(events.map((e) => [e.id, e]));
  // A failed outcomes read leaves "What happened" unknown, never a failed page.
  const outcomes =
    needsDecisions && deps.decisions.outcomes
      ? (await deps.decisions.outcomes(deps.companyId).catch(() => ({ outcomes: [] }))).outcomes
      : [];
  const outcomeOf = new Map(outcomes.map((o) => [o.decisionEventId, o]));
  const day = today(deps.now);
  const outcomeFor = (eventId: string) => {
    const o = outcomeOf.get(eventId);
    if (!o) return {};
    const check = o.checks.at(-1) ?? null;
    return { outcome: check, tooEarly: check === null };
  };
  return memories
    .map((m) => {
      const e = m.source.eventId ? byId.get(m.source.eventId) : undefined;
      return memoryView(m, {
        today: day,
        freshness: freshnessOf(m, deps.now),
        decision: e
          ? { changed: changesInWords(e.changes), prediction: e.prediction, ...outcomeFor(e.id) }
          : null,
      });
    })
    .filter((v): v is MemoryView => v !== null);
}
