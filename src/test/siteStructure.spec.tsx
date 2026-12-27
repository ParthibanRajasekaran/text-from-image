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
import { NOT_IN_SITEMAP, ROUTES, router } from '../../router';
import { RENDERCHECK_VERSION } from '../version';

const RENDERCHECK_VERSION_FOR_TEST = RENDERCHECK_VERSION;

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

describe('hidden case studies', () => {
  it('site-structure: Case studies hidden', async () => {
    const { container } = await renderRoute(ROUTES.CASE_STUDIES);
    expect(container.querySelector('#enterprise-content')).not.toBeNull();
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
    // not in the sitemap, not in the header or footer, not in llms.txt
    expect(read('public/sitemap.xml')).not.toContain('/case-studies');
    expect(read('public/llms.txt')).not.toContain('/case-studies');
    expect(read('components/shell/Header.tsx')).not.toMatch(/CASE_STUDIES|case-studies/);
    expect(read('components/shell/Footer.tsx')).not.toMatch(/CASE_STUDIES|case-studies/);
    // still routable, so a later restore is a content change only
    expect(Object.values(ROUTES)).toContain('/case-studies');
  });

  it('the robots tag goes back when a noindex page is left', async () => {
    const tag = document.createElement('meta');
    tag.setAttribute('name', 'robots');
    tag.setAttribute('content', 'index, follow');
    document.head.appendChild(tag);
    const first = await renderRoute(ROUTES.CASE_STUDIES);
    await waitFor(() => expect(tag.getAttribute('content')).toMatch(/noindex/));
    first.unmount();
    expect(tag.getAttribute('content')).toBe('index, follow');
    tag.remove();
  });

  it('site-structure: No third party named', async () => {
    const { container } = await renderRoute(ROUTES.CASE_STUDIES);
    const text = pageText(container);
    for (const name of ['Doctor4Africa', 'Doctor 4 Africa', 'AWS', 'Glue', 'Amazon']) expect(text, name).not.toContain(name);
    expect(read('pages/CaseStudies.tsx')).not.toMatch(/Doctor4Africa|AWS|Glue/);
    // no invented numbers either
    expect(text).not.toMatch(/\d+ (public )?installs|testimonial/i);
  });
});

