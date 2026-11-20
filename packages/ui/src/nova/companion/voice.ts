/**
 * Nova's voice (S2.8.7): kept as in the demo, behind an on/off switch that starts off until DEC-15 is
 * decided. The demo's studio clips spoke the demo's numbers, so they are not ported; the browser's own
 * speech reads each line.
 */
export const novaPulse = { value: 0 }; // bumped while Nova talks; the orb reads it to pulse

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

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Speak text; resolves when finished or cancelled. */
export function speak(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!voiceSupported()) return resolve();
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

export function hush() {
  if (voiceSupported()) window.speechSynthesis.cancel();
}
