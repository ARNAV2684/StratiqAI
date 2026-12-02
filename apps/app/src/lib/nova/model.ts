import 'server-only';
/**
 * S11.4.1 · Which model answers Nova's chat.
 *
 * Real Claude is charged, so it answers only when the key is set **and** `NOVA_LIVE_MODEL=1` is set too
 * (Arnav, 30 Nov 2026: before anything is charged, he is told why, how and what for, and says yes). A key
 * copied into a settings file on its own never spends money. Otherwise the free scripted stand-in answers,
 * and every answer it writes carries `meta.standIn: true` (the chat's "practice mode" note).
 *
 * The practice tour always uses the stand-in.
 */
import { StandInModel, createAnthropicModelClient, type ModelClient } from '@stratiq/ai';

export async function novaModel(
  settings: { ANTHROPIC_API_KEY?: string | undefined; NOVA_LIVE_MODEL?: string | undefined },
  practiceTour = false,
): Promise<ModelClient> {
  if (practiceTour || settings.NOVA_LIVE_MODEL !== '1' || !settings.ANTHROPIC_API_KEY)
    return new StandInModel();
  return (await createAnthropicModelClient(settings.ANTHROPIC_API_KEY)) ?? new StandInModel();
}
