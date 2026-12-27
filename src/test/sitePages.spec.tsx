/**
 * Scenarios of site-design-system for the pages: the docs hero, no local code blocks, no arbitrary
 * text sizes, and the three architecture diagrams of /provenance.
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
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return files(rel);
    return /\.tsx$/.test(e.name) && !/\.spec\./.test(e.name) ? [rel] : [];
  });

beforeAll(() => {
  (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
});
afterEach(() => cleanup());

async function renderPage(route: string) {
  const r = createMemoryRouter(router.routes, { initialEntries: [route] });
  const view = render(<RouterProvider router={r} />);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeTruthy());
  return view;
}

describe('page components', () => {
  it('site-design-system: Hero on docs pages', async () => {
    for (const route of [ROUTES.PROVENANCE, ROUTES.DEVELOPERS]) {
      const { container, unmount } = await renderPage(route);
      const page = container.querySelector('#enterprise-content') as HTMLElement;
      const hero = page.querySelector('[data-page-hero]') as HTMLElement;
      expect(hero, route).not.toBeNull();
      expect(hero.querySelectorAll('h1').length, route).toBe(1);
      expect(page.querySelectorAll('h1').length, route).toBe(1);
      expect(hero.querySelector('[data-hero-eyebrow]')?.textContent, route).toBeTruthy();
      expect(hero.querySelector('[data-hero-lead]')?.textContent, route).toBeTruthy();
      expect(hero.querySelectorAll('[data-hero-actions] a').length, route).toBeLessThanOrEqual(2);
      // two columns from lg up: the copy on the left and a code block on the right, then about 64 px of air
      expect(hero.className, route).toMatch(/\blg:grid-cols-2\b/);
      expect(hero.className, route).toMatch(/\bmb-16\b/);
      const right = hero.querySelector('[data-hero-sample]') as HTMLElement;
      expect(right, route).not.toBeNull();
      expect(right.querySelector('[data-code-block]'), route).not.toBeNull();
      // the hero is the first thing in the page content
      expect(page.querySelector('h1')?.closest('[data-page-hero]'), route).toBe(hero);
      unmount();
    }
  });

  /** True when a page source builds a code block by hand instead of using CodeBlock. */
  const localCodeBlock = (src: string) =>
    /<pre[\s>]/.test(src) ||
    /function Block\b|const Block\b/.test(src) ||
    /\[&_button\]:min-h-11/.test(src) ||
    // a hand-styled code area: code or mono text that preserves whitespace or scrolls sideways
    /<code[\s>][^>]*(whitespace-pre|overflow-x-auto)/.test(src) ||
    /<(div|span|p)\b[^>]*className="[^"]*(?=[^"]*\bfont-mono\b)(?=[^"]*(whitespace-pre|overflow-x-auto))[^"]*"/.test(src) ||
    /className="[^"]*(?=[^"]*\bfont-mono\b)(?=[^"]*(whitespace-pre|overflow-x-auto))[^"]*"/.test(src);

  it('puts "On this page" in a collapsed disclosure at the top on small screens, and in the sidebar on large ones', async () => {
    for (const route of [ROUTES.PROVENANCE, ROUTES.DEVELOPERS]) {
      const { container, unmount } = await renderPage(route);
      const page = container.querySelector('#enterprise-content') as HTMLElement;
      const disclosure = page.querySelector('details[data-on-this-page]') as HTMLDetailsElement;
      expect(disclosure, route).not.toBeNull();
      expect(disclosure.open, route).toBe(false);
      expect(disclosure.className).toMatch(/\blg:hidden\b/);
      expect(disclosure.querySelector('summary')?.textContent).toMatch(/on this page/i);
      // it comes before the hero, so it is near the top of the article
      const hero = page.querySelector('[data-page-hero]') as HTMLElement;
      expect(disclosure.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING, route).toBeTruthy();
      // the same links as the sidebar
      const inner = [...disclosure.querySelectorAll('a')].map((a) => a.getAttribute('href'));
      const side = [...page.querySelectorAll('aside nav a')].map((a) => a.getAttribute('href'));
      expect(inner.length, route).toBeGreaterThanOrEqual(5);
      expect(inner, route).toEqual(side);
      expect(page.querySelector('aside nav')?.closest('.hidden.lg\\:block'), route).not.toBeNull();
      unmount();
    }
  });

  it('lets short notice pages end where their content ends instead of filling the screen', async () => {
    for (const route of [ROUTES.ACCESS, ROUTES.CASE_STUDIES]) {
      const { container, unmount } = await renderPage(route);
      const page = container.querySelector('#enterprise-content') as HTMLElement;
      expect(page.className, route).not.toMatch(/\bmin-h-screen\b/);
      unmount();
    }
    // long pages keep the full height
    const dev = await renderPage(ROUTES.DEVELOPERS);
    expect(dev.container.querySelector('#enterprise-content')!.className).toMatch(/\bmin-h-screen\b/);
  });

  it('site-design-system: No local code blocks', () => {
    expect(files('pages').filter((f) => localCodeBlock(read(f)))).toEqual([]);
  });

  it('notices a hand-built code block of any shape', () => {
    for (const planted of [
      '<pre className="overflow-x-auto"><code>x</code></pre>',
      '<div className="font-mono text-xs whitespace-pre">x</div>',
      '<div className="overflow-x-auto rounded bg-black font-mono">x</div>',
      '<code className="whitespace-pre-wrap">x</code>',
      'function Block() { return null; }',
    ]) expect(localCodeBlock(planted), planted).toBe(true);
    // inline code and the CodeBlock component are fine
    expect(localCodeBlock('<code className="text-foreground">x</code><CodeBlock code="a" />')).toBe(false);
  });
});

