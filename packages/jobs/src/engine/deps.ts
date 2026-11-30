/** The engine run job's database side (S8.4.4): the loader's source and the save, with the server's own key. */
import type { Db, Json } from '@stratiq/db';
import { parsePrediction, storedToCustomInputs, type StoredWhatIf } from '@stratiq/db/decisions';
import { loadEngineInputs, supabaseEngineInputSource } from './load';
import type { EngineRunDeps, EngineRunRecord, SavedWhatIf } from './run';
import {
  VersionTaken,
  type CustomChangeRecord,
  type RefusalKind,
  type SaveWhatIfDeps,
  type SavedCustomChange,
} from './save-what-if';

/** S10.2.1 · The company's newest saved what-if version (`assumption_sets`), as the engine's Custom inputs. */
export function supabaseSavedWhatIf(db: Db): (companyId: string) => Promise<SavedWhatIf | null> {
  const latest = supabaseLatestVersion(db);
  return async (companyId) => {
    const found = await latest(companyId);
    return found === null ? null : { version: found.version, inputs: storedToCustomInputs(found.stored) };
  };
}

/** A run and its results in `save_engine_run`'s (and `save_custom_change`'s) own field names. */
function runArgs(run: EngineRunRecord): { p_run: Json; p_results: Json } {
  return {
    p_run: {
      company_id: run.companyId,
      trigger: run.trigger,
      status: run.status,
      as_of: run.asOf,
      data_version: run.dataVersion,
      rules_version: run.rulesVersion,
      assumptions_version: run.assumptionsVersion,
      input_hash: run.inputHash,
      error: run.error,
    },
    p_results: run.results.map((r) => ({
      metric: r.metric,
      period: r.period,
      scenario: r.scenario,
      value: r.value,
      unit: r.unit,
      label: r.label,
      sources: r.sources,
    })) as Json,
  };
}

/** Saves a run with all its results and their sources in one call: `save_engine_run` is one transaction. */
export function supabaseSaveEngineRun(db: Db): (run: EngineRunRecord) => Promise<string> {
  return async (run) => {
    const { data, error } = await db.rpc('save_engine_run', runArgs(run));
    // The code only: a database message can quote the values it refused.
    if (error || typeof data !== 'string')
      throw new Error(`engine.save: the run could not be saved (${error?.code ?? 'no run ID'})`);
    return data;
  };
}

/**
 * "Someone saved a version in between": the save's own code, 40001 ("try again"). Under its lock nothing
 * else means a clash; a duplicate key (23505) is a real fault and must not be retried as one (review).
 */
const VERSION_TAKEN = '40001';

/**
 * S10.2.2 · Saves a what-if with its reason in one call: `save_custom_change` writes the version, the run
 * and the history entry with Nova's prediction, all or nothing. The client must name the person in its
 * `x-sq-actor` header (the database checks it is the person saving).
 */
export function supabaseSaveCustomChange(db: Db): (change: CustomChangeRecord) => Promise<SavedCustomChange> {
  return async (change) => {
    const { data, error } = await db.rpc('save_custom_change', {
      p_company_id: change.companyId,
      p_actor_id: change.actorId,
      p_version: change.version,
      p_inputs: change.inputs as unknown as Json,
      p_reason: change.reason,
      ...runArgs(change.run),
    });
    if (error?.code === VERSION_TAKEN) throw new VersionTaken();
    // The code only: a database message can quote a reason or a rate.
    if (error) throw new Error(`engine.save: the what-if could not be saved (${error.code})`);
    const answer = (data ?? {}) as Record<string, unknown>;
    const strings = ['assumption_set_id', 'engine_run_id', 'decision_event_id'];
    if (
      typeof answer.version !== 'number' ||
      strings.some((k) => typeof answer[k] !== 'string') ||
      !Array.isArray(answer.changes)
    )
      throw new Error('engine.save: the what-if could not be saved (no answer)');
    return {
      version: answer.version,
      assumptionSetId: answer.assumption_set_id as string,
      engineRunId: answer.engine_run_id as string,
      decisionEventId: answer.decision_event_id as string,
      changes: answer.changes as string[],
      prediction: parsePrediction(answer.prediction),
    };
  };
}

/** A refused save in the audit log (S10.1.4): which checks failed, never what was typed. */
export function supabaseLogRefusal(
  db: Db,
): (companyId: string, actorId: string, why: RefusalKind[]) => Promise<void> {
  // The person is named by the client's `x-sq-actor` header, as for every write the server makes for them.
  return async (companyId, _actorId, why) => {
    const { error } = await db.rpc('audit_event', {
      p_action: 'what_if.save_refused',
      p_table_name: 'assumption_sets',
      p_company_id: companyId,
      p_details: { refused: why },
    });
    if (error) throw new Error(`audit: the refused save could not be logged (${error.code})`);
  };
}

/** The version in use (`assumption_sets`' newest), as stored. */
export function supabaseLatestVersion(
  db: Db,
): (companyId: string) => Promise<{ version: number; stored: StoredWhatIf } | null> {
  return async (companyId) => {
    const { data, error } = await db
      .from('assumption_sets')
      .select('version, revenue_growth_ppm, cost_growth_ppm, cap_first_year_ppm, cap_second_year_ppm, hires')
      .eq('company_id', companyId)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`engine.load: the saved what-if could not be read (${error.code})`);
    if (data === null) return null;
    const { version, ...stored } = data;
    return { version, stored };
  };
}

/** The person's role in the company, or null when they're not in it. */
export function supabaseRoleOf(db: Db): (companyId: string, actorId: string) => Promise<string | null> {
  return async (companyId, actorId) => {
    const { data, error } = await db
      .from('memberships')
      .select('role')
      .eq('company_id', companyId)
      .eq('user_id', actorId)
      .maybeSingle();
    if (error) throw new Error(`engine.load: the person's role could not be read (${error.code})`);
    return data?.role ?? null;
  };
}

/**
 * Everything a save needs, with the server's own key. Pass a client made for the person saving (its
 * `x-sq-actor` header names them), so the audit log and the database's own checks name the right person.
 */
export function saveWhatIfDeps(db: Db): SaveWhatIfDeps {
  const source = supabaseEngineInputSource(db);
  return {
    roleOf: supabaseRoleOf(db),
    latestVersion: supabaseLatestVersion(db),
    load: (companyId) => loadEngineInputs(source, companyId),
    saveCustomChange: supabaseSaveCustomChange(db),
    logRefusal: supabaseLogRefusal(db),
  };
}

export function engineRunDeps(db: Db): EngineRunDeps {
  const source = supabaseEngineInputSource(db);
  return {
    load: (companyId) => loadEngineInputs(source, companyId),
    savedWhatIf: supabaseSavedWhatIf(db),
    save: supabaseSaveEngineRun(db),
  };
}
