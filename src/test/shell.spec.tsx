/**
 * Scenarios of site-structure for the header and the footer: the items, the Resources menu, the mobile
 * menu, the footer columns, the absence of a personal profile link and the Support text.
 */
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Header } from '../../components/shell/Header';
import { Footer } from '../../components/shell/Footer';
import { ROUTES, router } from '../../router';

const root = path.join(__dirname, '..', '..');
const REPO = 'https://github.com/ParthibanRajasekaran/rendercheck';

afterEach(() => cleanup());

function renderHeader(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Header theme="light" onToggleTheme={() => {}} />
    </MemoryRouter>,
  );
}
const renderFooter = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>,
  );

const desktopNav = (c: HTMLElement) => c.querySelector('[data-desktop-nav]') as HTMLElement;
const RESOURCES = [
  ['Playwright', ROUTES.PLAYWRIGHT_OCR_TESTING],
  ['Cypress', ROUTES.CYPRESS_OCR_TESTING],
  ['Verification debt', ROUTES.WHAT_IS_VERIFICATION_DEBT],
  ['Labs', ROUTES.LABS],
] as const;

describe('header', () => {
  it('site-structure: Header items', () => {
    const { container } = renderHeader();
    const nav = desktopNav(container);
    expect(nav).not.toBeNull();
    const links = [...nav.querySelectorAll(':scope > ul > li > a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(links).toEqual([
      ['Product', '/rendercheck'],
      ['Provenance', '/provenance'],
      ['Docs', '/developers'],
      ['Changelog', '/changelog'],
      ['GitHub', REPO],
    ]);
    // Resources is a menu button between Changelog and GitHub
    const order = [...nav.querySelectorAll(':scope > ul > li')].map((li) => li.textContent?.trim());
    expect(order).toEqual(['Product', 'Provenance', 'Docs', 'Changelog', 'Resources', 'GitHub']);
    expect(within(nav).getByRole('button', { name: 'Resources' })).toBeTruthy();
    // the install control is in the header, and these names are gone
    expect(within(container.querySelector('header') as HTMLElement).getAllByRole('button', { name: /copy install command/i }).length).toBeGreaterThanOrEqual(1);
    const names = [...(container.querySelector('header') as HTMLElement).querySelectorAll('a')].map((a) => a.textContent?.trim());
    for (const gone of ['Access', 'SDK', 'npm', 'Labs']) expect(names).not.toContain(gone);
    expect(nav.textContent).not.toMatch(/Labs|Access/);
  });

  it('site-structure: Resources menu', async () => {
    const user = userEvent.setup();
    const { container } = renderHeader();
    const nav = desktopNav(container);
    const button = within(nav).getByRole('button', { name: 'Resources' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(within(nav).queryByRole('menu')).toBeNull();
    await user.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const menu = within(nav).getByRole('menu');
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map((i) => [i.textContent?.trim(), i.getAttribute('href')])).toEqual(RESOURCES.map(([l, h]) => [l, h]));
    // focus moves into the menu
    expect(document.activeElement).toBe(items[0]);
  });

  it('opens the Resources menu with the keyboard, moves with the arrows and closes with Escape', async () => {
    const user = userEvent.setup();
    const { container } = renderHeader();
    const nav = desktopNav(container);
    const button = within(nav).getByRole('button', { name: 'Resources' });
    button.focus();
    await user.keyboard('{Enter}');
    const items = within(nav).getAllByRole('menuitem');
    expect(document.activeElement).toBe(items[0]);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[1]);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(items[items.length - 1]);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[0]);
    await user.keyboard('{Escape}');
    expect(within(nav).queryByRole('menu')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
    // ArrowDown on the closed button also opens it
    await user.keyboard('{ArrowDown}');
    expect(within(nav).getByRole('menu')).toBeTruthy();
    // a click outside closes it
    await user.click(document.body);
    expect(within(nav).queryByRole('menu')).toBeNull();
  });

  it('closes the menu when focus leaves it', async () => {
    const user = userEvent.setup();
    const { container } = renderHeader();
    const nav = desktopNav(container);
    await user.click(within(nav).getByRole('button', { name: 'Resources' }));
    const items = within(nav).getAllByRole('menuitem');
    items[items.length - 1].focus();
    await user.tab();
    expect(within(nav).queryByRole('menu')).toBeNull();
  });

  it('site-structure: Mobile menu matches', async () => {
    const user = userEvent.setup();
    const { container } = renderHeader();
    const toggle = screen.getByRole('button', { name: 'Open menu' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await user.click(toggle);
    expect(screen.getByRole('button', { name: 'Close menu' }).getAttribute('aria-expanded')).toBe('true');
    const dialog = screen.getByRole('dialog', { name: 'Mobile navigation' });
    const mobile = [...dialog.querySelectorAll('a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);

    // desktop: the top links plus every Resources item
    const nav = desktopNav(container);
    const top = [...nav.querySelectorAll(':scope > ul > li > a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    const wanted = [...top, ...RESOURCES.map(([l, h]) => [l, h])];
    expect([...mobile].sort()).toEqual([...wanted].sort());
    expect(within(dialog).getByText('Resources')).toBeTruthy();
    // the install control exists in the mobile menu too, and has a 44 px touch target class
    const copy = within(dialog).getByRole('button', { name: /copy install command/i });
    expect(copy.className).toMatch(/min-h-11/);
  });

  it('moves focus into the mobile menu, keeps it there and gives it back on Escape', async () => {
    const user = userEvent.setup();
    renderHeader();
    const toggle = screen.getByRole('button', { name: 'Open menu' });
    await user.click(toggle);
    const dialog = screen.getByRole('dialog', { name: 'Mobile navigation' });
    const focusable = [...dialog.querySelectorAll<HTMLElement>('a, button')];
    expect(document.activeElement).toBe(focusable[0]);
    // Tab from the last control wraps to the first, Shift+Tab from the first wraps to the last
    focusable[focusable.length - 1].focus();
    await user.tab();
    expect(document.activeElement).toBe(focusable[0]);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(focusable[focusable.length - 1]);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open menu' }));
  });
});

describe('header badge', () => {
  it('shows the Developer Beta badge the same way on every route, and hides it below sm so the logo does not wrap', () => {
    for (const route of ['/', '/provenance', '/about', '/image-to-text']) {
      const { container, unmount } = renderHeader(route);
      const badge = container.querySelector('[data-header-badge]') as HTMLElement;
      expect(badge, route).not.toBeNull();
      expect(badge.textContent, route).toMatch(/developer beta/i);
      expect(badge.className, route).toMatch(/\bhidden\b/);
      expect(badge.className, route).toMatch(/\bsm:inline-flex\b/);
      expect(badge.className, route).toMatch(/whitespace-nowrap/);
      unmount();
    }
  });
});

describe('footer', () => {
  /** Column title to the labels of its links. */
  function columns(container: HTMLElement) {
    return Object.fromEntries(
      [...container.querySelectorAll('footer [data-footer-column]')].map((col) => [
        col.querySelector('h3')?.textContent?.trim(),
        [...col.querySelectorAll('a')].map((a) => a.textContent?.trim()),
      ]),
    );
  }

  it('site-structure: Footer columns', () => {
    const { container } = renderFooter();
    const cols = columns(container);
    expect(Object.keys(cols)).toEqual(['Product', 'Docs', 'Trust', 'Project']);
    expect(cols['Trust']).toEqual(expect.arrayContaining(['Security', 'Vulnerability disclosure', 'Privacy', 'Terms', 'Support']));
    expect(cols['Project']).toEqual(expect.arrayContaining(['About', 'Contact', 'GitHub', 'License', 'Contributing', 'Code of Conduct']));
    expect(cols['Docs']).toEqual(expect.arrayContaining(['Documentation', 'Provenance', 'Changelog']));
    expect(cols['Product']).toEqual(expect.arrayContaining(['RenderCheck', 'Image to Text']));

    // internal links point at routes, repository links at files that exist in this repository
    const known = new Set<string>(Object.values(ROUTES));
    for (const a of container.querySelectorAll('footer a[href^="/"]')) expect(known.has(a.getAttribute('href')!.split('#')[0]), a.getAttribute('href')!).toBe(true);
    expect(container.querySelector('footer a[href="/security#report"]')).not.toBeNull();
    for (const a of container.querySelectorAll<HTMLAnchorElement>(`footer a[href^="${REPO}/blob/main/"]`)) {
      const file = a.getAttribute('href')!.slice(`${REPO}/blob/main/`.length).split('#')[0];
      expect(fs.existsSync(path.join(root, file)), `${file} exists in the repository`).toBe(true);
    }
    expect(container.querySelector(`footer a[href="${REPO}/blob/main/LICENSE"]`)).not.toBeNull();
    expect(container.querySelector(`footer a[href="${REPO}/blob/main/CONTRIBUTING.md"]`)).not.toBeNull();
    expect(container.querySelector(`footer a[href="${REPO}/blob/main/CODE_OF_CONDUCT.md"]`)).not.toBeNull();
  });

  it('site-structure: No personal profile link', () => {
    const { container } = renderFooter();
    const hrefs = [...container.querySelectorAll('footer a')].map((a) => a.getAttribute('href') ?? '');
    for (const h of hrefs) expect(h, h).not.toMatch(/linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|\/in\//i);
    expect(container.textContent).not.toMatch(/linkedin/i);
    expect(fs.readFileSync(path.join(root, 'components/shell/Footer.tsx'), 'utf8')).not.toMatch(/linkedin/i);
  });

  it('site-structure: Support makes no response promise', () => {
    const { container } = renderFooter();
    const support = container.querySelector('[data-footer-support]') as HTMLElement;
    expect(support).not.toBeNull();
    const text = support.textContent ?? '';
    expect(text).toMatch(/github issues/i);
    expect(text).toMatch(/best effort/i);
    expect(text).not.toMatch(/\b(within|hours?|days?|24|48|sla|guarantee|promise|response time|reply (in|within)|respond (in|within))\b/i);
    const link = support.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(`${REPO}/issues`);
  });

  it('lays the link lists out in two columns on small screens and the claims row on the container edge', () => {
    const { container } = renderFooter();
    const grid = container.querySelector('footer [data-footer-column]')!.parentElement as HTMLElement;
    expect(grid.className).toMatch(/\bgrid-cols-2\b/);
    expect(grid.className).toMatch(/\blg:grid-cols-4\b/);
    const claims = container.querySelector('footer [data-footer-claims]') as HTMLElement;
    expect(claims.className).toMatch(/\bjustify-start\b/);
    expect(claims.className).not.toMatch(/\bjustify-center\b/);
    expect(claims.className).toMatch(/\bitems-baseline\b/);
  });

  it('keeps the trademark notice and the claims row', () => {
    const { container } = renderFooter();
    expect(container.textContent).toMatch(/trademarks of their respective owners/);
    expect(container.textContent).toMatch(/never uploaded/);
  });
});

describe('router', () => {
  it('has the routes the header and footer link to', () => {
    expect(router.routes.length).toBeGreaterThan(0);
    for (const [, href] of RESOURCES) expect(Object.values(ROUTES)).toContain(href);
  });
});
