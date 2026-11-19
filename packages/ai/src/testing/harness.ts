import type { AnswerChecker } from '../checker/contract';
import { InMemoryCheckerLog } from '../checker/contract';
import { FIXTURE_COMPANY_ID, FIXTURE_NOW, fixtureCompany } from '../fixtures/practice-run';
import type { FixtureOptions } from '../fixtures/practice-run';
import { StandInModel } from '../model/standin';
import type { ModelClient, ModelEvent, ModelRequest, ToolCall } from '../model/types';
import type { AskDeps } from '../pipeline/ask';
import { InMemoryRunReader } from '../run/reader';

/** Test helpers shared by the unit tests and the eval. Not exported from the package index. */

/** A model that plays back a fixed list of turns, whatever it is asked. For failure-path tests. */
export class ScriptedModel implements ModelClient {
  readonly id = 'scripted-test-model';
  readonly standIn = true;
  readonly requests: ModelRequest[] = [];
  private turn = 0;

  constructor(
    private readonly turns: ({ text: string } | { calls: Omit<ToolCall, 'id'>[] } | { refuse: true })[],
  ) {}

  async *stream(request: ModelRequest): AsyncIterable<ModelEvent> {
    this.requests.push(structuredClone({ ...request, signal: undefined }));
    const usage = { inputTokens: 1000, outputTokens: 200 };
    const t = this.turns[Math.min(this.turn, this.turns.length - 1)];
    this.turn += 1;
    if (!t || 'refuse' in t) {
      yield { type: 'done', stop: 'refusal', usage };
    } else if ('calls' in t) {
      for (const [i, c] of t.calls.entries())
        yield { type: 'tool_call', call: { ...c, id: `t${this.turn}_${i}` } };
      yield { type: 'done', stop: 'tool_use', usage };
    } else {
      yield { type: 'text_delta', text: t.text };
      yield { type: 'done', stop: 'end', usage };
    }
  }
}

export interface HarnessOptions {
  fixture?: FixtureOptions;
  model?: ModelClient;
  /** Leave out to use the real number checker. */
  checker?: AnswerChecker;
  now?: () => Date;
}

export function harness(
  o: HarnessOptions,
): AskDeps & { reader: InMemoryRunReader; checkerLog: InMemoryCheckerLog } {
  const reader = new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: fixtureCompany(o.fixture) });
  return {
    companyId: FIXTURE_COMPANY_ID,
    reader,
    model: o.model ?? new StandInModel(),
    ...(o.checker ? { checker: o.checker } : {}),
    now: o.now ?? (() => FIXTURE_NOW),
    checkerLog: new InMemoryCheckerLog(),
  };
}
