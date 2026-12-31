/**
 * Scenarios of site-content-accuracy added by refresh-site-for-0-9: the developer pages describe the
 * current release, link the references for integrators, and document behaviour as it is.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { router } from '../../router';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const pkg = JSON.parse(read('packages/rendercheck/package.json')) as { version: string };

beforeAll(() => {
  (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
});

async function page(route: string) {
  cleanup();
  const r = createMemoryRouter(router.routes, { initialEntries: [route] });
  const view = render(<RouterProvider router={r} />);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeTruthy(), { timeout: 15_000 });
  const main = (view.container.querySelector('main') ?? view.container) as HTMLElement;
  const flat = (el: Element) => {
    const c = el.cloneNode(true) as HTMLElement;
    c.querySelectorAll('script, style').forEach((n) => n.remove());
    return (c.textContent ?? '').replace(/\s+/g, ' ');
  };
  const hrefs = [...main.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');
  const section = (id: string) => main.querySelector(`#${id}`) as HTMLElement | null;
  return { main, text: flat(main), hrefs, section, flat };
}

describe('Developers page', () => {
  it('site-content-accuracy: State card is current', async () => {
    const { section, flat, main } = await page('/developers');
    const state = section('product-state') ?? ([...main.querySelectorAll('section')].find((s) => /Product State/i.test(s.querySelector('h2')?.textContent ?? '')) as HTMLElement);
    expect(state).toBeTruthy();
    const t = flat(state);
    expect(t).toContain(pkg.version);
    for (const word of [/command line/i, /MCP server/i, /provenance/i, /JSON Schemas/i, /stability policy/i]) expect(t).toMatch(word);
  }, 60_000);

  it('site-content-accuracy: Retired hosted API card is gone', async () => {
    const { main, flat } = await page('/developers');
    const state = [...main.querySelectorAll('section')].find((s) => /Product State/i.test(s.querySelector('h2')?.textContent ?? '')) as HTMLElement;
    const headings = [...state.querySelectorAll('h3')].map((h) => h.textContent?.trim());
    expect(headings).not.toContain('Hosted API');
    expect(flat(state)).not.toMatch(/Available in 0\.6\.0/);
  }, 60_000);

  it('site-content-accuracy: Compatibility statement matches the package', async () => {
    expect(read('packages/rendercheck/README.md')).toMatch(/Cypress 13 and 16\.7\.0/);
    for (const route of ['/developers', '/cypress-ocr-testing']) {
      const { text } = await page(route);
      expect(text, route).toMatch(/Cypress 13 and 16\.7\.0/);
      expect(text, route).toMatch(/Electron/);
      expect(text, route).not.toMatch(/Cypress 13 only/);
    }
  }, 60_000);

  it('site-content-accuracy: Developers links the references', async () => {
    const { hrefs } = await page('/developers');
    expect(hrefs.some((h) => /packages\/rendercheck\/CLI\.md$/.test(h))).toBe(true);
    expect(hrefs.some((h) => /packages\/rendercheck\/STABILITY\.md$/.test(h))).toBe(true);
    expect(hrefs.some((h) => /packages\/rendercheck\/schemas\/?$/.test(h))).toBe(true);
    expect(fs.existsSync(path.join(root, 'packages/rendercheck/CLI.md'))).toBe(true);
  }, 60_000);

  it('site-content-accuracy: Exit codes are documented', async () => {
    const { section, flat } = await page('/developers');
    const t = flat(section('agents') as HTMLElement);
    expect(t).toMatch(/exit code 0/i);
    expect(t).toMatch(/\b1\b[^.]{0,80}(assertion|fail)/i);
    expect(t).toMatch(/exit code 2|\b2\b[^.]{0,60}error/i);
  }, 60_000);

  it('site-content-accuracy: Agents are told OCR text is untrusted', async () => {
    const { section, flat } = await page('/developers');
    expect(flat(section('agents') as HTMLElement)).toMatch(/untrusted|data, not instructions/i);
  }, 60_000);
});

describe('usage log text', () => {
  it('site-content-accuracy: Usage log matches behaviour', async () => {
    const usage = read('packages/rendercheck/src/cli/usage.ts');
    const fields = [...usage.slice(usage.indexOf('interface UsageEvent'), usage.indexOf('}', usage.indexOf('interface UsageEvent'))).matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]);
    expect(fields).toEqual(expect.arrayContaining(['surface', 'tool', 'outcome', 'headline', 'pairs', 'ms']));
    for (const route of ['/developers', '/security']) {
      const { text } = await page(route);
      const i = text.indexOf('usage.jsonl');
      expect(i, route).toBeGreaterThan(-1);
      const around = text.slice(Math.max(0, i - 400), i + 900);
      expect(around, route).toMatch(/outcome/i);
      expect(around, route).toMatch(/headline/i);
      expect(around, route).toMatch(/pairs?/i);
      expect(around, route).not.toMatch(/\bEach run\b|\bevery run\b/i);
      expect(around, route).toMatch(/completed/i);
    }
  }, 60_000);
});

describe('product pages', () => {
  it('site-content-accuracy: Provenance links the schemas and policy', async () => {
    const { hrefs } = await page('/provenance');
    for (const f of ['provenance-report.v1.schema.json', 'provenance-comparison.v1.schema.json', 'provenance-folder-comparison.v1.schema.json']) {
      expect(hrefs.some((h) => h.endsWith(f)), f).toBe(true);
    }
    expect(hrefs.some((h) => /STABILITY\.md$/.test(h))).toBe(true);
  }, 60_000);

  it('site-content-accuracy: Product page covers the shipped surfaces', async () => {
    const { text, hrefs } = await page('/rendercheck');
    expect(text).toMatch(/provenance/i);
    expect(text).toMatch(/command line/i);
    expect(text).toMatch(/MCP server/i);
    expect(hrefs).toContain('/provenance');
  }, 60_000);

  it('site-content-accuracy: About lists provenance', async () => {
    const { main, flat } = await page('/about');
    const list = [...main.querySelectorAll('h3')].find((h) => /What you can check/i.test(h.textContent ?? ''))?.parentElement as HTMLElement;
    expect(list).toBeTruthy();
    expect(flat(list)).toMatch(/provenance reader/i);
    expect(flat(list)).toMatch(/schemas/i);
  }, 60_000);
});

describe('llms.txt', () => {
  it('site-content-accuracy: llms.txt versions are current', () => {
    const txt = read('public/llms.txt');
    const allowed = new Set(['0.4.1', '0.5.0', pkg.version]);
    const found = [...txt.matchAll(/\b\d+\.\d+\.\d+\b/g)].map((m) => m[0]);
    expect(found.filter((v) => !allowed.has(v))).toEqual([]);
    expect(txt).toMatch(/packages\/rendercheck\/CLI\.md/);
  });
});
