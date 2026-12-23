import { engineRunReader, gteSmallFingerprinter, NO_SAVED_WHAT_IFS } from '@stratiq/ai';
import { reviewWrites } from '@stratiq/db';
import { decisionReads, trialRun } from '@stratiq/db/decisions';
import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import {
  decisionOutcomes,
  memoryCommandDeps,
  memoryPause,
  memoryRecallDeps,
  storedFingerprints,
} from '@stratiq/db/memories';
import { env, type Env } from '@/env';
import { getSession } from '@/lib/auth/session';
import { createErrorReporter } from '@/lib/monitoring';
import { INTERNAL_MESSAGE, prepareAsk, type AskFlowDeps, type ChatStore } from '@/lib/nova/ask-flow';
import { memberActionItems, practiceActionItems } from '@/lib/nova/action-items';
import { connectionSyncStatus, memberChatStore } from '@/lib/nova/member-store';
import { blockedDraftLog } from '@/lib/nova/review-log';
import { novaModel } from '@/lib/nova/model';
import { crossSite, isJson, refusedCrossSite } from '@/lib/nova/request-guard';
import { sse } from '@/lib/nova/sse';
import { PRACTICE_NOW } from '@/lib/nova/practice';
import { limiter } from '@/lib/rate-limit';
import { clientIp, requestContext } from '@/lib/request-context';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import { practiceSource } from '@/lib/run/drill';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

/**
 * `POST /api/nova/ask` · Ask Nova a question (S11.4.1; docs/ai/wiring.md, section 2).
 *
 * Body: `{ "question": "…", "conversationId"?: "<uuid>" }`. The answer streams back as server-sent events
 * (`text/event-stream`), each `event: <type>` with a JSON `data:` line: `status`, `answer_delta` (checked
 * text only), then one `answer` (the whole answer, with the chat's id) or one `error`. A refusal (signed
 * out, no company, a bad body, a limit, a chat that isn't yours) is plain JSON with its status code.
 *
 * `?practice=1` is the practice tour (`/design/app/...`): no sign-in, the practice company only, the free
 * stand-in, nothing saved, and a per-address limit.
 *
 * The company always comes from the person's membership, never from the request.
 */
/**
 * The gte-small step (ADR-0025): with `NOVA_FINGERPRINTER=gte-small`, recall uses the project's own `fingerprint`
 * Edge Function and the fingerprints stored in the database (matched as the person, saved by the server acting
 * for them). Otherwise nothing: recall stays on the free stand-in and keeps nothing.
 */
