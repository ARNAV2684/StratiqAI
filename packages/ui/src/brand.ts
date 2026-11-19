/**
 * Brand words in one place (ADR-0029). Screens, emails and prompts read these values,
 * so renaming the assistant or the product is a one-line change. Never hard-code a name.
 */
export const PRODUCT_NAME = 'StratiqAI' as const;

/** What the assistant is called on screen. Arnav decides the final name in S2.1.1. */
export const AI_CFO_NAME: string = 'AI CFO';

/** The banner shown on every page of the practice company. We never say "sandbox". */
export const PRACTICE_BANNER_TEXT = 'Practice company · test data' as const;
