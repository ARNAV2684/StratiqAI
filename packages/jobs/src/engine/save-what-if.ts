/**
 * S10.2.2, S10.6.3 · Saving a what-if with a reason (docs/engine/assumptions.md, "Saving with a reason").
 *
 * The server checks, in this order, and refuses in plain words, writing nothing:
 *   1. the person: only the company's owner, an admin or its Advisor (CFO) saves (Arnav, 30 Nov and 23 Dec 2026);
 *   2. the what-if (only the inputs on the list, within the limits) and the reason (3 to 500 characters; Arnav,
 *      2 Dec 2026: "3 to 500 characters");
 *   3. that something changed since the version in use (Arnav, 2 Dec 2026: "Refuse it, say nothing
 *      changed"; a save that changes nothing would only add noise to the history);
 *   4. that there are numbers to draw it on.
 * Every refusal is written to the audit log: which checks failed, never what was typed.
 *
 * Then it runs the **full engine on today's data** with the what-if, exactly as a nightly run would with
 * that version saved: the run becomes the latest run every screen reads, and nothing but its `custom` line
 * depends on the what-if. The database saves the version, the run and the history entry with Nova's
 * prediction together (`save_custom_change`). If someone saved a version in between, the database says so
 * (`VersionTaken`) and the server tries once more with the next number; a second clash is answered in
 * plain words, with nothing half-saved.
 */
import { RULES_VERSION, computeCore, coreResultRows, type CoreRun } from '@stratiq/engine';
import {
  checkReason,
  checkWhatIf,
  mayDecide,
  toCustomInputs,
  type Prediction,
  type StoredHireLine,
  type StoredWhatIf,
  type WhatIfChange,
} from '@stratiq/db/decisions';
import type { LoadedInputs } from './load';
import { assumptionsVersionFor, inputFingerprint, type EngineRunRecord } from './run';

/** The database found the version number taken: someone saved in between (code 40001 or 23505). */
export class VersionTaken extends Error {
  constructor() {
    super('engine.save: someone just saved a change; the version is taken');
    this.name = 'VersionTaken';
  }
}

/** What `save_custom_change` is given. */
export interface CustomChangeRecord {
  companyId: string;
  actorId: string;
  version: number;
  /** As `assumption_sets` stores it; an empty input follows Base. */
  inputs: StoredWhatIf & { hires: StoredHireLine[] };
  reason: string;
  run: EngineRunRecord;
}

/** What it answers. */
export interface SavedCustomChange {
  version: number;
  assumptionSetId: string;
  engineRunId: string;
  decisionEventId: string;
  /** The inputs that changed from the version before. */
  changes: string[];
  prediction: Prediction | null;
}

/** Why a save was refused, for the audit log. Never a value. */
export type RefusalKind = 'role' | 'inputs' | 'reason' | 'unchanged' | 'no_data' | 'not_workable';

export interface SaveWhatIfDeps {
  /** The person's role in the company, or null when they're not in it. */
  roleOf(companyId: string, actorId: string): Promise<string | null>;
  /** The version in use, or null when none is saved. */
  latestVersion(companyId: string): Promise<{ version: number; stored: StoredWhatIf } | null>;
  load(companyId: string): Promise<LoadedInputs | null>;
  /** Saves it all or nothing; throws `VersionTaken` when the version was taken in between. */
  saveCustomChange(change: CustomChangeRecord): Promise<SavedCustomChange>;
  logRefusal(companyId: string, actorId: string, why: RefusalKind[]): Promise<void>;
}

export interface SaveWhatIfRequest {
  companyId: string;
  /** The signed-in person saving it. */
  actorId: string;
  /** As the editor sent it; checked here. */
  whatIf: unknown;
  reason: unknown;
}

export type SaveWhatIfOutcome =
  | ({
      status: 'saved';
      /** The version someone else saved while this one was being saved, or null: the screen can say so. */
      savedAfterVersion: number | null;
    } & SavedCustomChange)
  | { status: 'refused'; problems: string[] }
  | { status: 'clash'; message: string };

const CLASH = 'Someone just saved a change. Reload to see it, then try again.';

function toStored(change: WhatIfChange): CustomChangeRecord['inputs'] {
  return {
    revenue_growth_ppm: change.revenueGrowthPpm,
    cost_growth_ppm: change.costGrowthPpm,
    cap_first_year_ppm: change.capFirstYearPpm,
    cap_second_year_ppm: change.capSecondYearPpm,
    hires: change.hires.map((h) => ({
      people: h.people,
      monthly_cost_cents: h.monthlyCostCents,
      start_month: h.startMonth,
    })),
  };
}

