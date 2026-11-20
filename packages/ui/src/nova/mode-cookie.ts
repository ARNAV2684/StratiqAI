/** Paper or Graphite, as remembered in a cookie (S2.2.2). Plain values, safe to use on the server. */
export type Mode = 'light' | 'dark';

/** The cookie that remembers Paper or Graphite. The app's root layout reads it. */
export const MODE_COOKIE = 'stratiq-mode';

/** The mode a cookie value asks for; anything else is light (Arnav: "Both, start light"). */
export const modeFrom = (value: string | undefined): Mode => (value === 'dark' ? 'dark' : 'light');
