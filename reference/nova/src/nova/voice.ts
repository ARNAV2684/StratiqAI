// Nova's voice. Scripted lines play studio clips (ElevenLabs, voice "Atlas Pro") from public/voice/;
// anything said on the fly, like a Lab verdict for new numbers, falls back to browser speech synthesis.
export const novaPulse = { value: 0 }; // bumped while Nova talks; the mascot reads it to move its mouth

let chosen: SpeechSynthesisVoice | null = null;
const PREFERRED = [/Aria.*Natural/i, /Jenny.*Natural/i, /Ava.*Natural/i, /Google UK English Female/i, /Samantha/i, /Google US English/i, /Zira/i];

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

export const voiceSupported = () => typeof window !== 'undefined' && ('speechSynthesis' in window || 'Audio' in window);

/**
 * The lookup key for a line. The manifest holds each line as it was captured, and callers pass it as they wrote it;
 * this must map both to the same string so the clip is found, without letting two different lines collide.
 */
export function clipKey(text: string): string {
  // keep decimal points between digits so $1.37M and $137M stay different lines, then drop spacing, case and punctuation
  return text
    .toLowerCase()
    .replace(/(\d)\.(\d)/g, '$1p$2')
    .replace(/[^a-z0-9]+/g, '');
}

// text key → clip URL, loaded once
let clips: Promise<Map<string, string>> | null = null;
function loadClips() {
  clips ??= fetch('/voice/manifest.json')
    .then((r) => (r.ok ? r.json() : []))
    .then((rows: { text: string; file: string }[]) => new Map(rows.map((r) => [clipKey(r.text), `/voice/${r.file}`])))
    .catch(() => new Map());
  return clips;
}
if (typeof window !== 'undefined') loadClips();

let audio: HTMLAudioElement | null = null;
let settle: (() => void) | null = null; // resolves the speak() that owns the playing clip
let pulse: ReturnType<typeof setInterval> | undefined;
let speakToken = 0;

function stopAudio() {
  clearInterval(pulse);
  if (audio) {
    audio.onended = audio.onerror = null;
    audio.pause();
    audio = null;
  }
  const s = settle;
  settle = null;
  s?.(); // a cut-off clip still finishes its speak(), like speechSynthesis.cancel() does
}

function synth(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const s = window.speechSynthesis;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*_~`]/g, '').replace(/\$/g, ' $').replace(/—/g, ', '));
    if (chosen) u.voice = chosen;
    u.rate = 1.03;
    u.pitch = 1;
    u.onboundary = () => (novaPulse.value = 1);
    u.onend = () => resolve();
    u.onerror = () => resolve();
    s.speak(u);
  });
}

/** Speak text; resolves when finished or cancelled. */
export async function speak(text: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const token = ++speakToken;
  stopAudio();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const url = (await loadClips()).get(clipKey(text));
  if (token !== speakToken) return; // something newer started while the manifest loaded
  if (!url) return synth(text);

  return new Promise((resolve) => {
    const a = new Audio(url);
    audio = a;
    settle = resolve;
    // on failure, hand the line to the browser voice; better than silence
    const fallback = () => {
      if (audio !== a) return;
      settle = null;
      stopAudio();
      synth(text).then(resolve);
    };
    a.onended = () => audio === a && stopAudio();
    a.onerror = fallback;
    pulse = setInterval(() => (novaPulse.value = 1), 140);
    a.play().catch(fallback); // autoplay blocked or decode failed
  });
}

export function hush() {
  speakToken++;
  stopAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