describe('hero samples come from the docs and the samples file', () => {
  it('shows only commands and words that exist elsewhere on the page or in the samples file', async () => {
    const samples = JSON.parse(read('src/content/provenance-samples.json'));
    const prov = await renderPage(ROUTES.PROVENANCE);
    const code = (prov.container.querySelector('[data-hero-sample] pre') as HTMLElement).textContent ?? '';
    expect(code).toContain(samples.diff.command);
    expect(code).toContain(samples.diff.text.split('\n')[0]);
    prov.unmount();
    const dev = await renderPage(ROUTES.DEVELOPERS);
    const devCode = (dev.container.querySelector('[data-hero-sample] pre') as HTMLElement).textContent ?? '';
    const body = dev.container.querySelector('#enterprise-content')!.textContent ?? '';
    for (const line of devCode.split('\n').filter((l) => !l.startsWith('#'))) expect(body.split(line.replace(/^\$ /, '')).length - 1, line).toBeGreaterThanOrEqual(2);
    dev.unmount();
  });
});

describe('type scale in pages', () => {
  /**
   * Arbitrary pixel or rem text sizes (text-[13px]) are not allowed in the pages and the page-level
   * components, except for these entries. When the change started the scan found 21 uses of 7 sizes in
   * 6 files; the display sizes of the home hero above the 56 px display step are what remains.
   */
  const ALLOW: Record<string, string[]> = {
    'components/home/HeroStage.tsx': ['text-[4.25rem]', 'text-[4.5rem]', 'text-[5rem]'],
  };
  const STARTED_WITH = 21;
  const ARBITRARY = /text-\[[0-9.]+(?:px|rem|em)\]/g;
  const scanned = () => [...files('pages'), ...files('components/home'), ...files('components/ui'), ...files('components/shell')];

  function offenders(): string[] {
    return scanned().flatMap((f) => (read(f).match(ARBITRARY) ?? []).filter((m) => !(ALLOW[f] ?? []).includes(m)).map((m) => `${f}: ${m}`));
  }

  it('site-design-system: No arbitrary text sizes in pages', () => {
    expect(offenders()).toEqual([]);
  });

  it('keeps the allow-list short and used', () => {
    const entries = Object.values(ALLOW).flat();
    expect(entries.length).toBeLessThan(STARTED_WITH);
    expect(entries.length).toBeLessThanOrEqual(3);
    // an entry nobody uses any more must be removed from the list
    for (const [f, list] of Object.entries(ALLOW)) for (const m of list) expect(read(f), `${f} ${m}`).toContain(m);
  });

  it('notices an arbitrary size', () => {
    expect('<p className="text-[13px]">'.match(ARBITRARY)).toEqual(['text-[13px]']);
  });
});

