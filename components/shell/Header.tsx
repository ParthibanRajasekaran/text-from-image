import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CopyButton } from '../home/ScrollKit';
import { BrandMark } from '../BrandMark';
import { ROUTES } from '../../router';
import { StatusBadge } from '../ui/StatusBadge';
import { ThemeToggle } from '../ThemeToggle';

interface HeaderProps {
  theme: string | null;
  onToggleTheme: () => void;
}

const REPO = 'https://github.com/ParthibanRajasekaran/rendercheck';
const INSTALL = 'npm i -D @rendercheck/sdk';

// Functions, not constants: router.tsx imports this file, so ROUTES is not defined yet at import time.

/** The links before the Resources menu. The same destinations are in the mobile menu. */
const getPrimary = () => [
  { label: 'Product', href: ROUTES.RENDERCHECK },
  { label: 'Docs', href: ROUTES.DEVELOPERS },
  { label: 'Provenance', href: ROUTES.PROVENANCE },
];

/** Resources menu: guides and notes that are not the product or the docs. */
const getResources = () => [
  { label: 'Playwright', href: ROUTES.PLAYWRIGHT_OCR_TESTING },
  { label: 'Cypress', href: ROUTES.CYPRESS_OCR_TESTING },
  { label: 'Verification debt', href: ROUTES.WHAT_IS_VERIFICATION_DEBT },
  { label: 'Labs', href: ROUTES.LABS },
  { label: 'Changelog', href: ROUTES.CHANGELOG },
];

/**
 * Header: global sticky navigation with theme toggle
 * - Scroll-aware: transparent, then a blurred background when scrolling
 * - Desktop: Product, Docs, Provenance, a Resources menu, GitHub and the install pill
 * - Mobile: a menu button that opens a dialog with the same destinations and the install command.
 *   Focus moves into it, stays in it, and returns to the button on Escape.
 */
