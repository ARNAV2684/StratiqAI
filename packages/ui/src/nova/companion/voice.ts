/**
 * Nova's voice (S2.8.7). Arnav, 21 Nov 2026: "On by default, with mute", in the ElevenLabs voice from the
 * YC demo, with its warmth: "Recordings + rewrite in demo style". A line is played, in this order, from:
 *   1. Arnav's own demo recordings (`/voice/manifest.json`), when the line matches one word for word;
 *   2. the app's voice route (`/api/nova/voice`), which asks ElevenLabs and keeps the key on the server;
 *   3. the browser's own voice, when neither is available.
 * While a clip plays, the orb pulses.
 */
export const novaPulse = { value: 0 }; // bumped while Nova talks; the orb reads it to pulse

/** Where the app's voice route lives. A page without one (the website) leaves it unset. */
let endpoint: string | null = '/api/nova/voice';
export function setVoiceEndpoint(url: string | null) {
  endpoint = url;
}

let chosen: SpeechSynthesisVoice | null = null;
const PREFERRED = [
  /Aria.*Natural/i,
  /Jenny.*Natural/i,
  /Ava.*Natural/i,
  /Google UK English Female/i,
  /Samantha/i,
  /Google US English/i,
  /Zira/i,
];

function pickVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  for (const re of PREFERRED) {
    const v = voices.find((x) => re.test(x.name));
    if (v) return v;
  }
  return voices[0] ?? null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  chosen = pickVoice();
  window.speechSynthesis.onvoiceschanged = () => (chosen = pickVoice());
}

export const voiceSupported = () =>
  typeof window !== 'undefined' && ('speechSynthesis' in window || 'Audio' in window);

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

/** Ends the browser-voice line that is playing. Chrome doesn't always report a cancelled line as ended. */
let synthDone: (() => void) | null = null;

function stopAudio() {
  const d = synthDone;
  synthDone = null;
  d?.();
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

function synth(text: string): Promise<void> {
  return new Promise((done) => {
    if (!('speechSynthesis' in window)) return done();
    const resolve = () => {
      if (synthDone === resolve) synthDone = null;
      done();
    };
    synthDone = resolve;
    const s = window.speechSynthesis;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*_~`]/g, '').replace(/\$/g, ' $'));
    if (chosen) u.voice = chosen;
    u.rate = 1.03;
    u.onboundary = () => (novaPulse.value = 1);
    u.onend = () => resolve();
    u.onerror = () => resolve();
    s.speak(u);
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
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const url = await clipFor(text);
  if (mine !== token) return; // something newer started while the clip loaded
  if (!url) return synth(text);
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
    a.onerror = () => {
      stopAudio();
      void synth(text).then(resolve);
    };
    // A browser may block sound until the page has been clicked once; then the line plays silently.
    a.play().catch(() => done());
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
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
