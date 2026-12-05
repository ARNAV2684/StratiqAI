import 'server-only';
/**
 * Who may hear Nova's ElevenLabs voice (polish, 5 Dec 2026; Arnav: "Yes, with a monthly cap (Recommended)",
 * then "Go").
 *
 * - A signed-in person: yes (the route's per-address limit still applies).
 * - A visitor who isn't signed in (the sample-company tour): only with `NOVA_PRACTICE_VOICE=1`, and only until
 *   the month's tour characters reach `NOVA_PRACTICE_VOICE_MONTHLY_CHARS` (default 50,000). Past that, or with
 *   the switch off, the route answers 204 and Nova's line shows without sound. Counted per server process, like
 *   the tour's Claude spend (`model.ts`).
 *
 * Lines already said are kept by the route and cost nothing again, so only new lines count.
 */

export interface VoiceSettings {
  NOVA_PRACTICE_VOICE?: string | undefined;
  NOVA_PRACTICE_VOICE_MONTHLY_CHARS?: string | undefined;
}

/** The tour's monthly ElevenLabs characters when no other figure is set (Arnav, 5 Dec 2026). */
export const PRACTICE_VOICE_MONTHLY_CHARS = 50_000;

/** The tour's monthly character cap; anything unreadable is the default. */
export function practiceVoiceCap(value: string | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : PRACTICE_VOICE_MONTHLY_CHARS;
}

/** The tour's ElevenLabs characters this calendar month (UTC), for this server process. */
export const practiceVoiceUse = (() => {
  const store = globalThis as unknown as { __novaPracticeVoice?: Map<string, number> };
  const month = (now: Date) => now.toISOString().slice(0, 7);
  const map = () => (store.__novaPracticeVoice ??= new Map());
  return {
    usedThisMonth: (now: Date) => map().get(month(now)) ?? 0,
    add: (now: Date, chars: number) => map().set(month(now), (map().get(month(now)) ?? 0) + chars),
    reset: () => map().clear(),
  };
})();

/**
 * Reserve `chars` of the tour's month for one line. True when the line may go to ElevenLabs; the caller gives
 * the characters back (`release`) if ElevenLabs then doesn't answer.
 */
export function reserveTourVoice(settings: VoiceSettings, chars: number, now: Date): boolean {
  if (settings.NOVA_PRACTICE_VOICE !== '1') return false;
  const cap = practiceVoiceCap(settings.NOVA_PRACTICE_VOICE_MONTHLY_CHARS);
  if (practiceVoiceUse.usedThisMonth(now) + chars > cap) return false;
  practiceVoiceUse.add(now, chars);
  return true;
}

export function releaseTourVoice(chars: number, now: Date) {
  practiceVoiceUse.add(now, -chars);
}
