'use client';
/**
 * Shift+M turns Nova's voice off, and on again (Arnav, 5 Dec 2026: "it is quite irritating when the person is
 * reading and Nova is speaking … The command to mute Nova will be Shift+M"). It works the same as the speaker
 * button: Nova stops mid-line, and the choice is remembered in this browser. With Nova off it does nothing.
 */
import { useEffect } from 'react';
import { useNova } from './store';

/** The key that switches Nova's voice, as screen readers announce it (`aria-keyshortcuts`). */
export const VOICE_SHORTCUT = 'Shift+M';

/** Shift+M alone, and not while the founder is typing (a capital M in a box stays a capital M). */
export function isVoiceShortcut(e: KeyboardEvent): boolean {
  if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return false;
  if (e.code !== 'KeyM' && e.key.toLowerCase() !== 'm') return false;
  const t = e.target;
  if (typeof Element !== 'undefined' && t instanceof Element) {
    if (t.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return false;
  }
  return true;
}

/** Listens for Shift+M on the whole page; `toast` says what changed where the page shows toasts. */
export function useVoiceShortcut({ toast = false }: { toast?: boolean } = {}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!isVoiceShortcut(e)) return;
      e.preventDefault();
      const nova = useNova.getState();
      if (!nova.novaOn) return; // her voice is off with her
      nova.toggleVoice();
      if (toast)
        nova.toast(
          useNova.getState().voiceOn
            ? 'Nova’s voice is on.'
            : `Nova’s voice is off. Press ${VOICE_SHORTCUT} to turn it back on.`,
        );
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [toast]);
}
