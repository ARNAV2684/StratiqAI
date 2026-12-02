/**
 * S11.3.4 (chunk J) · Every draft Nova's number checker blocked, kept for review (`@stratiq/db`
 * `nova_checker_failures`, pgTAP 0021). The pipeline calls the hook it is given (`AskDeps.checkerLog`); this
 * one saves the record against the chat it was asked in.
 *
 * - The practice tour saves nothing: its questions have no chat, so there is nothing to log against.
 * - Logging never stops the answer: a failure is reported (`onError`) and the founder still gets the checked
 *   answer, or "I don't have that yet".
 */
import type { CheckerFailureRecord, CheckerLog } from '@stratiq/ai';
import type { BlockedDraft, Json } from '@stratiq/db';

export function blockedDraftLog(
  save: (draft: BlockedDraft) => Promise<void>,
  onError?: (error: unknown) => void,
): CheckerLog {
  return {
    async record(e: CheckerFailureRecord) {
      if (!e.conversationId) return;
      try {
        await save({
          companyId: e.companyId,
          conversationId: e.conversationId,
          question: e.question,
          draft: e.draft,
          failures: e.failures as unknown as Json[],
          attempt: e.attempt,
          model: e.model,
          promptVersion: e.promptVersion,
        });
      } catch (error) {
        onError?.(error);
      }
    },
  };
}
