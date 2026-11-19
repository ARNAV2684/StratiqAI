import { actionItem, type ActionItemDescriptor } from '../shared/items';
import { processLock, type KeyedLock } from '../shared/lock';
import { silentLogger, type ConnectorLogger } from '../shared/redact';
import type { QuickBooksConnectionSecret, TokenStore } from '../shared/secret-store';
import type { Clock, FetchLike } from '../shared/types';
import { IntuitOAuthError, refreshQuickBooksTokens, type QuickBooksOAuthConfig } from './oauth';

/**
 * Keeps a QuickBooks connection's tokens fresh (S7.1.2, S7.1.3).
 *
 * - The access token lasts about an hour. `getAccess` refreshes it a few minutes before it expires.
 * - Intuit rotates the refresh token. **The newest one is saved before anything else happens**; using
 *   an old one later would break the connection.
 * - A refresh token that is never used expires (about 100 days). `health` warns before that.
 * - When Intuit says the refresh token is dead (`invalid_grant`), the connection is broken: the caller
 *   gets a High item and asks the founder to reconnect. A passing outage is not "broken".
 * - Several workers may serve one company. A refresh runs under a lock per company (`lock`), and
 *   re-reads the stored tokens once it holds the lock: if another worker refreshed meanwhile, its
 *   token is used and Intuit is not called again (stabilization ST5).
 */
export class QuickBooksConnectionBrokenError extends Error {
  constructor(readonly item: ActionItemDescriptor) {
    super(item.message);
    this.name = 'QuickBooksConnectionBrokenError';
  }
}

export interface QuickBooksAccess {
  accessToken: string;
  realmId: string;
}

export type QuickBooksTokenHealth =
  | { status: 'not-connected' }
  | { status: 'ok'; refreshTokenExpiresAt: number; daysLeft: number }
  | { status: 'expiring-soon'; refreshTokenExpiresAt: number; daysLeft: number; item: ActionItemDescriptor }
  | { status: 'broken'; item: ActionItemDescriptor };

export interface QuickBooksTokenManager {
  /** A valid access token and the company ID, refreshing first when needed. */
  getAccess(): Promise<QuickBooksAccess>;
  /** Refresh now, whatever the expiry says (after a 401 from the API). */
  forceRefresh(): Promise<QuickBooksAccess>;
  /** Is the connection healthy, about to lapse, or broken? Never calls Intuit. */
  health(): Promise<QuickBooksTokenHealth>;
}

const DAY = 24 * 3600;

export function brokenConnectionItem(companyId: string, why: string): ActionItemDescriptor {
  return actionItem({
    code: 'connection-broken',
    companyId,
    source: 'quickbooks',
    title: 'QuickBooks needs to be reconnected',
    message: `We can no longer read your QuickBooks (${why}). Your numbers may be out of date. Reconnect QuickBooks to bring them up to date; nothing you already have is lost.`,
    details: { reason: why },
  });
}

