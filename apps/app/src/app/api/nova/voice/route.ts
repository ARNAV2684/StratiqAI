import { env } from '@/env';
import { getSession } from '@/lib/auth/session';
import { releaseTourVoice, reserveTourVoice } from '@/lib/nova/voice-cap';
import { limiter } from '@/lib/rate-limit';
import { clientIp } from '@/lib/request-context';

/**
 * `POST /api/nova/voice` · Nova's ElevenLabs voice (S2.8.7; Arnav, 21 Nov 2026: "On by default, with
 * mute"). Body: `{ "text": "…" }`; answers `audio/mpeg`. The key stays on the server and never reaches the
 * browser (Nova's own plan: `reference/nova/docs/improvements/README.md`, item 2). Each line is said once
 * and kept in memory, so a briefing replayed costs no new credits.
 *
 * Without `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` it answers 204, and Nova's line shows without sound:
 * she never speaks in the browser's voice (Arnav, 5 Dec 2026).
 *
 * A visitor who isn't signed in (the sample-company tour) gets the ElevenLabs voice only with
 * `NOVA_PRACTICE_VOICE=1` and under its monthly character cap (`lib/nova/voice-cap.ts`; polish, 5 Dec 2026);
 * otherwise 204, and no sound. A line already said is served from memory for anyone, free.
 */
const MAX_TEXT = 600;
/**
 * The model and setting Arnav's YC demo clips were made with (ElevenLabs history, 2–3 Nov 2026): eleven_v4
 * at stability 0.5. Arnav, 21 Nov 2026, comparing recordings against his demo clip: "4: eleven_v4, like demo".
 */
const MODEL = 'eleven_v4';
const VOICE_SETTINGS = { stability: 0.5 };
const MAX_CACHED = 300;
const cache = ((globalThis as unknown as { __novaVoice?: Map<string, ArrayBuffer> }).__novaVoice ??=
  new Map());

export async function POST(request: Request) {
  const { ELEVENLABS_API_KEY: key, ELEVENLABS_VOICE_ID: voice } = env();
  if (!key || !voice) return new Response(null, { status: 204 });

  let text = '';
  try {
    const body = (await request.json()) as { text?: unknown };
    text = typeof body.text === 'string' ? body.text.trim() : '';
  } catch {
    return Response.json({ ok: false, error: 'Send { "text": "…" }' }, { status: 400 });
  }
  if (!text || text.length > MAX_TEXT) {
    return Response.json({ ok: false, error: `Text must be 1 to ${MAX_TEXT} characters` }, { status: 400 });
  }

  const hit = cache.get(`${MODEL}:${text}`);
  if (hit) return audio(hit);

  const ip = clientIp((name) => request.headers.get(name));
  const limit = await limiter('nova-voice').check(ip);
  if (!limit.allowed) {
    return new Response(null, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } });
  }

  const now = new Date();
  const tour = !(await signedIn());
  if (tour && !reserveTourVoice(env(), text.length, now)) return new Response(null, { status: 204 });

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: MODEL, voice_settings: VOICE_SETTINGS }),
    },
  ).catch(() => null);
  if (!res?.ok) {
    if (tour) releaseTourVoice(text.length, now);
    console.error(`nova-voice: ElevenLabs answered ${res?.status ?? 'nothing'}`);
    return new Response(null, { status: 502 });
  }
  const buf = await res.arrayBuffer();
  if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
  cache.set(`${MODEL}:${text}`, buf);
  return audio(buf);
}

/** Signed in, as anyone. A failed check counts as not signed in, so the tour's cap applies. */
async function signedIn(): Promise<boolean> {
  try {
    return (await getSession()) !== null;
  } catch {
    return false;
  }
}

function audio(buf: ArrayBuffer) {
  return new Response(buf, {
    headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' },
  });
}
