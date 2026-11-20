import { INTRO_COOKIE, INTRO_SEEN } from '@/lib/intro';

/** Remembers, in this browser, that Nova's intro was seen, so the next sign-in goes straight to the app. */
export function markIntroSeen() {
  document.cookie = `${INTRO_COOKIE}=${INTRO_SEEN}; path=/; max-age=31536000; samesite=lax`;
}
