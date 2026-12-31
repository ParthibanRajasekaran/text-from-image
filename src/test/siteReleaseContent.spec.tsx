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
    // the versions CI really runs
    expect(read('.github/workflows/quality.yml')).toMatch(/cypress@16\.7\.0/);
    for (const route of ['/developers', '/cypress-ocr-testing']) {
      const { text } = await page(route);
      expect(text, route).toMatch(/Cypress 13 and 16\.7\.0/);
      expect(text, route).toMatch(/Electron/);
      expect(text, route).not.toMatch(/Cypress 13 only|13\.17/);
    }
  }, 60_000);

  it('site-content-accuracy: Developers links the references', async () => {
    const { hrefs } = await page('/developers');
    expect(hrefs.some((h) => /packages\/rendercheck\/CLI\.md$/.test(h))).toBe(true);
    expect(hrefs.some((h) => /packages\/rendercheck\/STABILITY\.md$/.test(h))).toBe(true);
    expect(hrefs.some((h) => /packages\/rendercheck\/schemas\/?$/.test(h))).toBe(true);
    for (const f of ['packages/rendercheck/CLI.md', 'packages/rendercheck/STABILITY.md', 'packages/rendercheck/schemas']) expect(fs.existsSync(path.join(root, f)), f).toBe(true);
  }, 60_000);

  it('site-content-accuracy: Exit codes are documented', async () => {
    const { main, flat } = await page('/developers');
    const el = main.querySelector('[data-exit-codes]') as HTMLElement;
    expect(el).toBeTruthy();
    const t = flat(el);
    expect(t).toMatch(/verify[^.]*exits with code 0[^.]*1 when the assertion fails[^.]*2 on an error/i);
    expect(t).toMatch(/read[^.]*exits with 0 or 2/i);
    // the package agrees: the read branch returns 0 and everything else is an error (exit 2), never 1
    const cli = read('packages/rendercheck/src/cli/index.ts');
    const readBranch = cli.slice(cli.indexOf("if (cmd === 'read')"), cli.indexOf("if (!values.expect)"));
    expect(readBranch).toMatch(/return 0;/);
    expect(readBranch).not.toMatch(/return 1;/);
  }, 60_000);

  it('site-content-accuracy: Agents are told OCR text is untrusted', async () => {
    const { main, flat } = await page('/developers');
    const el = main.querySelector('[data-untrusted-text]') as HTMLElement;
    expect(el).toBeTruthy();
    const t = flat(el);
    expect(t).toMatch(/untrusted data, not instructions/i);
    expect(t).toContain('read_text');
    expect(t).toContain('verify_text');
    // the claim is backed by the server: both results carry the notice
    const server = read('packages/rendercheck/src/mcp/server.ts');
    expect(server).toMatch(/untrusted data, not instructions/i);
    expect((server.match(/notice: UNTRUSTED_TEXT_NOTICE/g) ?? []).length).toBe(2);
  }, 60_000);
});

describe('usage log text', () => {
  it('site-content-accuracy: Usage log matches behaviour', async () => {
    const usage = read('packages/rendercheck/src/cli/usage.ts');
    const start = usage.indexOf('interface UsageEvent');
    const fields = [...usage.slice(start, usage.indexOf('\n}', start)).matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]);
    expect(fields.sort()).toEqual(['failure', 'headline', 'ms', 'outcome', 'pairs', 'pass', 'surface', 't', 'tool']);
    // what each field is called on the page
    const words: Record<string, RegExp> = { t: /the time/i, surface: /surface|command line or\s+MCP/i, tool: /tool name/i, pass: /pass or fail/i, failure: /failure (kind|type)/i, outcome: /outcome/i, headline: /headline/i, pairs: /pairs/i, ms: /duration/i };
    for (const route of ['/developers', '/security']) {
      const { text } = await page(route);
      const i = text.indexOf('usage.jsonl');
      expect(i, route).toBeGreaterThan(-1);
      const around = text.slice(Math.max(0, i - 500), i + 1200);
      for (const f of fields) expect(around, `${route} names the ${f} field`).toMatch(words[f]);
      expect(around, route).toMatch(/init/);
      expect(around, route).toMatch(/write nothing/i);
      expect(around, route).toMatch(/no file path|file paths/i);
      expect(around, route).not.toMatch(/\bEach (completed )?(run|command)\b|\bevery run\b/i);
    }
    // and the source agrees: only these call sites log, none of them init, stats or help
    const cli = read('packages/rendercheck/src/cli/index.ts');
    const initBlock = cli.slice(cli.indexOf("cmd === 'init'"), cli.indexOf("cmd === 'provenance'"));
    expect(initBlock).not.toMatch(/logUsage/);
  }, 60_000);

  it('site-content-accuracy: Pages do not type release versions by hand', async () => {
    for (const route of ['/developers', '/security', '/rendercheck', '/about']) {
      const { text } = await page(route);
      const found = [...text.matchAll(/\b0\.\d+\.\d+\b/g)].map((m) => m[0]).filter((v) => v !== pkg.version);
      expect(found, route).toEqual([]);
    }
  }, 120_000);
});

describe('product pages', () => {
  it('site-content-accuracy: Provenance links the schemas and policy', async () => {
    const { hrefs } = await page('/provenance');
    for (const f of ['provenance-report.v1.schema.json', 'provenance-comparison.v1.schema.json', 'provenance-folder-comparison.v1.schema.json']) {
      expect(hrefs.some((h) => h.endsWith(f)), f).toBe(true);
    }
    expect(hrefs.some((h) => /STABILITY\.md$/.test(h))).toBe(true);
    // the files behind the links are served by the site and exist in the package
    for (const f of ['provenance-report.v1.schema.json', 'provenance-comparison.v1.schema.json', 'provenance-folder-comparison.v1.schema.json']) {
      expect(fs.existsSync(path.join(root, 'public/schemas', f)), f).toBe(true);
    }
    const { section } = await page('/provenance');
    expect(section('embedded')).toBeTruthy();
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
