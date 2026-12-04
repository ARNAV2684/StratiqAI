/**
 * S12.2.1 · After a question is answered, Nova reads it for memories to suggest (docs/ai/memory-model.md).
 *
 * - One question, read once: a suggestion turned down (deleted) is never made again.
 * - Suggestions go to the chat's own person (ADR-0095: "Only the person who chatted" sees them), and only to
 *   someone who can keep them: the database refuses the rest (42501), and the job then stops quietly.
 * - Nothing close to a kept or suggested memory is suggested again (`ALREADY_KNOWN_AT`).
 * - The result names counts only, never a word of the chat.
 *
 * - S12.4.2: memory paused for the company (the database refuses the suggestion, code `memory_paused`): the
 *   run ends `skipped`, `paused`, with no throw and no retry. The chat sends no event while paused; this covers
 *   pause being switched on between the answer and the job.
 */
import { ALREADY_KNOWN_AT, captureOverlap, type MemoryCapturer } from './capture';

export interface MemoryCaptureRequest {
  companyId: string;
  conversationId: string;
  /** The question's message. */
  messageId: string;
}

export interface CaptureJobDeps {
  capturer: MemoryCapturer;
  /** The question and the chat's person, or null when it isn't a question of a shown chat of this company. */
  question(request: MemoryCaptureRequest): Promise<{ chatUserId: string; text: string } | null>;
  /** The words of the company's kept and suggested memories. */
  known(companyId: string): Promise<string[]>;
  propose(input: {
    companyId: string;
    chatUserId: string;
    conversationId: string;
    messageId: string;
    sentence: string;
    kind: 'plan' | 'assumption' | 'preference' | 'context';
    confidence: number;
  }): Promise<string>;
}

export type CaptureResult =
  | { status: 'skipped'; why: 'not_found' | 'nothing_to_suggest' | 'already_known' | 'paused' }
  | { status: 'not_allowed' }
  | { status: 'suggested'; count: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The event's data as a request, or null when it isn't one (three ids, nothing else read). */
export function readCaptureRequest(data: unknown): MemoryCaptureRequest | null {
  if (typeof data !== 'object' || data === null) return null;
  const { companyId, conversationId, messageId } = data as Record<string, unknown>;
  return [companyId, conversationId, messageId].every((id) => typeof id === 'string' && UUID.test(id))
    ? {
        companyId: companyId as string,
        conversationId: conversationId as string,
        messageId: messageId as string,
      }
    : null;
}

const isNoRight = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === '42501';
/** The store's refusal of a new memory while memory is paused (`@stratiq/db/memories`' `isMemoryPaused`). */
const isPaused = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'memory_paused';

export async function runCaptureJob(
  deps: CaptureJobDeps,
  request: MemoryCaptureRequest,
): Promise<CaptureResult> {
  const question = await deps.question(request);
  if (!question) return { status: 'skipped', why: 'not_found' };
  const captured = await deps.capturer.capture(question.text);
  if (captured.length === 0) return { status: 'skipped', why: 'nothing_to_suggest' };

  const known = await deps.known(request.companyId);
  const fresh = captured.filter((c) => !known.some((k) => captureOverlap(c.sentence, k) >= ALREADY_KNOWN_AT));
  if (fresh.length === 0) return { status: 'skipped', why: 'already_known' };

  let count = 0;
  for (const c of fresh) {
    try {
      await deps.propose({
        companyId: request.companyId,
        chatUserId: question.chatUserId,
        conversationId: request.conversationId,
        messageId: request.messageId,
        sentence: c.sentence,
        kind: c.kind,
        confidence: c.confidence,
      });
      count += 1;
    } catch (error) {
      // A viewer's chat: suggestions go only to people who can keep them.
      if (isNoRight(error)) return { status: 'not_allowed' };
      if (isPaused(error)) return { status: 'skipped', why: 'paused' };
      throw error;
    }
  }
  return { status: 'suggested', count };
}
