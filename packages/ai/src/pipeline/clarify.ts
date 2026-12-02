/**
 * S11.8.3 · The clarifying question. When a what-if leaves out a detail the answer depends on, Nova
 * asks one multiple-choice question before reading any numbers (Fuelfinance's pattern, from the
 * competitor study). Fixed rules, so it costs nothing and is the same every time; the system prompt
 * carries the same rule for the cases these miss.
 *
 * Options hold no numbers: a number in an option would be one the founder never typed and no saved
 * run holds, and the number checker would rightly refuse it.
 */

export interface Clarification {
  question: string;
  /** Two to four short options, the most likely first. */
  options: string[];
}

export const CLARIFY_QUESTIONS = {
  hire: {
    question: 'Who are you thinking of hiring?',
    options: ['A single engineer', 'A small engineering team', 'A salesperson', 'Someone else'],
  },
  // S11.8.7, Arnav, 2 Dec 2026: "Ask once, founder types it". Nova never guesses a salary.
  hire_cost: {
    question:
      'What will each person cost a month, all in? Type the amount and I will try it on your numbers.',
    options: ["I'll type the amount", "I'm not sure yet"],
  },
  revenue_drop: {
    question: 'How big a drop should I look at?',
    options: ['The Worst case on your forecast', 'A small dip', 'A big drop', "I'll say how much"],
  },
  change_spend: {
    question: 'Which spending are you thinking of cutting?',
    options: ['Payroll', 'Software and tools', 'Marketing', 'Everything a little'],
  },
  change_price: {
    question: 'How big a price change do you have in mind?',
    options: ['A small increase', 'A big increase', 'A price cut', "I'll say how much"],
  },
  raise_money: {
    question: 'What kind of raise do you have in mind?',
    options: ['A small bridge round', 'A full seed round', "I'll say how much"],
  },
} as const satisfies Record<string, Clarification>;

export type ClarifyKind = keyof typeof CLARIFY_QUESTIONS;

const WHAT_IF =
  /\bwhat if\b|\bsuppose\b|\bwhat happens if\b|\bshould (?:we|i)\b|\bcan (?:we|i) afford\b|\bif (?:we|i)\b/i;

/** A size or count the founder already gave: a digit, a number word, "a/an <role>", or "the worst case". */
const SIZED =
  /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|half|double|twice|single|a couple|few|several)\b|\bworst\b|\bbest\b|\bcustom\b/i;
const ROLE =
  /\b(?:an?|the)\s+(?:new\s+)?(?:engineer|developer|designer|salesperson|sales rep|marketer|cfo|cto|coo|pm|product manager|recruiter|account executive|ae|sdr|contractor|intern)s?\b/i;

const RULES: { kind: ClarifyKind; re: RegExp; sizedByRole?: boolean }[] = [
  {
    kind: 'hire',
    re: /\bhir(?:e|es|ed|ing)\b|\bnew hires?\b|\bheadcount\b|\bafford\b.{0,40}\b(?:engineers?|developers?|designers?|salespe(?:rson|ople)|sales reps?|marketers?|recruiters?|people|staff|employees?|contractors?|interns?)\b/i,
    sizedByRole: true,
  },
  {
    kind: 'revenue_drop',
    re: /\b(?:revenue|sales|mrr|income)\b.{0,30}\b(?:drops?|dropped|falls?|fell|goes down|went down|declines?|shrinks?|halves)\b|\blose (?:a|our) (?:big |biggest |top )?customers?\b/i,
  },
  {
    kind: 'change_spend',
    re: /\b(?:cut|reduce|lower|trim|slash)\b.{0,20}\b(?:costs?|spend(?:ing)?|expenses?|burn)\b/i,
  },
  {
    kind: 'change_price',
    re: /\b(?:raise|increase|lower|cut|change)\b.{0,15}\bprices?\b|\bpric(?:e|ing) (?:change|increase)\b/i,
  },
  {
    kind: 'raise_money',
    re: /\b(?:raise|raising)\b.{0,10}\b(?:money|funds|a round|capital|seed|series)\b|\bfundrais/i,
  },
];

/** The question was the founder's answer to one of these questions: never ask twice in a row. */
export function wasClarifying(previousAssistantText: string | undefined): boolean {
  if (!previousAssistantText) return false;
  return Object.values(CLARIFY_QUESTIONS).some((c) => previousAssistantText.startsWith(c.question));
}

/** The what-if rule a question matches, or undefined. A question about the past is about data. */
function whatIfRule(question: string): (typeof RULES)[number] | undefined {
  if (!WHAT_IF.test(question)) return undefined;
  if (/\b(?:did|was|were|last (?:month|year|quarter))\b/i.test(question)) return undefined;
  return RULES.find((rule) => rule.re.test(question));
}

/** A what-if (hiring, a revenue drop, cutting spend, prices, raising money), sized or not. */
export function isWhatIf(question: string): boolean {
  return whatIfRule(question) !== undefined;
}

/** A money amount the founder typed: "$10,000", "10k", "12,000 dollars". */
export const MONEY = /\$\s?\d|\b\d[\d,.]*\s*(?:k|thousand|dollars?|usd)\b/i;

/** A hiring what-if (S11.8.7): the one what-if Nova tries with the engine. */
export function isHireWhatIf(question: string): boolean {
  return whatIfRule(question)?.kind === 'hire';
}

/**
 * The hiring what-if a question belongs to: the question itself, or the founder's earlier question when
 * this one answers Nova's "What will each person cost a month?". Undefined when it is not a hire.
 */
export function hireWhatIfAsked(
  question: string,
  history: readonly { role: 'user' | 'assistant'; text: string }[] = [],
): string | undefined {
  if (isHireWhatIf(question)) return question;
  const lastAssistant = history.filter((t) => t.role === 'assistant').at(-1)?.text;
  if (!lastAssistant?.startsWith(CLARIFY_QUESTIONS.hire_cost.question)) return undefined;
  const earlier = history.filter((t) => t.role === 'user').at(-1)?.text;
  return earlier && isHireWhatIf(earlier) ? `${earlier} ${question}` : undefined;
}

/** One multiple-choice question when a what-if is missing a detail, otherwise `null`. */
export function needsClarifying(question: string, previousAssistantText?: string): Clarification | null {
  if (wasClarifying(previousAssistantText)) return null;
  const rule = whatIfRule(question);
  if (rule) {
    const sized = SIZED.test(question) || (rule.sizedByRole === true && ROLE.test(question));
    // A hire with its people but no cost: ask the cost once (S11.8.7).
    if (sized && rule.kind === 'hire' && !MONEY.test(question)) {
      const c = CLARIFY_QUESTIONS.hire_cost;
      return { question: c.question, options: [...c.options] };
    }
    if (sized) return null;
    const c = CLARIFY_QUESTIONS[rule.kind];
    return { question: c.question, options: [...c.options] };
  }
  return null;
}
