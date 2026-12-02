import { describe, expect, it } from 'vitest';
import { MODELS, costMicroUsd } from '../config';
import { TOOL_DEFINITIONS } from '../tools/definitions';
import { AnthropicModelClient, FALLBACK_BETA, createAnthropicModelClient } from './anthropic';
import type { AnthropicLike } from './anthropic';
import { collectTurn } from './types';
import type { ModelRequest } from './types';

type Params = Parameters<AnthropicLike['beta']['messages']['stream']>[0];

/** A fake SDK client: records the request and plays back one message. No network. */
function fakeClient(final: { content: unknown[]; stop_reason: string }, deltas: string[] = []) {
  const seen: { params?: Params; options?: unknown } = {};
  const client = {
    beta: {
      messages: {
        stream(params: Params, options?: unknown) {
          seen.params = params;
          seen.options = options;
          return {
            async *[Symbol.asyncIterator]() {
              for (const text of deltas)
                yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } };
            },
            async finalMessage() {
              return {
                ...final,
                usage: {
                  input_tokens: 900,
                  output_tokens: 120,
                  cache_read_input_tokens: 300,
                  cache_creation_input_tokens: 100,
                },
              };
            },
          };
        },
      },
    },
  } as unknown as AnthropicLike;
  return { client, seen };
}

const request = (over: Partial<ModelRequest> = {}): ModelRequest => ({
  purpose: 'answer',
  system: 'SYSTEM',
  messages: [{ role: 'user', content: 'How long is my runway?' }],
  tools: TOOL_DEFINITIONS,
  maxOutputTokens: 16_000,
  ...over,
});

