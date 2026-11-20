/**
 * Nova's voice (S2.8.7). Arnav, 21 Nov 2026: "On by default, with mute", in the ElevenLabs voice from the
 * YC demo. Each line is asked of the app's voice route (`/api/nova/voice`), which keeps the ElevenLabs key
 * on the server; while a clip plays, the orb pulses. When the route has no key, or the request fails, the
 * browser's own voice reads the line instead.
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

let audio: HTMLAudioElement | null = null;
let settle: (() => void) | null = null;
let pulse: ReturnType<typeof setInterval> | undefined;
let token = 0;
/** Clip URLs already fetched this visit, by text. */
const clips = new Map<string, string>();

function stopAudio() {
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
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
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

export function hush() {
  token++;
  stopAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
