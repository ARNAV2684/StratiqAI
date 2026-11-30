import type Anthropic from '@anthropic-ai/sdk';
import { MODELS } from '../config';
import type { ModelClient, ModelEvent, ModelMessage, ModelRequest, StopKind } from './types';

/**
 * The Anthropic adapter: the Messages API with tool use and streaming, through the official SDK.
 *
 * It is only built when a key is present (`createAnthropicModelClient`). Tests drive it with a fake
 * client, so nothing here touches the network in CI.
 *
 * Notes for Claude Sonnet 5.5 (checked against the API reference on 19 Nov 2026):
 * - Thinking is adaptive and stays on; depth is set with `output_config.effort`.
 * - `tool_choice` is left on auto (forcing a tool is rejected by this model).
 * - Thinking blocks must go back unchanged, so the assistant turn's content is replayed as received.
 * - A request can end with `stop_reason: "refusal"`. Server-side fallbacks are switched on so a
 *   declined request is retried on the fallback model inside the same call.
 * - Top-level `cache_control` caches the prompt, the tools and the steps so far (checked 30 Nov 2026).
 * - Tool inputs are buffered (no eager input streaming): they are a few short fields, and a finance
 *   tool should only ever see complete, validated input.
 */

type BetaMessageParam = Anthropic.Beta.BetaMessageParam;
type BetaMessage = Anthropic.Beta.BetaMessage;
type StreamParams = Anthropic.Beta.MessageCreateParamsNonStreaming;

/** The part of the SDK client this adapter uses. */
export interface AnthropicLike {
  beta: {
    messages: {
      stream(
        params: StreamParams,
        options?: { signal?: AbortSignal },
      ): AsyncIterable<Anthropic.Beta.BetaRawMessageStreamEvent> & { finalMessage(): Promise<BetaMessage> };
    };
  };
}

export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export interface AnthropicModelOptions {
  client: AnthropicLike;
  /** Thinking depth for answers. `medium` is the recommended start for multi-step tool use. */
  answerEffort?: 'low' | 'medium' | 'high';
  /** Retry a declined request on the fallback model (default on). */
  refusalFallback?: boolean;
}

function toApiMessages(messages: ModelMessage[]): BetaMessageParam[] {
  return messages.map((m): BetaMessageParam => {
    if (m.role === 'user') return { role: 'user', content: m.content };
    if (m.role === 'assistant') {
      if (Array.isArray(m.providerContent))
        return { role: 'assistant', content: m.providerContent as Anthropic.Beta.BetaContentBlockParam[] };
      return {
        role: 'assistant',
        content: [
          ...(m.text ? [{ type: 'text' as const, text: m.text }] : []),
          ...m.toolCalls.map((c) => ({ type: 'tool_use' as const, id: c.id, name: c.name, input: c.input })),
        ],
      };
    }
    // Every tool result of a turn goes back in ONE user message.
    return {
      role: 'user',
      content: m.results.map((r) => ({
        type: 'tool_result' as const,
        tool_use_id: r.toolCallId,
        content: r.content,
        ...(r.isError ? { is_error: true } : {}),
      })),
    };
  });
}

const STOP: Record<string, StopKind> = {
  end_turn: 'end',
  stop_sequence: 'end',
  tool_use: 'tool_use',
  max_tokens: 'max_tokens',
  model_context_window_exceeded: 'max_tokens',
  refusal: 'refusal',
  pause_turn: 'end',
};

export class AnthropicModelClient implements ModelClient {
  readonly id = MODELS.answer;
  readonly standIn = false;

  constructor(private readonly options: AnthropicModelOptions) {}

  async *stream(request: ModelRequest): AsyncIterable<ModelEvent> {
    const model = request.purpose === 'answer' ? MODELS.answer : MODELS.background;
    const fallback = this.options.refusalFallback !== false && request.purpose === 'answer';
    const params: StreamParams = {
      model,
      max_tokens: request.maxOutputTokens,
      // The prompt and the tools are the same for every step of a question: cache them (the cache
      // breakpoint moves to the last block, so each step reads the earlier steps from the cache too).
      cache_control: { type: 'ephemeral' },
      system: request.system,
      messages: toApiMessages(request.messages),
      ...(request.tools.length > 0
        ? {
            tools: request.tools.map((t) => ({
              name: t.name,
              description: t.description,
              input_schema: t.input_schema as unknown as Anthropic.Beta.BetaTool['input_schema'],
            })),
          }
        : {}),
      ...(request.purpose === 'answer'
        ? { output_config: { effort: this.options.answerEffort ?? 'medium' } }
        : {}),
      ...(fallback ? { betas: [FALLBACK_BETA], fallbacks: 'default' as const } : {}),
    };

    const stream = this.options.client.beta.messages.stream(
      params,
      request.signal ? { signal: request.signal } : undefined,
    );
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta')
        yield { type: 'text_delta', text: event.delta.text };
    }
    const message = await stream.finalMessage();
    const stop = STOP[message.stop_reason ?? 'end_turn'] ?? 'end';

    // A refusal can cut a tool call off mid-input: never run that turn's tools.
    if (stop !== 'refusal' && stop !== 'max_tokens') {
      for (const block of message.content) {
        if (block.type === 'tool_use')
          yield { type: 'tool_call', call: { id: block.id, name: block.name, input: block.input } };
      }
    }
    yield {
      type: 'done',
      stop,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
        cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
      },
      providerContent: message.content,
    };
  }
}

/**
 * Build the real client. Returns `null` when there is no key, so callers fall back to the stand-in.
 * The SDK is loaded lazily so the package works, and is tested, without it being called.
 */
export async function createAnthropicModelClient(
  apiKey: string | undefined,
  options: Omit<AnthropicModelOptions, 'client'> = {},
): Promise<AnthropicModelClient | null> {
  if (!apiKey || apiKey.trim() === '') return null;
  const { default: AnthropicSdk } = await import('@anthropic-ai/sdk');
  const client = new AnthropicSdk({ apiKey });
  return new AnthropicModelClient({ ...options, client: client as unknown as AnthropicLike });
}
