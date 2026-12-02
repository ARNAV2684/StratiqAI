/**
 * S10 chunk F (S10.3.3) · What the save door answers, from the server's save (`saveWhatIf`, chunk D). The save
 * itself checks the person (owner or admin), the what-if, the reason (3 to 500 characters) and that something
 * changed, all refused in plain words (Arnav, 2 Dec 2026: "3 to 500 characters", "Refuse it, say nothing
 * changed"); here its outcome only becomes a reply.
 */
import type { Prediction } from '@stratiq/db/decisions';
import { changesInWords } from './history';

/** The save's outcome, as `saveWhatIf` returns it (only what the reply uses). */
export type SaveOutcome =
  | {
      status: 'saved';
      version: number;
      savedAfterVersion: number | null;
      changes: string[];
      prediction: Prediction | null;
    }
  | { status: 'refused'; problems: string[] }
  | { status: 'clash'; message: string };

export interface SaveReply {
  status: number;
  body:
    | {
        ok: true;
        version: number;
        /** A version someone else saved meanwhile, for "Saved after version N, which A. saved meanwhile". */
        savedAfterVersion: number | null;
        changed: string | null;
        prediction: Prediction | null;
      }
    | { ok: false; problems: string[] };
}

export function saveReply(outcome: SaveOutcome): SaveReply {
  if (outcome.status === 'saved')
    return {
      status: 200,
      body: {
        ok: true,
        version: outcome.version,
        savedAfterVersion: outcome.savedAfterVersion,
        changed: changesInWords(outcome.changes),
        prediction: outcome.prediction,
      },
    };
  if (outcome.status === 'clash') return { status: 409, body: { ok: false, problems: [outcome.message] } };
  return { status: 422, body: { ok: false, problems: outcome.problems } };
}

/** What the server's save is asked to do. */
export interface SaveRequest {
  companyId: string;
  actorId: string;
  whatIf: unknown;
  reason: unknown;
}

/**
 * The save request for a signed-in person: their own company and their own login, from the server's session
 * only. Whatever the body names as a person or a company (`actorId`, `companyId`, `userId`…) is ignored, so
 * nobody can save as someone else or for another company (coordinator's condition, 2 Dec 2026).
 */
export function saveRequestFor(member: { userId: string; companyId: string }, body: unknown): SaveRequest {
  const sent = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  return { companyId: member.companyId, actorId: member.userId, whatIf: sent.whatIf, reason: sent.reason };
}

/** The practice tour saves nothing (S10 chunk F's briefing, as for Nova's chats). */
export const PRACTICE_SAVE_OFF = 'Practice tour: saving is off.';
