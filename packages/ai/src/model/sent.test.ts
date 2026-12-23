// SEC5.B · What one question really sends to Anthropic, end to end: the pipeline, every tool and the real
// adapter, on a fake SDK client that keeps each request. docs/security/ai-data-flow.md says the same in words;
// when this test has to change, that page changes with it.
import { describe, expect, it } from 'vitest';
import { ask } from '../pipeline/ask';
import { harness } from '../testing/harness';
import { FIXTURE_COMPANY_ID } from '../testing/practice-run';
import { TOOL_DEFINITIONS } from '../tools/definitions';
import { AnthropicModelClient, type AnthropicLike } from './anthropic';

const CALLS: Record<string, unknown> = {
  get_metric: { metric: 'mrr' },
  get_series: { metric: 'mrr' },
  get_drivers: { metric: 'cash_burn' },
  find_name: { name: 'cloud' },
  get_source_rows: { rows_ref: 'cash_burn:2026-10:cloud-hosting' },
  get_scenarios: {},
  get_assumptions: {},
  get_decisions: {},
  get_sync_status: {},
  get_action_items: {},
  try_hire: { people: 1, monthly_cost_usd: 10_000 },
};

/** Calls every tool once, then answers. Keeps every request as it would leave the server. */
function recordingClient() {
  const sent: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        stream(params: Record<string, unknown>) {
          sent.push(structuredClone(params));
          const first = sent.length === 1;
          return {
            async *[Symbol.asyncIterator]() {},
            finalMessage: async () => ({
              content: first
                ? Object.entries(CALLS).map(([name, input], i) => ({
                    type: 'tool_use',
                    id: `t${i}`,
                    name,
                    input,
                  }))
                : [{ type: 'text', text: 'Your numbers are up to date.' }],
              stop_reason: first ? 'tool_use' : 'end_turn',
              usage: { input_tokens: 1, output_tokens: 1 },
            }),
          };
        },
      },
    },
  } as unknown as AnthropicLike;
  return { client, sent };
}

describe('what one question sends to Anthropic (SEC5.B)', () => {
  // Built here, so no key-shaped text sits in the repository.
  const key = ['sk', 'live', 'a1B2c3D4e5F6g7H8i9J0k1L2'].join('_');

  async function sentFor(question: string) {
    const { client, sent } = recordingClient();
    await ask(
      { question, conversationId: 'chat-7f3a', history: [{ role: 'user', text: `My key is ${key}` }] },
      harness({ model: new AnthropicModelClient({ client }) }),
    );
    return sent;
  }

  it('covers every tool', () => {
    expect(Object.keys(CALLS).sort()).toEqual(TOOL_DEFINITIONS.map((d) => d.name).sort());
  });

  it('sends the instructions, the tools, the chat and the tool results, and no other field', async () => {
    const sent = await sentFor('How is our MRR?');
    expect(sent).toHaveLength(2);
    for (const params of sent)
      expect(Object.keys(params).sort()).toEqual([
        'betas',
        'cache_control',
        'fallbacks',
        'max_tokens',
        'messages',
        'model',
        'output_config',
        'system',
        'tools',
      ]);
    const results = (sent[1]!.messages as { content: unknown }[]).at(-1)!.content as { type: string }[];
    expect(results).toHaveLength(TOOL_DEFINITIONS.length);
    expect(results.every((r) => r.type === 'tool_result')).toBe(true);
  });

  it('never sends the company’s id, the chat’s id or a key someone pasted', async () => {
    const all = JSON.stringify(await sentFor('How is our MRR?'));
    expect(all).toContain('How is our MRR?');
    expect(all).not.toContain(FIXTURE_COMPANY_ID);
    expect(all).not.toContain('chat-7f3a');
    expect(all).not.toContain(key);
  });
});