export function createQuickBooksTokenManager(options: {
  companyId: string;
  config: QuickBooksOAuthConfig;
  tokens: TokenStore<QuickBooksConnectionSecret>;
  fetch: FetchLike;
  clock: Clock;
  logger?: ConnectorLogger;
  /** Refresh this many seconds before the access token expires. Default 300. */
  refreshSkewSeconds?: number;
  /** Warn this many days before the refresh token expires. Default 14. */
  warnBeforeDays?: number;
  /** Called after a refresh, so the caller can update `refresh token expires at` on the connection row. */
  onRefreshed?: (expiry: {
    accessTokenExpiresAt: number;
    refreshTokenExpiresAt: number;
  }) => void | Promise<void>;
  /** Called once when the connection turns out to be broken, so the caller can mark it and file the item. */
  onBroken?: (item: ActionItemDescriptor) => void | Promise<void>;
  /** A lock shared by every worker that refreshes this company's tokens. Default: this process only. */
  lock?: KeyedLock;
}): QuickBooksTokenManager {
  const skew = options.refreshSkewSeconds ?? 300;
  const warnDays = options.warnBeforeDays ?? 14;
  const logger = options.logger ?? silentLogger;
  const now = () => Math.floor(options.clock.now() / 1000);
  let inFlight: Promise<QuickBooksAccess> | null = null;
  const lock = options.lock ?? processLock;
  const lockKey = `quickbooks-token:${options.companyId}`;
  /** The access token this manager last handed out, to tell after a 401 whether another worker already refreshed. */
  let lastHandedOut: string | undefined;

  const isFresh = (secret: QuickBooksConnectionSecret) => secret.accessTokenExpiresAt - skew > now();
  const hand = (secret: { accessToken: string; realmId: string }): QuickBooksAccess => {
    lastHandedOut = secret.accessToken;
    return { accessToken: secret.accessToken, realmId: secret.realmId };
  };

  async function broken(why: string): Promise<never> {
    const item = brokenConnectionItem(options.companyId, why);
    await options.onBroken?.(item);
    throw new QuickBooksConnectionBrokenError(item);
  }

  async function refresh(secret: QuickBooksConnectionSecret): Promise<QuickBooksAccess> {
    if (secret.refreshTokenExpiresAt <= now()) return broken('the sign-in approval has expired');
    let fresh;
    try {
      fresh = await refreshQuickBooksTokens({
        config: options.config,
        refreshToken: secret.refreshToken,
        fetch: options.fetch,
        clock: options.clock,
      });
    } catch (e) {
      if (e instanceof IntuitOAuthError && e.invalidGrant)
        return broken('the sign-in approval was withdrawn or has expired');
      logger.warn('QuickBooks token refresh failed; will retry', e);
      throw e;
    }
    // Save first. If saving fails we must not hand out a token whose refresh partner is lost.
    await options.tokens.save(options.companyId, { realmId: secret.realmId, ...fresh });
    await options.onRefreshed?.({
      accessTokenExpiresAt: fresh.accessTokenExpiresAt,
      refreshTokenExpiresAt: fresh.refreshTokenExpiresAt,
    });
    return hand({ accessToken: fresh.accessToken, realmId: secret.realmId });
  }

  /** Refresh while holding the company's lock, unless another worker already did it. */
  function refreshUnderLock(force: boolean): Promise<QuickBooksAccess> {
    const stale = lastHandedOut;
    return lock.withLock(lockKey, async () => {
      const secret = await load();
      const refreshedElsewhere = force ? stale !== undefined && secret.accessToken !== stale : true;
      if (refreshedElsewhere && isFresh(secret)) return hand(secret);
      return refresh(secret);
    });
  }

  /** Two callers at once share one refresh: Intuit would reject the second use of a rotated token. */
  function singleFlight(run: () => Promise<QuickBooksAccess>): Promise<QuickBooksAccess> {
    inFlight ??= run().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  async function load(): Promise<QuickBooksConnectionSecret> {
    const secret = await options.tokens.load(options.companyId);
    if (!secret) return broken('QuickBooks is not connected');
    return secret;
  }

  return {
    async getAccess() {
      if (inFlight) return inFlight;
      const secret = await load();
      if (isFresh(secret)) return hand(secret);
      return singleFlight(() => refreshUnderLock(false));
    },
    forceRefresh() {
      return singleFlight(() => refreshUnderLock(true));
    },
    async health() {
      const secret = await options.tokens.load(options.companyId);
      if (!secret) return { status: 'not-connected' };
      const secondsLeft = secret.refreshTokenExpiresAt - now();
      if (secondsLeft <= 0)
        return {
          status: 'broken',
          item: brokenConnectionItem(options.companyId, 'the sign-in approval has expired'),
        };
      const daysLeft = Math.floor(secondsLeft / DAY);
      if (secondsLeft <= warnDays * DAY)
        return {
          status: 'expiring-soon',
          refreshTokenExpiresAt: secret.refreshTokenExpiresAt,
          daysLeft,
          item: actionItem({
            code: 'connection-expiring',
            companyId: options.companyId,
            source: 'quickbooks',
            title: 'Your QuickBooks connection is about to expire',
            message: `Your QuickBooks sign-in approval runs out in ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Reconnect QuickBooks before then so your numbers keep updating.`,
            details: { daysLeft, expiresAt: new Date(secret.refreshTokenExpiresAt * 1000).toISOString() },
          }),
        };
      return { status: 'ok', refreshTokenExpiresAt: secret.refreshTokenExpiresAt, daysLeft };
    },
  };
}
