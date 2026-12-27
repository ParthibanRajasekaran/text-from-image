/**
 * Scenario of site-quality "One main landmark": every route of the site has exactly one main landmark.
 * Each route in ROUTES is rendered inside the real router, so the shell and the page layout are both present.
 */
import React from 'react';
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { render, waitFor, cleanup } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { ROUTES, router } from '../../router';

const root = path.join(__dirname, '..', '..');
const LANDMARK = 'main, [role="main"]';

async function renderRoute(route: string) {
  const memory = createMemoryRouter(router.routes, { initialEntries: [route] });
  const view = render(<RouterProvider router={memory} />);
  // Wait until the lazy route has replaced the fallback and the page has a heading.
  try {
    await waitFor(
      () => {
        expect(view.container.querySelector('[data-route-fallback]')).toBeNull();
        expect(view.container.querySelector('main h1, main h2')).not.toBeNull();
      },
      { timeout: 8000 },
    );
  } catch (e) {
    throw new Error(`${route} did not finish rendering: ${(e as Error).message.split('\n')[0]}`);
  }
  return view;
}

describe('landmarks', () => {
  const routes = [...Object.values(ROUTES), '/no-such-page'];

  it('site-quality: Single main on every route', async () => {
    expect(routes.length).toBeGreaterThanOrEqual(26);
    const offenders: string[] = [];
    for (const route of routes) {
      const { container } = await renderRoute(route);
      const found = [...container.querySelectorAll(LANDMARK)];
      if (found.length !== 1) offenders.push(`${route}: ${found.length} (${found.map((e) => `${e.tagName.toLowerCase()}#${e.id}`).join(', ')})`);
      else if (found[0].tagName !== 'MAIN' || found[0].id !== 'main-content') offenders.push(`${route}: the landmark is ${found[0].tagName}#${found[0].id}`);
      const ids = container.querySelectorAll('#main-content').length;
      if (ids !== 1) offenders.push(`${route}: ${ids} elements with id main-content`);
      cleanup();
    }
    expect(offenders).toEqual([]);
  }, 120_000);

  it('the shell and the layouts do not add a role to a landmark of their own', () => {
    const shell = fs.readFileSync(path.join(root, 'components/shell/AppShell.tsx'), 'utf8');
    expect(shell).not.toMatch(/role="main"/);
    const enterprise = fs.readFileSync(path.join(root, 'components/layouts/EnterpriseLayout.tsx'), 'utf8');
    expect(enterprise).not.toMatch(/role="main"/);
    expect(enterprise).toMatch(/id="enterprise-content"/);
  });
});