/** Words each diagram label may use. Every entry is a stage of an image path or a name in the package. */
describe('diagrams', () => {
  const pkg = (p: string) => read(`packages/rendercheck/${p}`);
  const OUTCOMES = ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid'];
  const HEADLINES = ['survived', 'changed', 'lost', 'nothing_to_preserve'];

  const ALLOWED_LABELS = new Set([
    // stages of an image path
    'Generator', 'Editor', 'Resize or CDN', 'Upload', 'may be lost',
    // the reader and the diff, as the commands are named
    'provenance', 'provenance diff', 'read', 'original', 'processed', 'original vs processed',
    // the three surfaces, the reader and the report
    'CLI', 'Library', 'MCP server', 'One reader', 'checkProvenance', 'One report', 'report_version, conclusive',
    'Exit code', '0, 1 or 2', 'JSON', 'published schema: /schemas', 'for scripts and agents', 'call', 'returns',
    // the trust boundary
    'File metadata text', 'untrusted', 'sanitiser', 'replaces hidden characters, caps length', 'untrusted_data',
    'labelled data, not instructions', 'summary', 'fixed templates', 'never reaches', 'the summary',
  ]);

  const figures = (c: HTMLElement) => [...c.querySelectorAll('figure[data-diagram]')] as HTMLElement[];

  it('site-design-system: Three diagrams present', async () => {
    const { container } = await renderPage(ROUTES.PROVENANCE);
    const figs = figures(container);
    expect(figs.length).toBe(3);
    for (const fig of figs) {
      const svg = fig.querySelector('svg') as SVGElement;
      expect(svg.getAttribute('role')).toBe('img');
      expect(svg.querySelector('title')?.textContent?.length ?? 0).toBeGreaterThan(10);
      expect(svg.querySelector('desc')?.textContent?.length ?? 0).toBeGreaterThan(30);
      const labelled = (svg.getAttribute('aria-labelledby') ?? '').split(' ');
      for (const id of labelled) expect(svg.querySelector(`#${id}`), id).not.toBeNull();
      // a visible text alternative
      expect(fig.querySelector('figcaption')?.textContent?.length ?? 0).toBeGreaterThan(40);
      // no script, style or foreignObject inside the drawing
      expect(svg.querySelector('script, style, foreignObject, image')).toBeNull();
    }
  });

  it('site-design-system: Diagrams state only real behaviour', async () => {
    const { container } = await renderPage(ROUTES.PROVENANCE);
    const labels = figures(container).flatMap((f) => [...f.querySelectorAll('svg text')].map((t) => (t.textContent ?? '').trim()));
    expect(labels.length).toBeGreaterThan(20);
    expect(labels.filter((l) => !ALLOWED_LABELS.has(l))).toEqual([]);

    // names that are code identifiers exist in the package
    const report = pkg('src/provenance/report.ts');
    for (const field of ['untrusted_data', 'report_version', 'conclusive', 'summary']) expect(report, field).toMatch(new RegExp(`\\b${field}\\b`));
    expect(report).toMatch(/export function sanitiseUntrusted/);
    expect(pkg('src/provenance/index.ts')).toMatch(/assess as checkProvenance/);
    expect(pkg('src/provenance/compare.ts')).toMatch(/export function compareReports/);
    // the three surfaces share the reader
    for (const surface of ['src/cli/provenance.ts', 'src/mcp/provenance.ts']) expect(pkg(surface), surface).toMatch(/checkProvenance/);
    expect(pkg('package.json')).toMatch(/"\.\/provenance"/);
    // the exit codes in the diagram are the ones the page and the CLI document
    expect(pkg('src/cli/run.ts') + pkg('src/cli/diff.ts')).toMatch(/\b2\b/);
    // the four outcomes and headlines the diagrams may refer to exist
    for (const w of OUTCOMES) expect(report, w).toContain(w);
    for (const w of HEADLINES) expect(pkg('src/provenance/compare.ts'), w).toContain(w);
    // the summary is built from fixed templates (what diagram c states)
    expect(report).toMatch(/summary comes only from these fixed templates/);
  });

  it('ties the schema label to the schemas the site publishes', () => {
    const dir = path.join(root, 'public', 'schemas');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files).toContain('provenance-report.v1.schema.json');
    for (const f of files) {
      const schema = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      // each schema is served at the path of its $id, under /schemas
      expect(new URL(schema.$id).pathname).toBe(`/schemas/${f}`);
    }
    // the report schema names the fields the diagram shows
    const report = JSON.parse(fs.readFileSync(path.join(dir, 'provenance-report.v1.schema.json'), 'utf8'));
    for (const field of ['report_version', 'conclusive']) expect(Object.keys(report.properties), field).toContain(field);
    expect([...ALLOWED_LABELS].some((l) => l.includes('/schemas'))).toBe(true);
  });

  it('notices a label that names nothing in the code', () => {
    expect(ALLOWED_LABELS.has('Confidence score')).toBe(false);
    expect(ALLOWED_LABELS.has('Trusted by teams')).toBe(false);
  });

  it('draws the blocked path in one colour, with an arrowhead to match and a label at the cross', () => {
    const src = read('components/provenance/ProvenanceDiagrams.tsx');
    expect(src).toMatch(/arrow-blocked/);
    expect(src).toMatch(/markerEnd=\{`url\(#\$\{id\}-arrow-blocked\)`\}/);
    expect(src).toMatch(/never reaches/);
    expect(src.match(/stroke-destructive-text/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it('draws with theme colours and no literal colour values', () => {
    const src = read('components/provenance/ProvenanceDiagrams.tsx');
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(src).not.toMatch(/\brgb\(|\bhsl\(/);
  });

  it('keeps every diagram on a viewBox no wider than a phone', async () => {
    const { container } = await renderPage(ROUTES.PROVENANCE);
    for (const fig of figures(container)) {
      const vb = (fig.querySelector('svg')!.getAttribute('viewBox') ?? '').split(' ').map(Number);
      expect(vb[2]).toBeLessThanOrEqual(375);
      expect(fig.querySelector('svg')!.getAttribute('class')).toMatch(/\bw-full\b/);
      expect(fig.querySelector('svg')!.getAttribute('width')).toBeNull();
    }
  });
});
