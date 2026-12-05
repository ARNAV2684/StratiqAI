/**
 * Nova's voice (S2.8.7). Arnav, 21 Nov 2026: "On by default, with mute", in the ElevenLabs voice from the
 * YC demo, with its warmth: "Recordings + rewrite in demo style". A line is played, in this order, from:
 *   1. Arnav's own demo recordings (`/voice/manifest.json`), when the line matches one word for word;
 *   2. the app's voice route (`/api/nova/voice`), which asks ElevenLabs and keeps the key on the server.
 * Nova never speaks in any other voice (Arnav, 5 Dec 2026: "I don't want any other voice of Nova anywhere in
 * the app"): when neither gives a clip, the line is shown without sound, held long enough to read.
 * While a clip plays, the orb pulses.
 */
export const novaPulse = { value: 0 }; // bumped while Nova talks; the orb reads it to pulse

/** Where the app's voice route lives. A page without one (the website) leaves it unset. */
let endpoint: string | null = '/api/nova/voice';
export function setVoiceEndpoint(url: string | null) {
  endpoint = url;
}

export const voiceSupported = () => typeof window !== 'undefined' && 'Audio' in window;

/**
 * The lookup key for a line, from the demo's voice.ts: keeps decimal points between digits so $1.37M and
 * $137M stay different, then drops spacing, case and punctuation.
 */
export function clipKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/(\d)\.(\d)/g, '$1p$2')
    .replace(/[^a-z0-9]+/g, '');
}

/** Arnav's recordings, by line, loaded once. */
let recorded: Promise<Map<string, string>> | null = null;
function recordings() {
  recorded ??= fetch('/voice/manifest.json')
    .then((r) => (r.ok ? r.json() : []))
    .then(
      (rows: { text: string; file: string }[]) =>
        new Map(rows.map((r) => [clipKey(r.text), `/voice/${r.file}`])),
    )
    .catch(() => new Map<string, string>());
  return recorded;
}

let audio: HTMLAudioElement | null = null;
let settle: (() => void) | null = null;
let pulse: ReturnType<typeof setInterval> | undefined;
let token = 0;
/** Clip URLs already fetched this visit, by text. */
const clips = new Map<string, string>();

/** Stops waiting for the first click, when a line was held back by the browser's sound rule. */
let unblock: (() => void) | null = null;

function stopAudio() {
  const u = unblock;
  unblock = null;
  u?.();
  clearInterval(pulse);
  if (audio) {
    audio.onended = audio.onerror = null;
    audio.pause();
    audio = null;
  }
  const s = settle;
  settle = null;
  s?.();
}

/** How long a line stays up with no sound: the same pace as with the voice off (`store.ts`). */
export const readingMs = (text: string) => Math.min(9000, 1800 + text.length * 42);

/**
 * No ElevenLabs clip for this line (no key, the tour's monthly cap, a network error): no sound, and the line
 * is held long enough to read. `hush` or a newer line ends it early.
 */
function silent(text: string): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      if (settle === finish) settle = null;
      resolve();
    };
    const timer = setTimeout(finish, readingMs(text));
    settle = finish;
  });
}

async function clipFor(text: string): Promise<string | null> {
  const hit = clips.get(text);
  if (hit) return hit;
  const own = (await recordings()).get(clipKey(text));
  if (own) return own;
  if (!endpoint) return null;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (res.status !== 200) return null;
    const url = URL.createObjectURL(await res.blob());
    clips.set(text, url);
    return url;
  } catch {
    return null;
  }
}

/** Speak text in Nova's voice; resolves when it finishes or is cut off. */
export async function speak(text: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const mine = ++token;
  stopAudio();
  const url = await clipFor(text);
  if (mine !== token) return; // something newer started while the clip loaded
  if (!url) return silent(text);
  return new Promise((resolve) => {
    const a = new Audio(url);
    audio = a;
    settle = resolve;
    pulse = setInterval(() => (novaPulse.value = 1), 140);
    const done = () => {
      if (audio === a) stopAudio();
      else resolve();
    };
    a.onended = done;
    // The clip failed, or the browser blocks sound until the page has been clicked once: the line stays up
    // silently instead (never another voice). `settle` is handed to the silent line, so a hush still ends it.
    const quiet = () => {
      if (audio !== a) return resolve();
      settle = null;
      stopAudio();
      void silent(text).then(resolve);
    };
    a.onerror = quiet;
    a.play().catch((err: unknown) => {
      if (audio !== a) return resolve();
      if ((err as { name?: string } | null)?.name !== 'NotAllowedError') return quiet();
      // Browsers hold back sound until the page's first click or key press (Arnav, 5 Dec 2026: "As soon as
      // I enter the website, I should hear Nova"): the line waits on screen and plays at that first touch.
      const off = () => {
        window.removeEventListener('pointerdown', go, true);
        window.removeEventListener('keydown', go, true);
      };
      const go = () => {
        off();
        if (unblock === off) unblock = null;
        if (audio === a) a.play().catch(quiet);
      };
      unblock = off;
      window.addEventListener('pointerdown', go, true);
      window.addEventListener('keydown', go, true);
    });
  });
}

/**
 * Say several lines one after another (the chat's play button reads a whole answer this way). Stops when
 * anything else is said, or on `hush`.
 */
export async function speakAll(parts: string[]): Promise<void> {
  for (const part of parts) {
    const mine = token + 1; // the token `speak` is about to take
    await speak(part);
    if (token !== mine) return; // cut off: something newer started, or Nova was hushed
  }
}

export function hush() {
  token++;
  stopAudio();
}
