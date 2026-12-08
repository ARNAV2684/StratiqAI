/**
 * S12.4.1, S12.8.1 · One memory as the screens show it: the Memory page, the "Want me to remember that?"
 * cards and the chips' pop-over. Built on the server from `@stratiq/db/memories`' `Memory`; the browser gets
 * only this shape (types only here, so no library reaches the bundle).
 *
 * Where it came from (S12.8.1, the three labels of S2.6.17):
 * - "You told me": the founder said it (a chat, "remember that…", the Memory page) or wrote it as a decision's
 *   reason in the Decision Lab;
 * - "Nova found": Nova's suggestion, or a chat summary Nova wrote;
 * - "You confirmed": a suggestion of Nova's the founder kept.
 *
 * Nothing here is worked out: the dates are the memory's own, and a decision's prediction is the one the
 * Decision Lab saved (S10.6.3), written in words by the screen as the decisions history does.
 */
import type { Memory, MemoryKind, MemorySourceKind } from '@stratiq/db/memories';
import type { Prediction } from '@stratiq/db/decisions';
import type { OutcomeCheckView } from './track-record';

export type MemoryOrigin = 'you_told_me' | 'nova_found' | 'you_confirmed';
export type MemoryFreshnessView = 'current' | 'outdated' | 'may_be_out_of_date';

export interface MemoryView {
  id: string;
  kind: MemoryKind;
  status: 'proposed' | 'confirmed' | 'edited';
  body: string;
  topic: string | null;
  /** The exact sentence it came from, when it came from a chat. */
  quote: string | null;
  origin: MemoryOrigin;
  sourceKind: MemorySourceKind;
  /** The chat it came from (a suggestion's card shows under that chat). */
  conversationId: string | null;
  /** The day it was kept (or suggested, for a suggestion): yyyy-mm-dd. */
  on: string;
  /** The day it was last edited, or null. */
  editedOn: string | null;
  freshness: MemoryFreshnessView;
  /** "That's no longer true" from this day (yyyy-mm-dd), or null while it holds. */
  endedOn: string | null;
  /** A newer statement replaced it ("the newer statement wins", S12.2.5). */
  replaced: boolean;
  /** A decision's own record: what changed and Nova's prediction on the save day. */
  decision: DecisionRecordView | null;
}

/**
 * A decision memory's record. S12.8.2 (chunk E): `outcome` is the newest month closed since the save (what its
 * what-if line called, what the bank held); `tooEarly` when no month has closed yet. Both absent when unknown.
 */
export interface DecisionRecordView {
  changed: string | null;
  prediction: Prediction | null;
  outcome?: OutcomeCheckView | null;
  tooEarly?: boolean;
}

/** What the screens need from the server besides the memories. */
export interface MemoryListAnswer {
  ok: true;
  practice: boolean;
  /** Everyone except viewers keeps, edits and forgets (Arnav, 3 Dec 2026: "Everyone except viewers"). */
  canEdit: boolean;
  /**
   * S12.4.2: memory is paused for the company (Arnav, 4 Dec 2026: "Both", "The whole company"): Nova keeps
   * nothing new and uses nothing; the chat stops looking for suggestions.
   */
  paused: boolean;
  /** Who last paused or resumed it, and the day (yyyy-mm-dd); null when it was never switched. */
  pause: PauseView | null;
  memories: MemoryView[];
}

/** S12.4.2 · The switch as the page shows it: "Paused by A. B. on 4 Dec". */
export interface PauseView {
  paused: boolean;
  by: string;
  on: string;
}

/** What `POST /api/memory/pause` answers. */
export type PauseAnswer = { ok: true; pause: PauseView } | { ok: false; message: string };

/** The memory acts' plain refusals (the route names no value and no memory's words). */
export const GONE = 'That memory isn’t there any more. Reload the page to see what Nova remembers now.';
export const NOT_ALLOWED = 'Viewers can see memories but not change them.';
export const PAUSED = 'Memory is paused, so nothing was saved. You can turn it back on from the Memory page.';
export const FAILED = 'That didn’t save. Try again in a moment.';

/** What `POST /api/memory/:id` takes. */
export type MemoryAction = 'keep' | 'edit' | 'forget' | 'turn_down';

export const KIND_LABEL: Record<MemoryKind, string> = {
  plan: 'Plan or goal',
  decision: 'Decision',
  assumption: 'Assumption',
  context: 'Background',
  preference: 'How you like answers',
  summary: 'Chat summary',
};

/** The page's filter buttons (Arnav, 4 Dec 2026: "Filter buttons, like decisions"). */
export const KIND_FILTERS: { id: 'all' | MemoryKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'plan', label: 'Plans & goals' },
  { id: 'decision', label: 'Decisions' },
  { id: 'assumption', label: 'Assumptions' },
  { id: 'context', label: 'Background' },
  { id: 'preference', label: 'How you like answers' },
  { id: 'summary', label: 'Chat summaries' },
];

export const ORIGIN_LABEL: Record<MemoryOrigin, string> = {
  you_told_me: 'You told me',
  nova_found: 'Nova found',
  you_confirmed: 'You confirmed',
};

export function originOf(m: Pick<Memory, 'status' | 'author' | 'source'>): MemoryOrigin {
  if (m.status === 'proposed') return 'nova_found';
  if (m.author.kind === 'nova') return 'you_confirmed';
  if (m.author.kind === 'member') return 'you_told_me';
  // The system's: a decision's reason is the founder's own words; a chat summary is Nova's.
  return m.source.kind === 'decision' ? 'you_told_me' : 'nova_found';
}

const day = (ts: string | null) => (ts ? ts.slice(0, 10) : null);

/**
 * A stored memory as the screens show it, or null when it has no words (a forgotten one) or isn't one the
 * screens show. `today` is yyyy-mm-dd; `freshness` comes from Nova's own rule (S12.3.5), worked out by the
 * caller on the server.
 */
export function memoryView(
  m: Memory,
  extra: {
    today: string;
    freshness: MemoryFreshnessView;
    decision?: DecisionRecordView | null;
  },
): MemoryView | null {
  if (m.status === 'forgotten' || !m.body) return null;
  const endedOn = m.validTo && m.validTo <= extra.today ? m.validTo : null;
  return {
    id: m.id,
    kind: m.kind,
    status: m.status,
    body: m.body,
    topic: m.topic,
    quote: m.source.quote,
    origin: originOf(m),
    sourceKind: m.source.kind,
    conversationId: m.source.conversationId,
    on: day(m.status === 'proposed' ? m.createdAt : (m.confirmedAt ?? m.createdAt))!,
    editedOn: day(m.editedAt),
    freshness: extra.freshness,
    endedOn,
    replaced: m.replacedById !== null,
    decision: m.kind === 'decision' ? (extra.decision ?? { changed: null, prediction: null }) : null,
  };
}

/** A chip's short name: the topic when there is one, else the first words ("hiring plan"). */
export function chipName(v: Pick<MemoryView, 'topic' | 'body'>, max = 32): string {
  const name = (v.topic ?? v.body).trim().replace(/[.!?]+$/, '');
  if (name.length <= max) return name;
  const cut = name.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