function recallFingerprints(
  settings: Pick<Env, 'NOVA_FINGERPRINTER' | 'NEXT_PUBLIC_SUPABASE_URL' | 'SUPABASE_SECRET_KEY'>,
  dbs: Parameters<typeof storedFingerprints>[0],
) {
  if (settings.NOVA_FINGERPRINTER !== 'gte-small') return {};
  return {
    fingerprinter: gteSmallFingerprinter({
      supabaseUrl: settings.NEXT_PUBLIC_SUPABASE_URL,
      secretKey: settings.SUPABASE_SECRET_KEY,
    }),
    stored: storedFingerprints(dbs),
  };
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
  if (crossSite(request)) return refusedCrossSite();
  if (!isJson(request))
    return Response.json(
      { ok: false, code: 'bad_request', message: 'Send the question as JSON.' },
      { status: 415 },
    );
  const raw = await request.json().catch(() => null);
  const settings = env();
  const reporter = createErrorReporter(settings.SENTRY_DSN);
  const onSaveError = (error: unknown) => {
    console.error('nova-ask: a step after the answer failed');
    reporter.capture(error, { where: 'nova-ask' });
  };
  const now = () => new Date();
  const practice = new URL(request.url).searchParams.get('practice') === '1';

  let deps: AskFlowDeps;
  if (practice) {
    const limit = await limiter('nova-ask-practice').check(clientIp((n) => request.headers.get(n)));
    if (!limit.allowed) {
      return Response.json(
        {
          ok: false,
          code: 'rate_limited',
          message: 'That’s a lot of questions at once. Try again in a few minutes.',
        },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }
    deps = {
      mode: 'practice',
      companyId: PRACTICE_CO_ID,
      reader: engineRunReader({
        source: practiceSource,
        whatIfs: NO_SAVED_WHAT_IFS,
        tryWhatIf: (companyId, whatIf) => trialRun(practiceSource, companyId, whatIf),
        actionItems: practiceActionItems,
      }),
      model: await novaModel(settings, true),
      now,
      answerNow: () => PRACTICE_NOW,
      onSaveError,
    };
  } else {
    const session = await getSession();
    const companyId = session?.membership?.company_id ?? null;
    const member = session ? { userId: session.user.id, companyId } : null;
    if (!member || !companyId) {
      // Refused before any database client is made.
      deps = {
        mode: 'member',
        member,
        store: unreachableStore,
        reader: engineRunReader({ source: practiceSource }),
        model: await novaModel(settings, true),
        now,
      };
    } else {
      const userDb = await createClient();
      const serverDb = createAdminClient({ userId: member.userId, context: await requestContext() });
      const isPractice = companyId === PRACTICE_CO_ID;
      // S12.4.2 · Pause memory (Arnav, 4 Dec 2026: "Both", "The whole company"): while paused, no recall and no
      // capture event. A failed read counts as paused, so nothing from memory is used when we can't tell.
      const paused = isPractice
        ? true
        : await memoryPause(userDb)
            .read(companyId)
            .then(
              (s) => s.paused,
              () => true,
            );
      deps = {
        mode: 'member',
        member,
        store: memberChatStore({
          userDb,
          serverDb,
          companyId,
          userId: member.userId,
          captureMemories: !isPractice && !paused,
        }),
        reader: isPractice
          ? engineRunReader({
              source: practiceSource,
              whatIfs: NO_SAVED_WHAT_IFS,
              tryWhatIf: (companyId, whatIf) => trialRun(practiceSource, companyId, whatIf),
              actionItems: practiceActionItems,
            })
          : engineRunReader({
              source: supabaseEngineReadSource(userDb),
              syncStatus: connectionSyncStatus(serverDb),
              // S11.1.1 piece K: the saved what-ifs and decisions (S10), read as the signed-in person (RLS).
              // S12.5.1: with each saved what-if's call against what happened since (read only by get_decisions).
              whatIfs: { ...decisionReads(userDb), decisionOutcomes: decisionOutcomes(userDb).list },
              // S11.8.7 piece L: the engine's trial of a hire, as the signed-in person (RLS), nothing saved.
              tryWhatIf: (companyId, whatIf) => trialRun(supabaseEngineReadSource(userDb), companyId, whatIf),
              // S13: the Action required list, read as the signed-in person (RLS).
              actionItems: memberActionItems(userDb),
            }),
        model: await novaModel(settings),
        now,
        ...(isPractice ? { answerNow: () => PRACTICE_NOW } : {}),
        // S11.3.4: every draft the number checker blocked, kept for review against its chat.
        checkerLog: blockedDraftLog((d) => reviewWrites(serverDb).logBlockedDraft(d), onSaveError),
        onSaveError,
        // S12.2.3 · Memory commands, as the person: reads by their own client, writes acting for them (x-sq-actor).
        ...(isPractice
          ? {}
          : {
              memory: memoryCommandDeps({ userDb, serverDb, companyId, userId: member.userId }),
              // S12.3.3 · Finding memories before Nova answers: read as the person, this company only.
              // The gte-small step: real fingerprints, kept in the database, only when the switch is on.
              ...(paused
                ? {}
                : {
                    recall: {
                      ...memoryRecallDeps({ userDb, companyId }),
                      ...recallFingerprints(settings, { userDb, serverDb, companyId }),
                    },
                  }),
            }),
      };
    }
  }

  let outcome: Awaited<ReturnType<typeof prepareAsk>>;
  try {
    outcome = await prepareAsk(raw, deps);
  } catch (error) {
    // The limits, the chat check or saving the question failed: nothing was asked, so nothing was spent.
    onSaveError(error);
    return Response.json({ ok: false, code: 'internal', message: INTERNAL_MESSAGE }, { status: 500 });
  }
  if (outcome.kind === 'refused') {
    return Response.json(outcome.body, {
      status: outcome.status,
      ...(outcome.headers ? { headers: outcome.headers } : {}),
    });
  }
  return new Response(sse(outcome.events, request.signal), {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

/** Never called: a signed-out visitor or someone in no company is refused before the store is used. */
const unreachableStore = new Proxy(
  {},
  {
    get() {
      throw new Error('nova-ask: the chat store was used before the person was checked');
    },
  },
) as ChatStore;
