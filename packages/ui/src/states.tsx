'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import type { IconName } from './icons';
import { PRACTICE_BANNER_TEXT } from './brand';
import { cx } from './cx';

/* ---------------------------------------------------------------- Empty state */

export interface EmptyStateProps {
  title: string;
  /** One or two plain-English sentences: what is missing and what to do. */
  children?: ReactNode;
  icon?: IconName;
  /** A button or link, e.g. "Connect Stripe". */
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, children, icon = 'info', action, className }: EmptyStateProps) {
  return (
    <div className={cx('sq-empty', className)}>
      <span className="sq-empty__icon">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="sq-empty__title">{title}</h3>
      {children ? <p className="sq-empty__body">{children}</p> : null}
      {action ? <div className="sq-empty__action">{action}</div> : null}
    </div>
  );
}

/* ---------------------------------------------------------------- Error state */

export interface ErrorStateProps {
  title?: string;
  /** What happened, in plain English. Never an error code alone. */
  children?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  children,
  onRetry,
  retryLabel = 'Try again',
  className,
}: ErrorStateProps) {
  return (
    <div className={cx('sq-empty sq-empty--error', className)} role="alert">
      <span className="sq-empty__icon">
        <Icon name="alert" size={22} />
      </span>
      <h3 className="sq-empty__title">{title}</h3>
      {children ? <p className="sq-empty__body">{children}</p> : null}
      {onRetry ? (
        <div className="sq-empty__action">
          <button type="button" className="sq-button sq-button--secondary" onClick={onRetry}>
            {retryLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- Skeleton */

export interface SkeletonProps {
  /** `text` is one line, `block` fills its box, `card` is a metric-card shape. */
  variant?: 'text' | 'block' | 'card';
  width?: string;
  height?: string;
  /** How many text lines. */
  lines?: number;
  /** Said to screen readers. Default "Loading". */
  label?: string;
  className?: string;
}

export function Skeleton({
  variant = 'text',
  width,
  height,
  lines = 1,
  label = 'Loading',
  className,
}: SkeletonProps) {
  if (variant === 'card') {
    return (
      <div className={cx('sq-card sq-skeleton-card', className)} role="status" aria-label={label}>
        <span className="sq-skeleton" style={{ width: '40%' }} />
        <span className="sq-skeleton sq-skeleton--tall" style={{ width: '65%' }} />
        <span className="sq-skeleton" style={{ width: '50%' }} />
      </div>
    );
  }
  return (
    <span className={cx('sq-skeleton-group', className)} role="status" aria-label={label}>
      {Array.from({ length: variant === 'text' ? lines : 1 }, (_, i) => (
        <span
          key={i}
          className={cx('sq-skeleton', variant === 'block' && 'sq-skeleton--block')}
          style={{
            width: width ?? (variant === 'text' && i === lines - 1 && lines > 1 ? '60%' : '100%'),
            height,
          }}
        />
      ))}
    </span>
  );
}

/* ---------------------------------------------------------------- Banner */

export type BannerTone = 'practice' | 'info' | 'warn' | 'error' | 'good';

export interface BannerProps {
  tone?: BannerTone;
  children?: ReactNode;
  /** A link or button at the end of the banner. */
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const bannerIcon: Record<BannerTone, IconName> = {
  practice: 'info',
  info: 'info',
  warn: 'alert',
  error: 'alert',
  good: 'check',
};

/**
 * A strip across the top of a page or section. The `practice` tone is the
 * "Practice company · test data" banner shown on every page of the practice company.
 */
export function Banner({ tone = 'info', children, action, onDismiss, className }: BannerProps) {
  return (
    <div
      className={cx('sq-banner', `sq-banner--${tone}`, className)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon name={bannerIcon[tone]} size={16} />
      <div className="sq-banner__text">{children ?? (tone === 'practice' ? PRACTICE_BANNER_TEXT : null)}</div>
      {action ? <div className="sq-banner__action">{action}</div> : null}
      {onDismiss ? (
        <button
          type="button"
          className="sq-icon-button sq-icon-button--sm"
          aria-label="Dismiss"
          onClick={onDismiss}
        >
          <Icon name="close" size={14} />
        </button>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- Toast */

export type ToastTone = 'good' | 'info' | 'error';

export interface ToastOptions {
  tone?: ToastTone;
  /** Milliseconds before it leaves. Default 5000. 0 keeps it until dismissed. */
  duration?: number;
}

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastApi {
  toast: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi>({ toast: () => undefined });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (message: string, options: ToastOptions = {}) => {
      const id = nextId.current++;
      setItems((list) => [...list, { id, message, tone: options.tone ?? 'good' }]);
      const duration = options.duration ?? 5000;
      if (duration > 0)
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        );
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const timer of map.values()) clearTimeout(timer);
    };
  }, []);

  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="sq-toasts" role="region" aria-label="Notifications" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx('sq-toast', `sq-toast--${t.tone}`)}
            role={t.tone === 'error' ? 'alert' : 'status'}
          >
            <Icon name={t.tone === 'error' ? 'alert' : t.tone === 'good' ? 'check' : 'info'} size={16} />
            <span className="sq-toast__text">{t.message}</span>
            <button
              type="button"
              className="sq-icon-button sq-icon-button--sm"
              aria-label="Dismiss notification"
              onClick={() => dismiss(t.id)}
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** `const { toast } = useToast(); toast('Saved')`. Needs a <ToastProvider> above it. */
export function useToast(): ToastApi {
  return useContext(ToastContext);
}
