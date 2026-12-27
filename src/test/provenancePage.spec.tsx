/**
 * Scenarios of the capability provenance-site-page (change add-provenance-page). Test titles are
 * "provenance-site-page: <Scenario name>"; src/test/provenancePageTraceability.spec.ts checks that
 * every scenario of the spec has one.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { ROUTES, router } from '../../router';
import { Header } from '../../components/shell/Header';
import { Footer } from '../../components/shell/Footer';
import samples from '../content/provenance-samples.json';
import { OPTIONS } from '../../packages/rendercheck/src/cli/args';
import { GATE_VALUES } from '../../packages/rendercheck/src/cli/diff';
import { MAX_FOLDER_DEPTH, MAX_FOLDER_FILES } from '../../packages/rendercheck/src/cli/folder';
import { MAX_CHUNKS, MAX_FILE_BYTES, MAX_MANIFEST_BYTES, MAX_TEXT_VALUE_BYTES, MAX_XMP_PACKET_BYTES } from '../../packages/rendercheck/src/provenance/limits';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const MIB = 1024 * 1024;
const num = (n: number) => n.toLocaleString('en-US');

async function renderPage() {
  const r = createMemoryRouter(router.routes, { initialEntries: [ROUTES.PROVENANCE] });
  const view = render(<RouterProvider router={r} />);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeTruthy());
  return view;
}

/** Page text without the quoted tool output, which may say what the tool never says. */
function ownText(container: HTMLElement): string {
  // The page itself, not the site header and footer around it (the footer carries the copyright year).
  const page = container.querySelector('#enterprise-content') ?? container;
  const clone = page.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[data-sample]').forEach((e) => e.remove());
  clone.querySelectorAll('script, style').forEach((e) => e.remove());
  // textContent glues neighbouring elements together; a space at each edge keeps word boundaries.
  clone.querySelectorAll('*').forEach((e) => {
    e.prepend(' ');
    e.append(' ');
  });
  return clone.textContent ?? '';
}

const CLAIM_WORDS = /\b(testimonials?|real|authentic|genuine|verified|trusted|clean|safe|detected|flagged|only|first|leading|best|unique)\b/i;
const CONFIDENCE = /\d+(\.\d+)?\s?%|confidence (score|level|of)|accuracy/i;
const REGULATION = /\bAI Act\b|\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b|\b20\d\d\b/;

/** What the copy scan reports for a text: the matched words and figures. */
function copyProblems(text: string): string[] {
  return [CLAIM_WORDS, CONFIDENCE, REGULATION, /—/].flatMap((re) => {
    const m = re.exec(text);
    return m ? [m[0]] : [];
  });
}

