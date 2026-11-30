/**
 * "Ask about this" (S9.4.2): how a page opens Nova's chat with a question written in, not sent. The founder
 * reads it, changes it if they like, and presses send. `about` names the saved number the question is about
 * (run, metric, period, case), so S11 can ground the answer in it; today's chat uses the question only.
 */
import type { Scenario } from '@stratiq/mock-run';

export interface NovaPrefill {
  question: string;
  about: { run_id: string; metric: string; period: string; scenario: Scenario };
}

export const NOVA_PREFILL = 'nova:prefill';

export function prefillNova(detail: NovaPrefill): void {
  window.dispatchEvent(new CustomEvent<NovaPrefill>(NOVA_PREFILL, { detail }));
}
