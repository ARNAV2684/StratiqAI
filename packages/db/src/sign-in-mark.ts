import { createHmac } from 'node:crypto';

/**
 * Which login a failed sign-in was for (SEC3.E), without keeping the address. Keyed with the server's own
 * secret, so nobody reading the audit log can find an address by hashing guesses. Server only.
 */
export const signInMark = (email: string, serverKey: string): string =>
  createHmac('sha256', serverKey).update(`sign-in:${email.trim().toLowerCase()}`).digest('hex').slice(0, 32);