describe('the Anthropic adapter (S11.2.3)', () => {
  it('builds no client without a key, so callers use the stand-in', async () => {
    expect(await createAnthropicModelClient(undefined)).toBeNull();
    expect(await createAnthropicModelClient('')).toBeNull();
    expect(await createAnthropicModelClient('   ')).toBeNull();
  });

  it('sends the answer model, the tools, medium effort and the refusal fallback; never forces a tool', async () => {
    const { client, seen } = fakeClient(
      { content: [{ type: 'text', text: 'Hi' }], stop_reason: 'end_turn' },
      ['Hi'],
    );
    const turn = await collectTurn(new AnthropicModelClient({ client }).stream(request()));
    expect(turn).toMatchObject({ text: 'Hi', stop: 'end', toolCalls: [] });
    const p = seen.params as Params & Record<string, unknown>;
    expect(p.model).toBe('claude-sonnet-5-5');
    expect(p.max_tokens).toBe(16_000);
    expect(p.system).toBe('SYSTEM');
    expect(p.tools).toHaveLength(10);
    expect(p.tools?.[0]).toMatchObject({
      name: 'get_metric',
      input_schema: { type: 'object', additionalProperties: false },
    });
    expect(p.output_config).toEqual({ effort: 'medium' });
    expect(p.betas).toEqual([FALLBACK_BETA]);
    expect(p.fallbacks).toBe('default');
    expect(p).not.toHaveProperty('tool_choice');
    expect(p).not.toHaveProperty('thinking');
    expect(p).not.toHaveProperty('temperature');
  });

  it('caches the fixed prompt and tools, so each further step of a question costs less', async () => {
    const { client, seen } = fakeClient(
      { content: [{ type: 'text', text: 'Hi' }], stop_reason: 'end_turn' },
      ['Hi'],
    );
    await collectTurn(new AnthropicModelClient({ client }).stream(request()));
    expect(seen.params?.cache_control).toEqual({ type: 'ephemeral' });
  });

  it('uses the cheaper model for background work, with no tools block when none are given', async () => {
    const { client, seen } = fakeClient({ content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn' });
    await collectTurn(
      new AnthropicModelClient({ client }).stream(request({ purpose: 'background', tools: [] })),
    );
    expect(seen.params?.model).toBe(MODELS.background);
    expect(seen.params).not.toHaveProperty('tools');
    expect(seen.params).not.toHaveProperty('fallbacks');
  });

  it('turns tool_use blocks into tool calls and reports usage', async () => {
    const content = [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'tool_use', id: 'toolu_1', name: 'get_metric', input: { metric: 'mrr' } },
      { type: 'tool_use', id: 'toolu_2', name: 'get_sync_status', input: {} },
    ];
    const { client } = fakeClient({ content, stop_reason: 'tool_use' });
    const turn = await collectTurn(new AnthropicModelClient({ client }).stream(request()));
    expect(turn.stop).toBe('tool_use');
    expect(turn.toolCalls).toEqual([
      { id: 'toolu_1', name: 'get_metric', input: { metric: 'mrr' } },
      { id: 'toolu_2', name: 'get_sync_status', input: {} },
    ]);
    // Cache writes are counted apart: Anthropic charges them at 1.25 times the input price.
    expect(turn.usage).toEqual({
      inputTokens: 900,
      outputTokens: 120,
      cacheReadTokens: 300,
      cacheWriteTokens: 100,
    });
    expect(turn.providerContent).toEqual(content);
  });

  it('replays the assistant turn unchanged and sends every tool result in one user message', async () => {
    const { client, seen } = fakeClient({
      content: [{ type: 'text', text: 'Done' }],
      stop_reason: 'end_turn',
    });
    const providerContent = [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'tool_use', id: 'toolu_1', name: 'get_metric', input: { metric: 'mrr' } },
    ];
    await collectTurn(
      new AnthropicModelClient({ client }).stream(
        request({
          messages: [
            { role: 'user', content: 'Q' },
            {
              role: 'assistant',
              text: '',
              toolCalls: [{ id: 'toolu_1', name: 'get_metric', input: { metric: 'mrr' } }],
              providerContent,
            },
            {
              role: 'tool_results',
              results: [
                { toolCallId: 'toolu_1', name: 'get_metric', content: '{"ok":true}', isError: false },
                { toolCallId: 'toolu_2', name: 'get_series', content: '{"ok":false}', isError: true },
              ],
            },
          ],
        }),
      ),
    );
    expect(seen.params?.messages).toEqual([
      { role: 'user', content: 'Q' },
      { role: 'assistant', content: providerContent },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'toolu_1', content: '{"ok":true}' },
          { type: 'tool_result', tool_use_id: 'toolu_2', content: '{"ok":false}', is_error: true },
        ],
      },
    ]);
  });

  it('never runs the tools of a refused or cut-off turn', async () => {
    for (const stop_reason of ['refusal', 'max_tokens']) {
      const { client } = fakeClient({
        content: [{ type: 'tool_use', id: 'toolu_1', name: 'get_metric', input: {} }],
        stop_reason,
      });
      const turn = await collectTurn(new AnthropicModelClient({ client }).stream(request()));
      expect(turn.stop).toBe(stop_reason);
      expect(turn.toolCalls).toEqual([]);
    }
  });
});

describe('cost per answer', () => {
  it('prices tokens at the list price, in micro-dollars', () => {
    expect(costMicroUsd('claude-sonnet-5-5', { inputTokens: 1_000_000, outputTokens: 0 })).toBe(2_000_000);
    expect(costMicroUsd('claude-sonnet-5-5', { inputTokens: 0, outputTokens: 1_000_000 })).toBe(10_000_000);
    expect(costMicroUsd('claude-haiku-5-5', { inputTokens: 1_000_000, outputTokens: 1_000_000 })).toBe(
      600_000,
    );
    expect(
      costMicroUsd('claude-sonnet-5-5', { inputTokens: 1000, outputTokens: 200, cacheReadTokens: 5 }),
    ).toBe(4001);
    expect(costMicroUsd('stand-in-v1', { inputTokens: 1000, outputTokens: 200 })).toBe(0);
    // A cache write costs 1.25 times the input price (the 5-minute cache): $2.50 per million on Sonnet 5.5.
    expect(
      costMicroUsd('claude-sonnet-5-5', { inputTokens: 0, outputTokens: 0, cacheWriteTokens: 1_000_000 }),
    ).toBe(2_500_000);
  });
});
