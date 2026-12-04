/**
 * S11.4.1 · What Nova's chat route sends the browser, and what the chat screens read. Types only, so the
 * browser bundle never pulls in Nova's library.
 *
 * The answer is the pipeline's own shape (`@stratiq/ai`, docs/ai/pipeline.md) with its bookkeeping left out:
 * the tool calls, token counts and cost stay on the server. `meta.standIn` stays, for the "practice mode" note.
 */
import type { Answer } from '@stratiq/ai';

export type NovaAnswer = Omit<Answer, 'meta'> & {
  meta: { model: string; standIn: boolean; promptVersion: string };
};

export type ChatErrorCode = 'rate_limited' | 'budget_reached' | 'internal';

/** One Server-Sent Event from `POST /api/nova/ask` (docs/ai/wiring.md, section 2). */
export type ChatEvent =
  /** First, for a signed-in member: the chat the question was saved in, so a failed answer keeps its chat. */
  | { type: 'chat'; conversationId: string }
  | { type: 'status'; stage: 'reading' | 'checking' | 'rewriting'; message: string }
  | { type: 'answer_delta'; text: string }
  /**
   * `conversationId` is null when nothing is saved (the practice tour); `messageId` is null then, and when
   * the answer could not be saved.
   */
  | {
      type: 'answer';
      conversationId: string | null;
      messageId: string | null;
      answer: NovaAnswer;
      /**
       * S11.4.3: true when an "Ask about this" question came from a page showing an earlier saved run, so the
       * answer used the newer numbers (Arnav, 2 Dec 2026: "Answer that number, say if it changed").
       */
      refreshed?: true;
      /**
       * Fix (5 Dec 2026): true on the first answer in a chat after newer numbers were saved than its earlier
       * answers read; those older figures no longer count (Arnav, 5 Dec 2026: "Two wordings").
       */
      newerSinceChat?: true;
    }
  | { type: 'error'; code: ChatErrorCode; message: string; conversationId: string | null };

/** A refusal before anything streams: signed out, a bad question, a limit, an unknown chat. */
export interface ChatRefusal {
  ok: false;
  code: string;
  message: string;
  errors?: Record<string, string>;
}

/** An earlier chat, for the lists. */
export interface ChatSummary {
  id: string;
  title: string;
  lastMessageAt: string;
}

/** One message of a reopened chat. */
export interface ChatMessageView {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  answer: NovaAnswer | null;
  /** S11.4.5: an answer's thumb from the person who asked, when they gave one. */
  rating?: 'up' | 'down' | null;
}
