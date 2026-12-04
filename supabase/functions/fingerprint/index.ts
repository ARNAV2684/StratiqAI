// S12 · The gte-small step (ADR-0025): the `fingerprint` Edge Function's entry, run by Supabase's Edge Runtime.
// All of its logic is in handler.ts (tested in scripts/supabase/fingerprint-function.test.ts); this file only
// wires the runtime's built-in gte-small session and the project's secret keys to it. Deployed to the cloud
// project only on Arnav's own yes (docs/runbooks/supabase.md). No package is imported: gte-small ships inside
// the runtime.
import { handle, type EmbeddingSession } from './handler.ts';

declare const Supabase: { ai: { Session: new (model: string) => EmbeddingSession } };
declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): unknown;
  env: { get(name: string): string | undefined };
};

// One session per instance, shared by its requests.
const session = new Supabase.ai.Session('gte-small');

Deno.serve((req) => handle(req, { session, secretKeys: () => Deno.env.get('SUPABASE_SECRET_KEYS') }));