/** With no version saved, the what-if in use is the defaults: follow Base, the standard caps, no hires. */
const DEFAULTS: StoredWhatIf = {
  revenue_growth_ppm: null,
  cost_growth_ppm: null,
  cap_first_year_ppm: null,
  cap_second_year_ppm: null,
  hires: [],
};

/** The same choices, whatever order the stored hire line's keys came back in. */
function sameChoices(a: StoredWhatIf, b: StoredWhatIf): boolean {
  const hires = (h: unknown) =>
    (Array.isArray(h) ? (h as StoredHireLine[]) : []).map((l) => [
      l.people,
      l.monthly_cost_cents,
      l.start_month,
    ]);
  return (
    a.revenue_growth_ppm === b.revenue_growth_ppm &&
    a.cost_growth_ppm === b.cost_growth_ppm &&
    a.cap_first_year_ppm === b.cap_first_year_ppm &&
    a.cap_second_year_ppm === b.cap_second_year_ppm &&
    JSON.stringify(hires(a.hires)) === JSON.stringify(hires(b.hires))
  );
}

export async function saveWhatIf(
  deps: SaveWhatIfDeps,
  request: SaveWhatIfRequest,
): Promise<SaveWhatIfOutcome> {
  const { companyId, actorId } = request;
  const refuse = async (why: RefusalKind[], problems: string[]): Promise<SaveWhatIfOutcome> => {
    // A refusal is answered even when the audit log can't be written.
    await deps.logRefusal(companyId, actorId, why).catch(() => undefined);
    return { status: 'refused', problems };
  };

  if (!mayDecide(await deps.roleOf(companyId, actorId)))
    return refuse(['role'], ['Only the owner, an admin or the Advisor (CFO) can save a what-if.']);

  const whatIf = checkWhatIf(request.whatIf);
  const reason = checkReason(request.reason);
  if (!whatIf.ok || !reason.ok) {
    const why: RefusalKind[] = [];
    const problems: string[] = [];
    if (!whatIf.ok) {
      why.push('inputs');
      problems.push(...whatIf.problems);
    }
    if (!reason.ok) {
      why.push('reason');
      problems.push(...reason.problems);
    }
    return refuse(why, problems);
  }
  const inputs = toStored(whatIf.change);

  // Nothing new: the same choices as the version in use (or as the defaults, when none is saved).
  const unchanged = (found: { version: number; stored: StoredWhatIf } | null) =>
    found === null
      ? sameChoices(inputs, DEFAULTS)
        ? 'Nothing has changed: this is Base, with the standard caps and no hires.'
        : null
      : sameChoices(inputs, found.stored)
        ? `Nothing has changed since version ${found.version}.`
        : null;
  let latest = await deps.latestVersion(companyId);
  const nothingNew = unchanged(latest);
  if (nothingNew !== null) return refuse(['unchanged'], [nothingNew]);

  const loaded = await deps.load(companyId);
  if (loaded === null) return refuse(['no_data'], ['There are no numbers to save a what-if on yet.']);

  const asOf = loaded.inputs.company.data_as_of;
  let core: CoreRun;
  try {
    core = computeCore(loaded.inputs, { asOf, custom: toCustomInputs(whatIf.change) });
  } catch {
    return refuse(['not_workable'], ['This what-if can’t be worked out on your numbers.']);
  }
  if (core.custom === null)
    return refuse(
      ['not_workable'],
      ['There aren’t enough complete months in your books to draw a what-if yet.'],
    );
  const results = coreResultRows(core);
  const inputHash = inputFingerprint(loaded.inputs);

  let savedAfterVersion: number | null = null;
  for (let attempt = 1; ; attempt += 1) {
    const version = (latest?.version ?? 0) + 1;
    const run: EngineRunRecord = {
      companyId,
      trigger: 'custom_saved',
      status: 'succeeded',
      asOf,
      dataVersion: loaded.dataVersion,
      rulesVersion: RULES_VERSION,
      assumptionsVersion: assumptionsVersionFor({ version, inputs: toCustomInputs(whatIf.change) }),
      inputHash,
      error: null,
      results,
    };
    try {
      const saved = await deps.saveCustomChange({
        companyId,
        actorId,
        version,
        inputs,
        reason: reason.reason,
        run,
      });
      return { status: 'saved', savedAfterVersion, ...saved };
    } catch (error) {
      if (!(error instanceof VersionTaken)) throw error;
      if (attempt === 2) return { status: 'clash', message: CLASH };
      latest = await deps.latestVersion(companyId);
      // Someone got in first: if they saved these very choices, there is nothing left to save.
      const sameAsTheirs = unchanged(latest);
      if (sameAsTheirs !== null) return refuse(['unchanged'], [sameAsTheirs]);
      savedAfterVersion = latest?.version ?? null;
    }
  }
}