describe('changelog', () => {
  const file = read('packages/rendercheck/CHANGELOG.md');
  const plain = (s: string) => s.replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]*)\*\*/g, '$1').replace(/\s+/g, ' ').trim();
  const entries = [...file.matchAll(/^## \[([^\]]+)\](?: - (\d{4}-\d{2}-\d{2}))?\n([\s\S]*?)(?=^## \[|(?![\s\S]))/gm)].map((m) => ({ version: m[1], date: m[2], body: m[3] }));

  it('site-structure: Changelog matches the package', async () => {
    const newest = entries.find((e) => e.version !== 'Unreleased' && e.body.trim())!;
    expect(newest.version).toBe(RENDERCHECK_VERSION_FOR_TEST);
    const { container } = await renderRoute(ROUTES.CHANGELOG);
    const items = [...container.querySelectorAll('[data-changelog-entry]')] as HTMLElement[];
    expect(items.length).toBeGreaterThanOrEqual(3);
    // the newest entry of the page is the newest entry of the file, with its date and every bullet
    const first = items[0];
    expect(first.getAttribute('data-changelog-entry')).toBe(newest.version);
    expect(first.textContent).toContain(newest.date!);
    const bullets = [...newest.body.matchAll(/^- ((?:.|\n(?!- |#|\n))+)/gm)].map((m) => plain(m[1].replace(/\n\s*/g, ' ')));
    expect(bullets.length).toBeGreaterThan(0);
    const shown = plain(first.textContent ?? '');
    for (const b of bullets) expect(shown).toContain(b);
    // the order is the order of the file
    const versions = items.map((i) => i.getAttribute('data-changelog-entry'));
    const inFile = entries.filter((e) => e.body.trim()).map((e) => e.version);
    expect(versions).toEqual(inFile.slice(0, versions.length));
    // the page says where the truth is
    expect(pageText(container)).toMatch(/package changelog is the source of truth/i);
    expect(container.querySelector('a[href*="CHANGELOG.md"]')).not.toBeNull();
  });

  it('site-structure: No roadmap or old name', async () => {
    const { container } = await renderRoute(ROUTES.CHANGELOG);
    const text = pageText(container);
    expect(text).not.toMatch(/roadmap|what's next|coming in development|freetextfromimage/i);
    expect(container.querySelector('#enterprise-content')?.innerHTML).not.toMatch(/freetextfromimage/i);
    expect(read('pages/Changelog.tsx')).not.toMatch(/freetextfromimage|roadmap/i);
  });

  it('parses the package changelog, skipping an empty Unreleased section', async () => {
    const { parseChangelog } = await import('../../utils/parseChangelog');
    const parsed = parseChangelog('# Changelog\n\n## [Unreleased]\n\n## [1.2.0] - 2026-01-02\n\n### Added\n\n- **One.** First `x`\n  continued\n- Two\n\n### Fixed\n\n- Three\n\n## [1.1.0] - 2026-01-01\n\n### Changed\n\n- Four\n');
    expect(parsed.map((e) => e.version)).toEqual(['1.2.0', '1.1.0']);
    expect(parsed[0].sections.map((s) => s.title)).toEqual(['Added', 'Fixed']);
    expect(parsed[0].sections[0].items).toEqual(['**One.** First `x` continued', 'Two']);
    expect(parsed[0].date).toBe('2026-01-02');
  });
});

describe('sitemap', () => {
  /** Paths of the route table, without the catch-all. */
  function routerPaths(): Set<string> {
    const out = new Set<string>(['/']);
    const walk = (routes: any[], base = '') => {
      for (const r of routes) {
        const full = r.path && r.path !== '*' ? `${base}/${r.path}`.replace(/\/+/g, '/') : base;
        if (r.path !== undefined && r.path !== '*') out.add(full === '' ? '/' : full);
        if (r.children) walk(r.children, full);
      }
    };
    walk(router.routes as any[]);
    return out;
  }
  const locs = () => [...read('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

  it('site-structure: Sitemap lists live routes', async () => {
    const known = routerPaths();
    const listed = locs();
    expect(listed.length).toBeGreaterThan(15);
    for (const p of listed) expect(known.has(p), `${p} resolves to a route`).toBe(true);
    // no redirected or hidden route, and no duplicate
    for (const hidden of NOT_IN_SITEMAP) expect(listed, hidden).not.toContain(hidden);
    expect(new Set(listed).size).toBe(listed.length);
    // every other route is listed: the file is what `npm run sitemap` makes from the route table
    const expected = Object.values(ROUTES).filter((r) => !(NOT_IN_SITEMAP as readonly string[]).includes(r));
    expect([...listed].sort()).toEqual([...expected].sort());
    // the hidden routes are redirect or hidden pages that really exist as routes
    for (const hidden of NOT_IN_SITEMAP) expect(known.has(hidden)).toBe(true);
    // the page that /access points at is listed
    expect(listed).toContain('/developers');
    // each listed page renders a heading (spot check of the two that were rebuilt)
    for (const p of ['/rendercheck', '/changelog']) {
      const { unmount } = await renderRoute(p);
      unmount();
    }
  });

  it('keeps llms.txt in step with the sitemap', () => {
    const txt = read('public/llms.txt');
    for (const hidden of NOT_IN_SITEMAP) expect(txt).not.toContain(`getrendercheck.com${hidden}`);
    // schema URLs, where llms.txt names them, stay in code spans
    for (const m of txt.matchAll(/(\S*schemas\/\S*\.json\S*)/g)) expect(m[1].startsWith('`') || m[1].startsWith('[`') || m[1].includes('`'), m[1]).toBe(true);
  });

  it('the e2e route list matches the sitemap and the redirect pages', () => {
    const quality = read('e2e/quality.spec.ts');
    for (const p of locs().filter((p) => ['/', '/provenance', '/developers', '/rendercheck', '/changelog'].includes(p))) expect(quality).toContain(`'${p}'`);
  });
});

describe('home', () => {
  const html = read('index.html');
  const tag = (re: RegExp) => (re.exec(html)?.[1] ?? '').trim();

  it('site-structure: Title matches hero', async () => {
    const title = tag(/<title>([^<]*)<\/title>/);
    const description = tag(/<meta name="description" content="([^"]*)"/);
    const { container } = await renderRoute(ROUTES.HOME);
    const hero = container.querySelector('main h1')?.textContent ?? '';
    expect(hero).toMatch(/verify what .*AI-generated.* UI/i);
    // the title says the same thing as the hero and no longer leads with extracting text online
    expect(title).not.toMatch(/extract text online/i);
    expect(title).not.toMatch(/^.*\|/);
    expect(title).toMatch(/^RenderCheck/);
    expect(title).toMatch(/AI-generated UI/i);
    expect(tag(/<meta name="title" content="([^"]*)"/)).toBe(title);
    // the description is the one line about reading AI claims in image metadata, offline
    expect(description).toMatch(/metadata/i);
    expect(description).toMatch(/\bAI\b/);
    expect(description).toMatch(/offline/i);
    expect(description).not.toMatch(/—/);
    expect(description.length).toBeLessThanOrEqual(200);
    // the page sets the same title when the script runs
    await waitFor(() => expect(document.title).toBe(title));
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(description);
    // and the home page says it in one line, with a link to the page
    const line = [...container.querySelectorAll('main p')].find((p) => /metadata/i.test(p.textContent ?? '') && /\bAI\b/.test(p.textContent ?? ''));
    expect(line, 'a line about AI claims in image metadata').toBeTruthy();
    expect(line!.querySelector('a[href="/provenance"]')).not.toBeNull();
  });

  it('site-quality: Destructive glyph', async () => {
    const { container } = await renderRoute(ROUTES.HOME);
    const glyph = [...container.querySelectorAll('span')].find((s) => s.textContent === '✕') as HTMLElement;
    expect(glyph, 'the small cross in the local-by-construction card').toBeTruthy();
    // decorative: hidden from assistive technology ...
    expect(glyph.closest('[aria-hidden="true"]')).not.toBeNull();
    // ... and, because it is still seen, drawn in the text-safe destructive colour (4.5 to 1), not the fill colour
    expect(glyph.className).toMatch(/\btext-destructive-text\b/);
    expect(glyph.className).not.toMatch(/\btext-destructive\b(?!-)/);
  });
});
