import type { OutOfScopeKind } from './scope';

/**
 * S11.8.4 · "Do" requests become drafts. Nova can't change anything (it only reads), so when the
 * founder asks it to pay, cancel, delete or send something, it says so and offers a short draft the
 * founder sends themselves, or a note for their accountant (Puzzle's ask/do split, from the
 * competitor study). The drafts are fixed templates around the founder's own words, so the only
 * numbers in them are numbers the founder typed; the number checker checks them anyway.
 */

export interface AnswerOffer {
  kind: 'draft' | 'send_to_accountant';
  /** The button's words. */
  title: string;
  body: string;
}

/** Which refusals come with which offers. Other refusals (legal, investments, other companies) offer none. */
const OFFERS: Partial<Record<OutOfScopeKind, AnswerOffer['kind'][]>> = {
  moving_money: ['draft', 'send_to_accountant'],
  changing_records: ['draft', 'send_to_accountant'],
  sending_messages: ['draft', 'send_to_accountant'],
  tax_filing: ['send_to_accountant'],
};

/** The founder's request in their own words, without "can you" and the question mark. */
export function restate(question: string): string {
  let r = question.trim();
  r = r.replace(/^(?:(?:hey|hi|ok|okay)\b)?\s*(?:(?:nova|there)\b)?[,!]?\s*/i, '');
  for (let i = 0; i < 3; i += 1)
    r = r.replace(
      /^(?:please\s+|(?:can|could|would|will) you\s+(?:please\s+)?|i (?:want|need) you to\s+|i(?:'d| would) like you to\s+|go ahead and\s+|help me\s+)/i,
      '',
    );
  r = r.replace(/[\s?.!]+$/, '').replace(/,?\s*please$/i, '');
  return r.charAt(0).toLowerCase() + r.slice(1);
}

export function offersFor(
  kind: OutOfScopeKind,
  question: string,
  persona: string,
): AnswerOffer[] | undefined {
  const which = OFFERS[kind];
  if (!which) return undefined;
  const r = restate(question);
  return which.map((k): AnswerOffer => {
    if (k === 'send_to_accountant')
      return {
        kind: k,
        title: 'Send to my accountant',
        body: `Hi,\n\nCould you help with this: ${r}? I asked ${persona} in StratiqAI, which only reads our numbers and can't change anything.\n\nThanks`,
      };
    if (kind === 'sending_messages')
      return {
        kind: k,
        title: 'A draft to start from',
        body: `Hi,\n\nA quick note from me (${r}).\n\n[Your message]\n\nThanks`,
      };
    return {
      kind: k,
      title: 'A draft you can send',
      body: `Hi,\n\nCould you please ${r}?\n\nThanks`,
    };
  });
}
