import type { ProgressEvent, ProgressListener } from './stores';

/**
 * Progress for the "reading your books" screen and the admin console (S6.2.3, S7.2.6).
 *
 * A load sends a `ProgressEvent` when a step starts, after every stored page, and when it ends. The job
 * runner forwards them (for example to an Inngest realtime channel or a `sync_progress` row). This
 * module folds a stream of events into the picture a screen needs.
 */
export interface StepProgress {
  step: string;
  status: 'waiting' | 'reading' | 'done';
  count: number;
}

export interface ProgressSnapshot {
  job: string;
  steps: StepProgress[];
  stepsDone: number;
  stepCount: number;
  /** 0–1: finished steps over all steps. Object counts are unknown in advance, so steps are the measure. */
  fraction: number;
  /** The step being read now, or null before the start and after the end. */
  current: string | null;
  totalCount: number;
  finished: boolean;
}

/** Fold events (in the order they were sent) into a snapshot. `order` lists the job's steps. */
export function progressSnapshot(
  job: string,
  order: readonly string[],
  events: readonly ProgressEvent[],
): ProgressSnapshot {
  const steps = new Map<string, StepProgress>(
    order.map((step) => [step, { step, status: 'waiting', count: 0 }]),
  );
  for (const event of events) {
    if (event.job !== job) continue;
    const step = steps.get(event.step) ?? { step: event.step, status: 'waiting', count: 0 };
    step.count = event.count;
    step.status = event.status === 'done' || event.status === 'skipped' ? 'done' : 'reading';
    steps.set(event.step, step);
  }
  const list = [...steps.values()];
  const stepsDone = list.filter((s) => s.status === 'done').length;
  return {
    job,
    steps: list,
    stepsDone,
    stepCount: list.length,
    fraction: list.length === 0 ? 1 : stepsDone / list.length,
    current: list.find((s) => s.status === 'reading')?.step ?? null,
    totalCount: list.reduce((sum, s) => sum + s.count, 0),
    finished: list.length > 0 && stepsDone === list.length,
  };
}

/** Send each event to several listeners. A listener that throws never stops the load. */
export function fanOutProgress(...listeners: (ProgressListener | undefined)[]): ProgressListener {
  return async (event) => {
    for (const listener of listeners) {
      if (!listener) continue;
      try {
        await listener(event);
      } catch {
        // Progress is best effort: the data load matters more than the progress bar.
      }
    }
  };
}
