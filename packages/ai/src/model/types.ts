import type { TokenUsage } from '../config';
import type { ToolDefinition } from '../tools/definitions';

/**
 * `ModelClient`: the seam between the pipeline and a language model (ADR-0024).
 * Two implementations: the Anthropic adapter (needs a key) and the scripted stand-in (no key).
 */

export interface ToolCall {
  id: string;
  name: string;
  input: unknown;
}

export type ModelMessage =
  | { role: 'user'; content: string }
  | {
      role: 'assistant';
      text: string;
      toolCalls: ToolCall[];
      /** The provider's own content blocks, replayed unchanged on the next turn (thinking blocks). */
      providerContent?: unknown;
    }
  | {
      role: 'tool_results';
      results: { toolCallId: string; name: string; content: string; isError: boolean }[];
    };

export interface ModelRequest {
  /** `answer` uses the chat model; `background` uses the cheaper one. */
  purpose: 'answer' | 'background';
  system: string;
  messages: ModelMessage[];
  tools: readonly ToolDefinition[];
  maxOutputTokens: number;
  signal?: AbortSignal;
}

export type StopKind = 'end' | 'tool_use' | 'max_tokens' | 'refusal';

export type ModelEvent =
  | { type: 'text_delta'; text: string }
  | { type: 'tool_call'; call: ToolCall }
  | { type: 'done'; stop: StopKind; usage: TokenUsage; providerContent?: unknown };

export interface ModelClient {
  /** The model id answers are stamped with. */
  readonly id: string;
  /** True for the scripted stand-in. Shown in every answer's metadata. */
  readonly standIn: boolean;
  stream(request: ModelRequest): AsyncIterable<ModelEvent>;
}

/** Collect one model turn. */
export async function collectTurn(
  events: AsyncIterable<ModelEvent>,
  onText?: (delta: string) => void,
): Promise<{
  text: string;
  toolCalls: ToolCall[];
  stop: StopKind;
  usage: TokenUsage;
  providerContent?: unknown;
}> {
  let text = '';
  const toolCalls: ToolCall[] = [];
  let stop: StopKind = 'end';
  let usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
  let providerContent: unknown;
  for await (const e of events) {
    if (e.type === 'text_delta') {
      text += e.text;
      onText?.(e.text);
    } else if (e.type === 'tool_call') toolCalls.push(e.call);
    else {
      stop = e.stop;
      usage = e.usage;
      providerContent = e.providerContent;
    }
  }
  return { text, toolCalls, stop, usage, ...(providerContent !== undefined ? { providerContent } : {}) };
}
