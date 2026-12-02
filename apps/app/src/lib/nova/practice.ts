/**
 * S11.4.1 · The practice company in Nova's chat. Its books never sync and its run is fixed on 19 Nov 2026,
 * so its clock is fixed too: the morning after that run, as the question bank reads it
 * (`packages/ai/src/testing/engine-source.ts`). Otherwise every practice answer would say the data
 * "hasn't been refreshed recently" ("how sure", S11.8.2) only because the calendar moved on.
 */
import { practiceRun } from '@stratiq/mock-run';

export const PRACTICE_NOW = new Date(`${practiceRun.company.data_as_of}T09:00:00Z`);
PRACTICE_NOW.setUTCDate(PRACTICE_NOW.getUTCDate() + 1);
