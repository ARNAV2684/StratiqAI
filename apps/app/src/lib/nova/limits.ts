/** The longest question Nova takes (docs/ai/wiring.md, section 2). Shared by the question box and the route. */
export const QUESTION_LIMIT = 2000;

/** How many earlier messages of a chat go with a new question (the newest ones), and their fact packs. */
export const HISTORY_TURNS = 12;

/** The longest earlier answer the practice tour sends back with a follow-up. */
export const PRACTICE_TURN_LIMIT = 4000;
