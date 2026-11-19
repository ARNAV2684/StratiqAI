'use client';

import { useEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Icon } from './icons';
import type { IconName } from './icons';
import { cx } from './cx';

/* ---------------------------------------------------------------- App shell */

export interface NavItem {
  href: string;
  label: string;
  icon?: IconName;
  /** A small count beside the label, e.g. open Action required items. */
  badge?: number;
  /** What the count means, for screen readers: "3 open items". */
  badgeLabel?: string;
}

export interface NavLinkRenderProps {
  href: string;
  className: string;
  'aria-current': 'page' | undefined;
  onClick?: () => void;
  children: ReactNode;
}

export interface AppShellProps {
  /** The wordmark at the top of the sidebar. */
  brand: ReactNode;
  /** The rooms, top of the sidebar. */
  nav: NavItem[];
  /** The bottom group: Action required, Connections, Settings. */
  bottomNav?: NavItem[];
  /** The current path, used to mark the selected room. */
  currentPath: string;
  /** Render a link with the app's router (`next/link`). Defaults to a plain anchor. */
  renderLink?: (props: NavLinkRenderProps) => ReactNode;
  /** A banner above everything, e.g. the practice-company banner. */
  banner?: ReactNode;
  /** The search box in the top bar. */
  search?: ReactNode;
  /** Top-bar controls on the right: date range, privacy, help, bell, profile. */
  actions?: ReactNode;
  /** A panel beside the content, e.g. the Ask side panel. */
  aside?: ReactNode;
  /** Label of the primary navigation. Default "Rooms". */
  navLabel?: string;
  children: ReactNode;
}

function isCurrent(currentPath: string, href: string): boolean {
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

function NavList({
  items,
  currentPath,
  renderLink,
  onNavigate,
}: {
  items: NavItem[];
  currentPath: string;
  renderLink: (props: NavLinkRenderProps) => ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <ul className="sq-nav__list">
      {items.map((item) => (
        <li key={item.href}>
          {renderLink({
            href: item.href,
            className: 'sq-nav__link',
            'aria-current': isCurrent(currentPath, item.href) ? 'page' : undefined,
            onClick: onNavigate,
            children: (
              <>
                {item.icon ? <Icon name={item.icon} /> : null}
                <span className="sq-nav__label">{item.label}</span>
                {item.badge ? (
                  <span className="sq-nav__badge">
                    <span aria-hidden="true">{item.badge}</span>
                    <span className="sq-sr-only">, {item.badgeLabel ?? `${item.badge} new`}</span>
                  </span>
                ) : null}
              </>
            ),
          })}
        </li>
      ))}
    </ul>
  );
}

const defaultLink = ({ children, ...props }: NavLinkRenderProps) => <a {...props}>{children}</a>;

/**
 * The frame of every signed-in page: a left sidebar with the rooms and a top bar with search.
 * Under 768px the sidebar becomes a drawer opened from a menu button (the mobile shell).
 */
export function AppShell({
  brand,
  nav,
  bottomNav = [],
  currentPath,
  renderLink = defaultLink,
  banner,
  search,
  actions,
  aside,
  navLabel = 'Rooms',
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sidebarBody = (onNavigate?: () => void) => (
    <>
      <nav aria-label={navLabel} className="sq-nav">
        <NavList items={nav} currentPath={currentPath} renderLink={renderLink} onNavigate={onNavigate} />
      </nav>
      {bottomNav.length > 0 ? (
        <nav aria-label="Account" className="sq-nav sq-nav--bottom">
          <NavList
            items={bottomNav}
            currentPath={currentPath}
            renderLink={renderLink}
            onNavigate={onNavigate}
          />
        </nav>
      ) : null}
    </>
  );

  return (
    <div className="sq-shell" data-slot="shell">
      <a className="sq-skip-link" href="#sq-main">
        Skip to content
      </a>
      {banner ? <div className="sq-shell__banner">{banner}</div> : null}
      <div className="sq-shell__body">
        <aside className="sq-shell__sidebar" data-slot="sidebar">
          <div className="sq-shell__brand">{brand}</div>
          {sidebarBody()}
        </aside>
        <div className="sq-shell__main">
          <header className="sq-shell__topbar" data-slot="topbar">
            <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
              <Dialog.Trigger asChild>
                <button type="button" className="sq-icon-button sq-shell__menu" aria-label="Open menu">
                  <Icon name="menu" />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="sq-overlay" />
                <Dialog.Content className="sq-nav-drawer" aria-describedby={undefined}>
                  <div className="sq-nav-drawer__head">
                    <Dialog.Title className="sq-shell__brand">{brand}</Dialog.Title>
                    <Dialog.Close asChild>
                      <button type="button" className="sq-icon-button" aria-label="Close menu">
                        <Icon name="close" />
                      </button>
                    </Dialog.Close>
                  </div>
                  {sidebarBody(() => setDrawerOpen(false))}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            {search ? <div className="sq-shell__search">{search}</div> : null}
            {actions ? <div className="sq-shell__actions">{actions}</div> : null}
          </header>
          <div className="sq-shell__content-row">
            <main id="sq-main" className="sq-shell__content" data-slot="content" tabIndex={-1}>
              {children}
            </main>
            {aside}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Top-bar pieces */

export interface SearchBoxProps {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  /** Focus the box on Ctrl+K / ⌘K. Default true. */
  shortcut?: boolean;
}

export function SearchBox({
  placeholder = 'Search',
  value,
  onChange,
  onSubmit,
  shortcut = true,
}: SearchBoxProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [inner, setInner] = useState('');
  const text = value ?? inner;

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shortcut]);

  return (
    <form
      role="search"
      className="sq-search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.(text);
      }}
    >
      <Icon name="search" size={16} />
      <input
        ref={ref}
        type="search"
        aria-label="Search"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setInner(e.target.value);
          onChange?.(e.target.value);
        }}
      />
      {shortcut ? (
        <kbd className="sq-search__kbd" aria-hidden="true">
          Ctrl K
        </kbd>
      ) : null}
    </form>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Required: the button has no visible text. */
  label: string;
  badge?: number;
}

