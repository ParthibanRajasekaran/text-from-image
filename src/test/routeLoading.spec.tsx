/**
 * Route loading: the fallback of every Suspense is RouteFallback, it renders inside the shell, and a
 * route whose code is preloaded renders without suspending (which is what keeps the prerendered
 * footer from moving at hydration). The measured shift is in e2e/quality.spec.ts.
 */
import React, { Suspense } from 'react';
import { use } from 'react';
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { AppShell } from '../../components/shell/AppShell';
import { lazyRoute } from '../../utils/lazyRoute';
import { preloadRouteForPath } from '../../router';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('route loading', () => {
  it('uses RouteFallback as the fallback of every Suspense in the router', () => {
    const source = read('router.tsx');
    const fallbacks = [...source.matchAll(/<Suspense\s+fallback=\{([\s\S]*?)\}\s*>/g)].map((m) => m[1].trim());
    expect(fallbacks.length).toBeGreaterThan(5);
    expect([...new Set(fallbacks)]).toEqual(['<RouteFallback />']);
    expect(source).not.toMatch(/Loading\.\.\./);
  });

  it('renders the fallback inside the main landmark while a page loads, with header and footer in place', () => {
    function Pending(): React.ReactElement {
      use(new Promise<never>(() => {}));
      return <p>never</p>;
    }
    const router = createMemoryRouter([{ path: '/', element: <AppShell />, children: [{ path: 'pending', element: <Pending /> }] }], { initialEntries: ['/pending'] });
    const { container } = render(<RouterProvider router={router} />);
    const main = container.querySelector('main') as HTMLElement;
    expect(main.querySelector('[data-route-fallback]')).toBeTruthy();
    expect(container.querySelector('header')).toBeTruthy();
    expect(container.querySelector('footer')).toBeTruthy();
    expect(container.querySelectorAll('[data-route-fallback]').length).toBe(1);
  });

  it('suspends before the code is loaded and not after preload()', async () => {
    const Page = lazyRoute(async () => ({ default: () => <p>page body</p> }));
    const first = render(
      <Suspense fallback={<span>fallback</span>}>
        <Page />
      </Suspense>,
    );
    expect(screen.getByText('fallback')).toBeTruthy();
    first.unmount();

    await Page.preload();
    render(
      <Suspense fallback={<span>fallback</span>}>
        <Page />
      </Suspense>,
    );
    // Synchronous: the content is there on the first render, so nothing replaces a prerendered page.
    expect(screen.queryByText('fallback')).toBeNull();
    expect(screen.getByText('page body')).toBeTruthy();
  });

  it('does not cache a failed load', async () => {
    let calls = 0;
    const Page = lazyRoute(async () => {
      calls += 1;
      if (calls === 1) throw new Error('network');
      return { default: () => <p>ok</p> };
    });
    await expect(Page.preload()).rejects.toThrow('network');
    await expect(Page.preload()).resolves.toBeUndefined();
    expect(calls).toBe(2);
  });

  it('hands a failed load to the error boundary, without a request loop, and tries again later', async () => {
    let calls = 0;
    const Page = lazyRoute(async () => {
      calls += 1;
      if (calls === 1) throw new Error('network');
      return { default: () => <p>second try</p> };
    });
    class Boundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
      state = { failed: false };
      static getDerivedStateFromError() {
        return { failed: true };
      }
      render() {
        return this.state.failed ? <p>failed</p> : this.props.children;
      }
    }
    const first = render(
      <Boundary>
        <Suspense fallback={<span>fallback</span>}>
          <Page />
        </Suspense>
      </Boundary>,
    );
    await waitFor(() => expect(screen.getByText('failed')).toBeTruthy());
    expect(calls).toBe(1);
    await new Promise((r) => setTimeout(r, 50));
    expect(calls).toBe(1);
    first.unmount();
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 10_000);
    render(
      <Suspense fallback={<span>fallback</span>}>
        <Page />
      </Suspense>,
    );
    await waitFor(() => expect(screen.getByText('second try')).toBeTruthy());
    expect(calls).toBe(2);
    clock.mockRestore();
  });

  it('preloads the page of a path, tolerates a trailing slash and unknown paths, and never rejects', async () => {
    await expect(preloadRouteForPath('/provenance')).resolves.toBeUndefined();
    await expect(preloadRouteForPath('/developers/')).resolves.toBeUndefined();
    await expect(preloadRouteForPath('/')).resolves.toBeUndefined();
    await expect(preloadRouteForPath('/no-such-page')).resolves.toBeUndefined();
  });

  it('hydrates only after the current route is preloaded', () => {
    const entry = read('index.tsx');
    expect(entry).toMatch(/preloadRouteForPath\(window\.location\.pathname\)/);
    expect(entry.indexOf('preloadRouteForPath(window')).toBeLessThan(entry.indexOf('.then(hydrate'));
  });
});
