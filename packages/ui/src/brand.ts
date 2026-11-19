/**
 * Brand words in one place (ADR-0029). Screens, emails and prompts read these values,
 * so renaming the assistant or the product is a one-line change. Never hard-code a name.
 */
export const PRODUCT_NAME = 'StratiqAI' as const;

/** What the assistant is called on screen. A placeholder: Arnav decides the name later (ADR-0029, open). */
export const AI_CFO_NAME: string = 'AI CFO';

/** The banner shown on every page of the practice company. We never say "sandbox". */
export const PRACTICE_BANNER_TEXT = 'Practice company · test data' as const;
