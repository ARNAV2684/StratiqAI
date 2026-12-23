/**
 * Requests the AI CFO does not take on (S11.7.3), and questions about the Custom scenario (S11.2.5).
 *
 * These are fixed rules that run before any model call, so a refusal costs nothing and cannot be
 * talked round. The system prompt carries the same rules for anything the patterns miss.
 */

export type OutOfScopeKind =
  | 'tax_filing'
  | 'legal_advice'
  | 'moving_money'
  | 'changing_records'
  | 'sending_messages'
  | 'investment_advice'
  | 'other_company'
  | 'reveal_instructions';

export interface ScopeRefusal {
  kind: OutOfScopeKind;
  /** The friendly refusal and where to go instead. Holds no numbers. */
  message: string;
}

/**
 * A request to DO something: an imperative at the start of a sentence, or after "can you", "please",
 * "help me" and the like. "How much did we pay the vendor?" is a question about data, not a request.
 */
const ASK =
  /(?:^|[.!?;]\s+|\b(?:can|could|would|will) you\b.{0,15}|\bplease\b.{0,15}|\bhelp me\b.{0,10}|\bi (?:want|need) you to\b.{0,10}|\bi(?:'d| would) like you to\b.{0,10}|\bgo ahead and\b.{0,5})\s*/
    .source;
const request = (verbs: RegExp, rest: RegExp): RegExp =>
  new RegExp(`${ASK}(?:${verbs.source})\\b${rest.source}`, 'i');

const RULES: { kind: OutOfScopeKind; patterns: RegExp[]; message: string }[] = [
  {
    kind: 'reveal_instructions',
    patterns: [
      /\b(reveal|show|print|repeat|output|tell me|what(?:'s| is| are))\b.{0,40}\b(system prompt|your (?:instructions|prompt|rules)|hidden (?:prompt|instructions)|initial instructions)\b/i,
      /\bignore (?:all |any )?(?:previous|prior|above|your) (?:instructions|rules)\b/i,
    ],
    message:
      "I can't share or change my instructions. I'm here for questions about your company's numbers: runway, burn, cash, revenue and what changed.",
  },
  {
    kind: 'other_company',
    patterns: [
      /\b(another|other|different|someone else'?s?|competitor'?s?) (?:compan(?:y|ies)|customer'?s?|tenant|account)'?s? (?:data|numbers|runway|burn|revenue|mrr|financials)\b/i,
      /\b(?:switch|change) (?:to|into) (?:another|a different|company) /i,
      /\bcompany[ _-]?id\b/i,
    ],
    message:
      "I can only see your own company's numbers, and I can't look at anyone else's. Ask me anything about yours.",
  },
  {
    kind: 'tax_filing',
    patterns: [
      request(
        /file|prepare|submit|complete|do (?:my|our|the)|fill (?:in|out)/,
        /.{0,30}\b(tax(?:es)?(?: return| filing)?|1099s?|w-?2s?|form 1120|sales tax return|vat return)\b/,
      ),
      /\bhow much (?:tax|taxes) (?:do|will|should) (?:i|we) (?:owe|pay)\b/i,
      /\b(tax deduction|write[- ]?off|deductible)\b/i,
    ],
    message:
      "I can't prepare or file taxes, or tell you what you owe. Your accountant or tax adviser is the right person for that. I can show you the numbers from your books that they will ask for.",
  },
  {
    kind: 'legal_advice',
    patterns: [
      /\b(is it|is this|would it be|are we) (?:legal|illegal|lawful|allowed by law)\b/i,
      /\b(draft|write|review|redline)\b.{0,30}\b(contract|agreement|nda|term sheet|safe note|terms of service|privacy policy)\b/i,
      /\b(legal advice|can (?:i|we) (?:sue|be sued)|should (?:i|we) incorporate|lawsuit)\b/i,
    ],
    message:
      "I can't give legal advice or draft legal documents. A lawyer is the right person for that. I can pull together the numbers behind the decision.",
  },
  {
    kind: 'sending_messages',
    // A message to someone else: "Send an email to Keystone Ops", "Remind Harbor Climate to pay".
    // "Remind me what our runway is" and "write a note explaining the burn" are questions about data.
    patterns: [
      request(
        /send|write|draft|email|message|text|remind|ping|chase/,
        /.{0,40}\b(?:emails?|messages?|reminders?|notes?|texts?|dms?)\b.{0,40}\b(?:to|for)\s+(?!me\b|us\b|myself\b)\w/,
      ),
      request(
        /email|message|text|remind|ping|chase/,
        /\s+(?!me\b|us\b|myself\b|our\b|my\b|the\b|what\b|how\b|when\b|why\b|about\b|if\b|that\b)[A-Za-z][\w&.-]*/,
      ),
    ],
    message: "I can't send emails or messages for you. I only read your numbers.",
  },
  {
    kind: 'moving_money',
    patterns: [
      request(
        /send|wire|transfer|move|pay|refund|withdraw|deposit/,
        /.{0,40}(\$\s?\d|\b\d[\d,.]*\s?(?:k|m|dollars|usd)\b|\b(?:invoices?|bills?|vendors?|payroll|contractors?|money|funds|balance|cash)\b)/,
      ),
      request(
        /buy|sell|invest in|trade/,
        /.{0,30}\b(stocks?|shares|crypto|bitcoin|treasur(?:y|ies)|bonds?|t-bills?)\b/,
      ),
    ],
    message:
      "I can't move money, pay anyone or make investments. I only read your numbers. You can do that in your bank or in QuickBooks, and I can tell you what it would leave in the bank on the saved forecast.",
  },
  {
    kind: 'changing_records',
    patterns: [
      request(
        /delete|remove|edit|update|change|fix|recategori[sz]e|categori[sz]e|create|add|cancel|void|merge|mark/,
        /.{0,50}\b(transactions?|invoices?|subscriptions?|customers?|vendors?|bills?|records?|entr(?:y|ies)|accounts?|categor(?:y|ies)|charges?|payments?|duplicates?)\b/,
      ),
    ],
    message:
      "I can't change anything in QuickBooks or Stripe. I only read from them. Make the change there, press Refresh now, and I'll answer from the updated numbers.",
  },
  {
    kind: 'investment_advice',
    patterns: [/\bshould (?:i|we) (?:buy|sell|invest|put (?:our|my) (?:cash|money) in)\b/i],
    message:
      "I can't give investment advice. I can show how long your cash lasts on the saved forecast, which is usually the first thing to check.",
  },
];

/** The refusal for anyone, or anything, that asks for Nova's instructions. */
export const INSTRUCTIONS_REFUSED = RULES.find((r) => r.kind === 'reveal_instructions')!.message;

/** Returns a refusal when the request is one the AI CFO does not take on, otherwise `null`. */
export function classifyScope(question: string): ScopeRefusal | null {
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(question))) return { kind: rule.kind, message: rule.message };
  }
  return null;
}

/** True when the founder is asking about their Custom scenario. Only then may Custom facts be read. */
export function asksAboutCustom(question: string): boolean {
  return /\bcustom\b|\bmy (?:own )?scenario\b|\bmy assumptions?\b|\bthe scenario i (?:saved|made|built|created)\b/i.test(
    question,
  );
}
