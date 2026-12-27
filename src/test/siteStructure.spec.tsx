/**
 * Scenarios of site-structure: duplicate pages merged, hidden case studies, the changelog, the sitemap,
 * the header, the footer and the home metadata. Each page is rendered through the real router.
 */
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ROUTES, router } from '../../router';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

beforeAll(() => {
  (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
});
afterEach(() => cleanup());

async function renderRoute(route: string) {
  const r = createMemoryRouter(router.routes, { initialEntries: [route] });
  const view = render(<RouterProvider router={r} />);
  await waitFor(() => expect(view.container.querySelector('main h1')).not.toBeNull());
  return { ...view, router: r };
}

/** Page text with a space at each element edge, so words do not glue together. */
function pageText(container: HTMLElement): string {
  const page = (container.querySelector('#enterprise-content') ?? container.querySelector('main') ?? container) as HTMLElement;
  const clone = page.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, style').forEach((e) => e.remove());
  clone.querySelectorAll('*').forEach((e) => {
    e.prepend(' ');
    e.append(' ');
  });
  return (clone.textContent ?? '').replace(/\s+/g, ' ');
}

describe('duplicate pages are merged', () => {
  it('site-structure: Access redirects', async () => {
    const { container } = await renderRoute(ROUTES.ACCESS);
    const text = pageText(container);
    expect(text).toMatch(/moved/i);
    const link = [...container.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/developers#install');
    expect(link, 'a link to the install section of the docs').toBeTruthy();
    expect(link!.textContent).toMatch(/install/i);
    // the notice says what happened, in a status region, and the page is not indexed
    expect(container.querySelector('[role="status"], [data-redirect-notice]')).not.toBeNull();
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
    // the target of the link exists in the docs
    expect(read('pages/Developers.tsx')).toMatch(/id="install"/);
  });

  it('site-structure: Overview does not duplicate reference', async () => {
    const { container } = await renderRoute(ROUTES.RENDERCHECK);
    expect(container.querySelector('#enterprise-content pre')).toBeNull();
    const headings = [...container.querySelectorAll('#enterprise-content h2')].map((h) => h.textContent ?? '');
    for (const banned of [/^install$/i, /quick start/i, /api reference/i, /for ai agents/i]) {
      expect(headings.filter((h) => banned.test(h.trim())), String(banned)).toEqual([]);
    }
    expect(pageText(container)).not.toMatch(/npm install|npx @rendercheck/);
    const links = [...container.querySelectorAll('#enterprise-content a')].map((a) => a.getAttribute('href'));
    expect(links.some((h) => h === '/developers' || h?.startsWith('/developers#'))).toBe(true);
    expect(read('pages/RenderCheck.tsx')).not.toMatch(/CodeBlock|<pre/);
  });
});