beforeAll(() => {
  // jsdom has no IntersectionObserver; ScrollNav needs one.
  (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
});

describe('provenance-site-page: page', () => {
  it('provenance-site-page: Page renders', async () => {
    const { container } = await renderPage();
    expect(container.querySelectorAll('h1').length).toBe(1);
    const ld = [...container.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join('');
    expect(ld).toContain('TechArticle');
  });

  it('provenance-site-page: Page metadata', async () => {
    await renderPage();
    await waitFor(() => expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://getrendercheck.com/provenance'));
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toMatch(/metadata/i);
  });

  it('provenance-site-page: Links to the page', () => {
    const header = render(
      <MemoryRouter>
        <Header theme="light" onToggleTheme={() => {}} />
      </MemoryRouter>,
    );
    expect(header.container.querySelector('a[href="/provenance"]')).not.toBeNull();
    header.unmount();
    const footer = render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    expect(footer.container.querySelector('a[href="/provenance"]')).not.toBeNull();
    footer.unmount();
    expect(read('components/home/HomepageMinimalPremium.tsx')).toMatch(/href="\/provenance"/);
    expect(read('pages/Developers.tsx')).toMatch(/ROUTES\.PROVENANCE/);
    expect(read('public/sitemap.xml')).toContain('<loc>https://getrendercheck.com/provenance</loc>');
    expect(read('public/llms.txt')).toContain('https://getrendercheck.com/provenance');
    expect(read('e2e/quality.spec.ts')).toContain("'/provenance'");
  });

  it('provenance-site-page: Section order', async () => {
    const { container } = await renderPage();
    const headings = [...container.querySelectorAll('h2')].map((h) => h.textContent ?? '');
    const wanted = [/what it answers/i, /quickstart/i, /sample output/i, /built to be embedded/i, /why you can trust the verdict/i, /limits/i];
    const at = wanted.map((re) => headings.findIndex((h) => re.test(h)));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it('provenance-site-page: Lazy route', () => {
    const src = read('router.tsx');
    // lazyRoute is React.lazy plus preload(), so a prerendered page can hydrate without suspending (utils/lazyRoute.tsx).
    expect(src).toMatch(/const Provenance = lazyRoute\(\(\) => import\('\.\/pages\/Provenance'\)\)/);
    expect(src).toMatch(/path: 'provenance'/);
    expect(ROUTES.PROVENANCE).toBe('/provenance');
  });
});

describe('provenance-site-page: quickstart and samples', () => {
  it('provenance-site-page: Quickstart content', async () => {
    const { container } = await renderPage();
    const text = container.textContent ?? '';
    expect(text).toContain('npx @rendercheck/sdk provenance photo.png');
    expect(text).toContain('npx @rendercheck/sdk provenance diff original.png processed.png');
    expect(text).toContain('"mcpServers"');
    expect(text).toContain('check_provenance');
    expect(text).toContain('compare_provenance');
    expect(text).toContain("from '@rendercheck/sdk/provenance'");
  });

  it('provenance-site-page: Commands exist', async () => {
    const { container } = await renderPage();
    const lines = [...container.querySelectorAll('[data-command]')].flatMap((e) => (e.textContent ?? '').split('\n')).filter((l) => l.startsWith('npx '));
    expect(lines.length).toBeGreaterThanOrEqual(4);
    for (const line of lines) {
      const args = line.replace(/^npx (-y )?@rendercheck\/sdk\s*/, '').match(/"[^"]*"|\S+/g)?.map((a) => a.replace(/^"|"$/g, '')) ?? [];
      // strict parseArgs throws on an unknown option, as the real command line does
      const { values, positionals } = parseArgs({ args, allowPositionals: true, options: OPTIONS });
      expect(['provenance', 'mcp']).toContain(positionals[0]);
      if (positionals[0] === 'provenance' && positionals[1] === 'diff') {
        expect(positionals.length).toBe(4);
        if (values['fail-on'] !== undefined) expect(GATE_VALUES as readonly string[]).toContain(values['fail-on']);
      } else if (positionals[0] === 'provenance') {
        expect(positionals.length).toBe(2);
        if (values['fail-on'] !== undefined) expect(values['fail-on']).toBe('ai-claim');
      }
    }
    // The MCP configuration starts the same server command.
    const cfg = [...container.querySelectorAll('[data-mcp-config]')].map((e) => e.textContent).join('');
    expect(JSON.parse(cfg).mcpServers.rendercheck.args).toEqual(['-y', '@rendercheck/sdk', 'mcp']);
  });

  it('provenance-site-page: Page shows the samples', async () => {
    const { container } = await renderPage();
    const shown = [...container.querySelectorAll('[data-sample]')].map((e) => e.textContent);
    expect(shown).toContain(samples.read.text);
    expect(shown).toContain(samples.diff.text);
    expect(shown).toContain(JSON.stringify(samples.diff.json, null, 2));
  });
});

describe('provenance-site-page: embedding, trust and limits', () => {
  it('provenance-site-page: Exit codes stated', async () => {
    const { container } = await renderPage();
    const text = (container.textContent ?? '').replace(/\s+/g, ' ');
    expect(text).toMatch(/0 means a report was produced, not that an image passed/);
    expect(text).toMatch(/2 means an unusable input or a tool error/);
    expect(text).toMatch(/1 happens when a --fail-on gate is met, and at no other time/);
  });

  it('provenance-site-page: Fields and tools named', async () => {
    const { container } = await renderPage();
    const text = container.textContent ?? '';
    for (const w of ['report_version', 'outcome', 'conclusive', 'headline', 'verify_text', 'read_text', 'check_provenance', 'compare_provenance', '@rendercheck/sdk/provenance']) {
      expect(text, w).toContain(w);
    }
    expect((container.textContent ?? '').replace(/\s+/g, ' ')).toMatch(/both reports carry report_version \(currently 1\)/i);
    for (const w of ['report_type', 'provenance_comparison', 'provenance_folder_comparison']) expect(container.textContent, w).toContain(w);
    for (const w of ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid', 'survived', 'changed', 'lost', 'nothing_to_preserve']) {
      expect(text, w).toContain(w);
    }
  });

  it('provenance-site-page: Limits stated', async () => {
    const { container } = await renderPage();
    const text = ownText(container).replace(/\s+/g, ' ');
    expect(text).toMatch(/reads metadata/i);
    expect(text).toMatch(/runs are counted in a local usage log on your machine and never sent anywhere, with no paths and no metadata text/i);
    expect(text).toContain('RENDERCHECK_NO_USAGE_LOG=1');
    expect(text).toMatch(/does not validate signatures/i);
    expect(text).toMatch(/does not analyse pixels/i);
    expect(text).toMatch(/offline/i);
    expect(text).toMatch(/conclusive is always false/i);
    // numbers come from the constants of the package, so a changed limit fails here
    expect(text).toContain(`${MAX_FILE_BYTES / MIB} MiB per file`);
    expect(text).toContain(`${MAX_TEXT_VALUE_BYTES / MIB} MiB per text value`);
    expect(MAX_XMP_PACKET_BYTES).toBe(MAX_TEXT_VALUE_BYTES);
    expect(MAX_MANIFEST_BYTES).toBe(MAX_TEXT_VALUE_BYTES);
    expect(text).toContain(`${num(MAX_CHUNKS)} chunks`);
    expect(text).toContain(`${num(MAX_FOLDER_FILES)} image files`);
    expect(text).toContain(`${MAX_FOLDER_DEPTH} directory levels`);
  });

  it('provenance-site-page: Never says not AI', async () => {
    const { container } = await renderPage();
    const text = ownText(container).replace(/\s+/g, ' ');
    expect(text).toMatch(/never says an image is not AI/i);
    expect(text).toMatch(/absence of metadata is not evidence about how an image was made/i);
  });
});

describe('provenance-site-page: copy and accessibility', () => {
  it('provenance-site-page: Claim words absent', async () => {
    const { container } = await renderPage();
    expect(copyProblems(ownText(container))).toEqual([]);
    // metadata outside the body: title, description and JSON-LD
    const ld = [...container.querySelectorAll('script[type="application/ld+json"]')].map((e) => e.textContent).join(' ');
    await waitFor(() => expect(document.title).toMatch(/provenance/i));
    const meta = document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(copyProblems(document.title)).toEqual([]);
    expect(copyProblems(meta)).toEqual([]);
    expect(copyProblems(ld)).toEqual([]);
    // a banned word at the start of an element must be seen, not glued to the text before it
    const probe = document.createElement('div');
    probe.innerHTML = '<div id="enterprise-content"><p>Notes</p><h1>Authentic image provenance</h1></div>';
    expect(copyProblems(ownText(probe))).toEqual(['Authentic']);
    // the scan itself must fail on a bad sentence
    expect(copyProblems('This image is authentic and verified, with 98% confidence.').length).toBeGreaterThanOrEqual(2);
    expect(copyProblems('We are the first and only leading tool.').length).toBeGreaterThanOrEqual(1);
    expect(copyProblems('A dash — here.')).toEqual(['—']);
  });

  it('provenance-site-page: Site copy check passes', () => {
    // throws (non-zero exit) when either script finds a problem
    execFileSync('node', ['scripts/check-em-dashes.mjs'], { cwd: root, stdio: 'pipe' });
    execFileSync('node', ['scripts/check-claims.mjs'], { cwd: root, stdio: 'pipe' });
    expect(read('pages/Provenance.tsx')).not.toMatch(/—/);
  });

  it('provenance-site-page: Landmarks and code blocks', async () => {
    const { container } = await renderPage();
    // The shell provides the one <main>; the layout adds a role="main" wrapper inside it, as on /developers.
    expect(container.querySelectorAll('main').length).toBe(1);
    expect(container.querySelectorAll('#enterprise-content').length).toBe(1);
    const page = container.querySelector('#enterprise-content') as HTMLElement;
    const scrollable = [...page.querySelectorAll('pre')];
    expect(scrollable.length).toBeGreaterThanOrEqual(5);
    for (const pre of scrollable) {
      expect(pre.getAttribute('tabindex')).toBe('0');
      expect((pre.getAttribute('aria-label') ?? '').length).toBeGreaterThan(0);
    }
    const copies = [...page.querySelectorAll('button[aria-label^="Copy"]')];
    expect(copies.length).toBeGreaterThanOrEqual(scrollable.length);
    for (const b of copies) expect(b.closest('[class*="min-h-11"]'), b.getAttribute('aria-label') ?? '').not.toBeNull();
    for (const nav of page.querySelectorAll('nav')) expect(nav.getAttribute('aria-label')).toBeTruthy();
  });
});
