/**
 * Scenarios of site-content-accuracy (change correct-site-claims). Titles are
 * "site-content-accuracy: <Scenario name>"; siteContentAccuracyTraceability.spec.ts checks each has one.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { router } from '../../router';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const GUIDES = ['/jpg-to-word', '/jpg-to-excel', '/extract-text-from-image', '/copy-text-from-image'];

beforeAll(() => {
  (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
});

async function renderRoute(route: string) {
  cleanup(); // one page at a time: a loop over routes must not leave the earlier page mounted
  document.head.innerHTML = '';
  const r = createMemoryRouter(router.routes, { initialEntries: [route] });
  const view = render(<RouterProvider router={r} />);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeTruthy(), { timeout: 15_000 });
  const main = (view.container.querySelector('main') ?? view.container) as HTMLElement;
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]'), ...view.container.querySelectorAll('script[type="application/ld+json"]')]
    .map((s) => s.textContent ?? '')
    .join('\n');
  const title = document.title;
  const description = document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
  return { view, main, text: (main.textContent ?? '').replace(/\s+/g, ' '), ld, title, description };
}

describe('tool guides', () => {
  it('site-content-accuracy: No export claims', async () => {
    for (const route of GUIDES) {
      const { text, ld, title, description } = await renderRoute(route);
      const all = `${title} ${description} ${text} ${ld}`;
      // Questions and statements that say what the tool does NOT do are fine; a promise is not.
      const PROMISE = /(export(s|ed)? (as|to|an?) (\.?xlsx|\.?docx|excel|word)|(\.xlsx|\.docx) (file )?export|saves? (it )?as (a )?(\.docx|word)|detects? (tables?|columns?|table structure)|table structure detection|handwriting (is )?supported|supports? handwriting)/i;
      const NEGATED = /\b(no|not|cannot|can't|does not|doesn't|never|without)\b/i;
      const sentences = all.split(/(?<=[.?!])\s+|"/).map((x) => x.trim()).filter(Boolean);
      const promises = sentences.filter((x) => !x.endsWith('?') && PROMISE.test(x) && !NEGATED.test(x));
      expect(promises, route).toEqual([]);
      expect(all, route).not.toMatch(/Export to Excel|Export to Word|Download (as )?(Excel|Word)/i);
    }
  }, 60_000);

  it('site-content-accuracy: Guides describe the real tool', async () => {
    for (const route of GUIDES) {
      const { text } = await renderRoute(route);
      expect(text, route).toMatch(/plain text/i);
      expect(text, route).toMatch(/\.txt|copy/i);
      expect(text, route).toMatch(/in your browser/i);
    }
  }, 60_000);

  it('site-content-accuracy: Guides link to the tool', async () => {
    for (const route of GUIDES) {
      const { main } = await renderRoute(route);
      const hrefs = [...main.querySelectorAll('a')].map((a) => a.getAttribute('href'));
      expect(hrefs, route).toContain('/image-to-text');
      expect(hrefs, route).not.toContain(route);
    }
  }, 60_000);

  it('site-content-accuracy: No missing dropzone', async () => {
    for (const route of GUIDES) {
      const { text } = await renderRoute(route);
      expect(text, route).not.toMatch(/dropzone (above|below|on the page)|upload area|drag and drop (it )?(into|onto) the (dropzone|page)/i);
    }
  }, 60_000);
});

describe('contact page', () => {
  it('site-content-accuracy: Contact names the project', async () => {
    const { text, ld, title, description } = await renderRoute('/contact');
    const all = `${title} ${description} ${text} ${ld}`;
    expect(all).toMatch(/RenderCheck/);
    expect(all).not.toMatch(/TextFromImage|Text From Image/i);
    expect([...document.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain('/security');
  }, 30_000);

  it('site-content-accuracy: No response time promised', async () => {
    const { text, description } = await renderRoute('/contact');
    expect(`${description} ${text}`).not.toMatch(/within \d+ ?(business )?(hours?|days?)|\d+ business days|(reply|respond|response)[^.]{0,40}\d+ ?(hours?|days?)/i);
  }, 30_000);
});

describe('example workflows', () => {
  it('site-content-accuracy: Action ref is real', () => {
    const files = ['packages/rendercheck/examples/github-actions.yml', 'packages/rendercheck/README.md', 'README.md'];
    const changelog = read('packages/rendercheck/CHANGELOG.md');
    const refs: string[] = [];
    for (const f of files) for (const m of read(f).matchAll(/rendercheck\/packages\/rendercheck\/action@([^\s`'"]+)/g)) refs.push(m[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref, ref).toMatch(/^(rendercheck-v\d+\.\d+\.\d+|[0-9a-f]{40}|<ref>)$/);
      const tag = /^rendercheck-v(\d+\.\d+\.\d+)$/.exec(ref);
      if (tag) expect(changelog, ref).toContain(`## [${tag[1]}]`);
    }
  });
});
