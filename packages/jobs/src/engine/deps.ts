/** The engine run job's database side (S8.4.4): the loader's source and the save, with the server's own key. */
import type { Db, Json } from '@stratiq/db';
import { loadEngineInputs, supabaseEngineInputSource } from './load';
import type { EngineRunDeps, EngineRunRecord } from './run';

/** Saves a run with all its results and their sources in one call: `save_engine_run` is one transaction. */
export function supabaseSaveEngineRun(db: Db): (run: EngineRunRecord) => Promise<string> {
  return async (run) => {
    const { data, error } = await db.rpc('save_engine_run', {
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
    });
    // The code only: a database message can quote the values it refused.
    if (error || typeof data !== 'string')
      throw new Error(`engine.save: the run could not be saved (${error?.code ?? 'no run ID'})`);
    return data;
  };
}

export function engineRunDeps(db: Db): EngineRunDeps {
  const source = supabaseEngineInputSource(db);
  return {
    load: (companyId) => loadEngineInputs(source, companyId),
    save: supabaseSaveEngineRun(db),
  };
}