export function IconButton({ icon, label, badge, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button type={type} className={cx('sq-icon-button', className)} title={label} {...rest}>
      <Icon name={icon} />
      <span className="sq-sr-only">{label}</span>
      {badge ? (
        <span className="sq-icon-button__badge">
          <span className="sq-sr-only">, </span>
          {badge}
        </span>
      ) : null}
    </button>
  );
}

/* ---------------------------------------------------------------- Page header */

export interface PageHeaderProps {
  title: string;
  /** One plain-English line under the title. */
  description?: ReactNode;
  /** "Data as of 31 Oct 2026 · Last synced 19 Nov 2026, 6:04 am". Shown on every page (S9.4.3). */
  dataAge?: ReactNode;
  /** Buttons on the right. */
  actions?: ReactNode;
  /** Above the title: a back link or breadcrumb. */
  eyebrow?: ReactNode;
}

export function PageHeader({ title, description, dataAge, actions, eyebrow }: PageHeaderProps) {
  return (
    <header className="sq-page-header">
      <div className="sq-page-header__text">
        {eyebrow ? <div className="sq-page-header__eyebrow">{eyebrow}</div> : null}
        <h1 className="sq-page-header__title">{title}</h1>
        {description ? <p className="sq-page-header__description">{description}</p> : null}
        {dataAge ? <p className="sq-page-header__age">{dataAge}</p> : null}
      </div>
      {actions ? <div className="sq-page-header__actions">{actions}</div> : null}
    </header>
  );
}

/* ---------------------------------------------------------------- Page, grid, card, stack */

/** The padded, width-limited column that holds a page. */
export function Page({
  children,
  narrow,
  className,
}: {
  children: ReactNode;
  narrow?: boolean;
  className?: string;
}) {
  return <div className={cx('sq-page', narrow && 'sq-page--narrow', className)}>{children}</div>;
}

export interface GridProps {
  /** Most columns on a wide screen. Columns drop away as the screen narrows; one on a phone. */
  columns?: 1 | 2 | 3 | 4;
  children: ReactNode;
  className?: string;
}

export function Grid({ columns = 3, children, className }: GridProps) {
  return (
    <div className={cx('sq-grid', className)} data-columns={columns}>
      {children}
    </div>
  );
}

export interface CardProps {
  title?: string;
  /** One plain-English line under the title. */
  description?: ReactNode;
  /** Controls at the top right of the card. */
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** Heading level of the title. Default 2. */
  level?: 2 | 3;
  style?: CSSProperties;
}

export function Card({ title, description, actions, children, className, level = 2, style }: CardProps) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section className={cx('sq-card', className)} style={style}>
      {title || actions ? (
        <div className="sq-card__head">
          <div>
            {title ? <Heading className="sq-card__title">{title}</Heading> : null}
            {description ? <p className="sq-card__description">{description}</p> : null}
          </div>
          {actions ? <div className="sq-card__actions">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Stack({
  children,
  gap = 4,
  row,
  wrap,
  className,
}: {
  children: ReactNode;
  gap?: 1 | 2 | 3 | 4 | 6 | 8;
  row?: boolean;
  wrap?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cx('sq-stack', row && 'sq-stack--row', wrap && 'sq-stack--wrap', className)}
      data-gap={gap}
    >
      {children}
    </div>
  );
}