export function Header({ theme, onToggleTheme }: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close the mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  const closeMobile = useCallback(() => {
    setIsMobileMenuOpen(false);
    toggleRef.current?.focus();
  }, []);

  // Mobile menu: focus the first control on open, close on Escape, and keep Tab inside the dialog.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const dialog = dialogRef.current;
    const focusable = () => [...(dialog?.querySelectorAll<HTMLElement>('a[href], button') ?? [])];
    focusable()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMobile();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMobileMenuOpen, closeMobile]);

  const isActive = (path: string) => location.pathname === path;

  // The "Developer Beta" tag belongs to the SDK. Consumer tool pages and the home hero already say what
  // the product is, so the tag only shows on developer-facing routes.
  const showBeta = [
    ROUTES.RENDERCHECK,
    ROUTES.DEVELOPERS,
    ROUTES.PROVENANCE,
    ROUTES.ACCESS,
    ROUTES.LABS,
    ROUTES.PLAYWRIGHT_OCR_TESTING,
    ROUTES.CYPRESS_OCR_TESTING,
    ROUTES.WHAT_IS_VERIFICATION_DEBT,
  ].includes(location.pathname as never);

  const linkClass = (active: boolean) =>
    `inline-flex min-h-6 items-center text-small font-medium transition-colors ${active ? 'text-foreground underline underline-offset-8 decoration-signal' : 'text-foreground/70 hover:text-foreground'}`;

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-base ${
        isScrolled ? 'border-b border-border/30 bg-background/95 backdrop-blur-2xl dark:bg-background/95' : 'border-b border-transparent bg-transparent'
      }`}
      style={{ height: 'var(--header-h)' }}
    >
      <nav className="container mx-auto flex h-full items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
        {/* Logo + Badge */}
        <Link to={ROUTES.HOME} className="group flex items-center gap-3">
          <span className="flex items-center gap-2.5 text-h3 tracking-[-0.03em] text-foreground transition-opacity group-hover:opacity-70">
            <BrandMark className="h-7 w-7" />
            RenderCheck
          </span>
          {showBeta && <StatusBadge variant="developer-beta" size="sm" />}
        </Link>

        {/* Desktop nav */}
        <div data-desktop-nav className="hidden items-center gap-8 lg:flex">
          <ul className="m-0 flex list-none items-center gap-6 p-0">
            {getPrimary().map((item) => (
              <li key={item.href}>
                <Link to={item.href} className={linkClass(isActive(item.href))} aria-current={isActive(item.href) ? 'page' : undefined}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <ResourcesMenu key={location.pathname} pathname={location.pathname} linkClass={linkClass} />
            </li>
            <li>
              <a href={REPO} target="_blank" rel="noopener noreferrer" className={linkClass(false)}>
                GitHub
              </a>
            </li>
          </ul>
        </div>

        {/* Right slot: theme and install */}
        <div className="flex items-center gap-2 sm:gap-4">
          {theme && <ThemeToggle theme={theme} toggleTheme={onToggleTheme} />}
          <span className="hidden lg:inline-flex">
            <InstallPill />
          </span>

          {/* Mobile menu button */}
          <button
            ref={toggleRef}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control transition-colors hover:bg-muted lg:hidden"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {isMobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {isMobileMenuOpen && (
        <div
          id="mobile-menu"
          ref={dialogRef}
          className="absolute left-0 right-0 top-full border-b border-border/50 bg-background lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="container mx-auto px-4 py-4">
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {getPrimary().map((item) => (
                <li key={item.href}>
                  <MobileLink to={item.href} active={isActive(item.href)}>
                    {item.label}
                  </MobileLink>
                </li>
              ))}
            </ul>
            <p className="mb-1 mt-4 px-3 text-eyebrow uppercase text-muted-foreground">Resources</p>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {getResources().map((item) => (
                <li key={item.href}>
                  <MobileLink to={item.href} active={isActive(item.href)}>
                    {item.label}
                  </MobileLink>
                </li>
              ))}
            </ul>
            <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
              <li>
                <a href={REPO} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center rounded-control px-3 text-body text-foreground transition-colors hover:bg-muted">
                  GitHub
                </a>
              </li>
            </ul>
            <div className="mt-4 px-3">
              <InstallPill />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function MobileLink({ to, active, children }: { to: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className={`flex min-h-11 items-center rounded-control px-3 text-body transition-colors ${active ? 'bg-muted font-medium text-foreground' : 'text-foreground hover:bg-muted'}`}
      aria-current={active ? 'page' : undefined}
    >
      {children}
    </Link>
  );
}

/**
 * The Resources menu (remounted on each route change, so it starts closed): a button that opens a list of links. Enter, Space or ArrowDown open it and move focus
 * to the first item; the arrows, Home and End move between items; Escape closes it and returns focus to the
 * button; a click outside it, or focus leaving it, closes it.
 */
function ResourcesMenu({ pathname, linkClass }: { pathname: string; linkClass: (active: boolean) => string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [focusFirst, setFocusFirst] = useState(false);
  const items = () => [...(wrapRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  useEffect(() => {
    if (open && focusFirst) items()[0]?.focus();
  }, [open, focusFirst]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  const openMenu = () => {
    setFocusFirst(true);
    setOpen(true);
  };
  const close = (returnFocus: boolean) => {
    setOpen(false);
    setFocusFirst(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  const onMenuKey = (e: React.KeyboardEvent) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      list[(at + 1) % list.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      list[(at - 1 + list.length) % list.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      list[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      list[list.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  };

  const hasActive = getResources().some((r) => r.href === pathname);

  return (
    <div
      ref={wrapRef}
      className="relative"
      onBlur={(e) => {
        if (open && !wrapRef.current?.contains(e.relatedTarget as Node | null)) close(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="resources-menu"
        className={`${linkClass(hasActive)} gap-1 bg-transparent`}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            openMenu();
          } else if (e.key === 'Escape' && open) {
            close(true);
          }
        }}
      >
        Resources
        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      {open && (
        <ul
          id="resources-menu"
          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the ARIA menu pattern: the list is the menu and handles the arrow keys
          role="menu"
          aria-label="Resources"
          onKeyDown={onMenuKey}
          className="absolute left-0 top-full z-50 m-0 mt-2 min-w-48 list-none rounded-card border border-border bg-background p-2"
        >
          {getResources().map((item) => (
            <li key={item.href} role="none">
              <Link
                to={item.href}
                role="menuitem"
                className={`flex min-h-9 items-center rounded-control px-3 text-small transition-colors hover:bg-muted ${pathname === item.href ? 'font-medium text-foreground' : 'text-foreground/80'}`}
                aria-current={pathname === item.href ? 'page' : undefined}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One-click install: copies the command rather than navigating, so the primary action takes zero page loads. */
function InstallPill() {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-3.5 pr-1.5 font-mono text-eyebrow text-foreground">
      <span>{INSTALL}</span>
      <CopyButton text={INSTALL} label="Copy install command" />
    </span>
  );
}
