/**
 * S11.4.1 · Nova's answer events as server-sent events (`event: <type>` and one JSON `data:` line each).
 *
 * A closed tab (the request aborted, or the body cancelled) stops the writing, never the reading: the flow
 * runs to its end, so the answer is saved and its cost recorded. Writing to a closed stream is ignored.
 */
import type { ChatEvent } from './chat-types';

export function sse(events: AsyncIterable<ChatEvent>, signal: AbortSignal): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let open = true;
  const stop = () => {
    open = false;
  };
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      if (signal.aborted) stop();
      signal.addEventListener('abort', stop);
      try {
        for await (const e of events) {
          if (!open) continue; // keep going, so the answer and its cost are saved
          try {
            controller.enqueue(encoder.encode(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`));
          } catch {
            stop();
          }
        }
      } finally {
        signal.removeEventListener('abort', stop);
        if (open) {
          try {
            controller.close();
          } catch {
            // Already closed by the reader.
          }
        }
      }
    },
    cancel: stop,
  });
}
