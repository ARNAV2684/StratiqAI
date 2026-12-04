import 'server-only';
/**
 * S11.4.1 · Which model answers Nova's chat.
 *
 * Real Claude is charged, so it answers only when the key is set **and** `NOVA_LIVE_MODEL=1` is set too
 * (Arnav, 30 Nov 2026: before anything is charged, he is told why, how and what for, and says yes). A key
 * copied into a settings file on its own never spends money. Otherwise the free scripted stand-in answers,
 * and every answer it writes carries `meta.standIn: true` (the chat's "practice mode" note).
 *
 * The practice tour (the sample company, no sign-in) uses the stand-in unless a third switch is on too
 * (polish item 13; Arnav, 4 Dec 2026: "Sample company + cap (Recommended)"): `NOVA_PRACTICE_LIVE=1`. Then
 * the tour answers on Claude, with `NOVA_PRACTICE_ANTHROPIC_API_KEY` when set (a key of its own, whose
 * monthly limit in Anthropic's console is the hard cap), and two guards here:
 * - spend is counted, and once the month's tour spend reaches `NOVA_PRACTICE_MONTHLY_USD` (default $25)
 *   the stand-in answers until the next month (counted per server process: the console limit is the
 *   cap for the whole site, this is the early stop);
 * - if Claude can't answer (the console limit reached, an outage), that question gets the stand-in.
 */
import {
  MODELS,
  StandInModel,
  costMicroUsd,
  createAnthropicModelClient,
  type ModelClient,
  type ModelEvent,
  type ModelRequest,
} from '@stratiq/ai';

export interface ModelSettings {
  ANTHROPIC_API_KEY?: string | undefined;
  NOVA_LIVE_MODEL?: string | undefined;
  NOVA_PRACTICE_LIVE?: string | undefined;
  NOVA_PRACTICE_ANTHROPIC_API_KEY?: string | undefined;
  NOVA_PRACTICE_MONTHLY_USD?: string | undefined;
}

/** The tour's monthly AI spend when no other figure is set (Arnav, 4 Dec 2026). */
export const PRACTICE_MONTHLY_USD = 25;

export async function novaModel(settings: ModelSettings, practiceTour = false): Promise<ModelClient> {
  if (settings.NOVA_LIVE_MODEL !== '1') return new StandInModel();
  if (!practiceTour) {
    if (!settings.ANTHROPIC_API_KEY) return new StandInModel();
    return (await createAnthropicModelClient(settings.ANTHROPIC_API_KEY)) ?? new StandInModel();
  }
  if (settings.NOVA_PRACTICE_LIVE !== '1') return new StandInModel();
  const cap = practiceCapMicroUsd(settings.NOVA_PRACTICE_MONTHLY_USD);
  if (practiceSpend.spentThisMonth(new Date()) >= cap) return new StandInModel();
  const key = settings.NOVA_PRACTICE_ANTHROPIC_API_KEY || settings.ANTHROPIC_API_KEY;
  const claude = key ? await createAnthropicModelClient(key) : null;
  return claude ? practiceModel(claude, new StandInModel()) : new StandInModel();
}

/** The tour's monthly cap in micro-dollars; anything unreadable is the default. */
export function practiceCapMicroUsd(value: string | undefined): number {
  const usd = Number(value);
  return Math.round((Number.isFinite(usd) && usd > 0 ? usd : PRACTICE_MONTHLY_USD) * 1_000_000);
}

/** The tour's AI spend this calendar month (UTC), for this server process. */
export const practiceSpend = (() => {
  const store = globalThis as unknown as { __novaPracticeSpend?: Map<string, number> };
  const month = (now: Date) => now.toISOString().slice(0, 7);
  const map = () => (store.__novaPracticeSpend ??= new Map());
  return {
    spentThisMonth: (now: Date) => map().get(month(now)) ?? 0,
    add: (now: Date, micro: number) => map().set(month(now), (map().get(month(now)) ?? 0) + micro),
    reset: () => map().clear(),
  };
})();

/**
 * Claude for the tour: every step's cost is counted, and a step Claude can't start (nothing streamed yet)
 * is answered by the stand-in instead, so a visitor never sees an error because of the cap.
 */
export function practiceModel(
  claude: ModelClient,
  standIn: ModelClient,
  now = () => new Date(),
): ModelClient {
  return {
    id: claude.id,
    standIn: false,
    async *stream(request: ModelRequest): AsyncIterable<ModelEvent> {
      let started = false;
      try {
        for await (const event of claude.stream(request)) {
          started = true;
          if (event.type === 'done') {
            const model = request.purpose === 'answer' ? MODELS.answer : MODELS.background;
            practiceSpend.add(now(), costMicroUsd(model, event.usage));
          }
          yield event;
        }
      } catch (error) {
        if (started) throw error;
        console.error('nova-practice: Claude could not answer, so the stand-in did');
        yield* standIn.stream(request);
      }
    },
  };
}
