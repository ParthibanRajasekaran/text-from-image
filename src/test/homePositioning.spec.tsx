/**
 * Scenarios of site-home-positioning and the home-related scenarios of site-structure (change
 * reposition-site-around-niche). Test titles are "<capability>: <Scenario name>"; the traceability test
 * checks that every scenario of the change has one.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ROUTES, router } from '../../router';
import samples from '../content/provenance-samples.json';
import { OPTIONS } from '../../packages/rendercheck/src/cli/args';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const CLI_COMMAND = 'npx @rendercheck/sdk provenance photo.png';

beforeAll(() => {
  (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
});

async function renderHome() {
  const r = createMemoryRouter(router.routes, { initialEntries: [ROUTES.HOME] });
  const view = render(<RouterProvider router={r} />);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeTruthy());
  const main = view.container.querySelector('main') as HTMLElement;
  return { ...view, main };
}

/** Text of an element with a space at every edge so neighbouring elements do not glue together. */
function textOf(el: Element, drop: string[] = []): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(['script', 'style', ...drop].join(',')).forEach((e) => e.remove());
  clone.querySelectorAll('*').forEach((e) => {
    e.prepend(' ');
    e.append(' ');
  });
  return (clone.textContent ?? '').replace(/\s+/g, ' ');
}

const section = (main: HTMLElement, heading: RegExp) => {
  const h = [...main.querySelectorAll('h2')].find((x) => heading.test(x.textContent ?? ''));
  return h?.closest('section') as HTMLElement | null;
};

describe('home hero', () => {
  it('site-home-positioning: Hero names both products', async () => {
    const { main } = await renderHome();
    const hero = main.querySelector('[data-hero]') as HTMLElement;
    expect(hero).not.toBeNull();
    expect(main.querySelectorAll('h1').length).toBe(1);
    expect(hero.querySelector('h1')?.textContent).toMatch(/Check what AI ships/);
    const lead = hero.querySelector('[data-hero-lead]')?.textContent ?? '';
    expect(lead).toMatch(/what your UI shows/i);
    expect(lead).toMatch(/what an image file claims/i);
  });

  it('site-home-positioning: Hero shows a failing assertion', async () => {
    const { main } = await renderHome();
    const panel = main.querySelector('[data-proof="assertion"]') as HTMLElement;
    expect(panel).not.toBeNull();
    const t = textOf(panel);
    expect(t).toMatch(/expected/i);
    expect(t).toMatch(/read/i);
    expect(t).toMatch(/Payment successful/);
    expect(t).toMatch(/Payment succesful/);
    expect(t).toMatch(/synthetic/i);
  });

  it('site-home-positioning: Hero shows a real provenance report', async () => {
    const { main } = await renderHome();
    const panel = main.querySelector('[data-proof="provenance"]') as HTMLElement;
    expect(panel).not.toBeNull();
    const shown = panel.querySelector('[data-sample]')?.textContent ?? '';
    const lines = samples.read.text.split('\n');
    const head = lines.slice(0, lines.findIndex((l) => l.startsWith('signals:')) + 2);
    for (const line of head) expect(shown).toContain(line);
    expect(shown).toContain('outcome: ai_claim_in_metadata');
    expect(shown).toContain('conclusive: false');
    expect(samples.read.command).toBe(CLI_COMMAND);
  });

  it('site-home-positioning: Hero calls to action', async () => {
    const { main } = await renderHome();
    const hero = main.querySelector('[data-hero]') as HTMLElement;
    const links = [...hero.querySelectorAll('[data-cta]')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(links).toEqual([
      ['Read the docs', ROUTES.DEVELOPERS],
      ['Try the CLI', '#try-the-cli'],
    ]);
    const target = hero.querySelector('#try-the-cli') as HTMLElement;
    expect(target.textContent).toContain(CLI_COMMAND);
  });

  it('site-home-positioning: No browser tool on the home page', async () => {
    const { main } = await renderHome();
    expect(main.querySelector('input[type="file"]')).toBeNull();
    expect(main.querySelector('#ocr-tool')).toBeNull();
    expect(textOf(main)).not.toMatch(/browser OCR|Try it now|no signup/i);
    expect(main.querySelector('a[href="#ocr-tool"]')).toBeNull();
  });
});

describe('home sections', () => {
  it('site-home-positioning: Pipelines section content', async () => {
    const { main } = await renderHome();
    const s = section(main, /Built for pipelines/i);
    expect(s).not.toBeNull();
    const t = textOf(s!);
    expect(t).toContain('--fail-on');
    expect(t).toMatch(/exit (code )?0/i);
    expect(t).toMatch(/exit (code )?1/i);
    expect(t).toMatch(/exit (code )?2/i);
    expect(t).toMatch(/MCP server/);
    expect(t).toMatch(/JSON Schemas/);
    expect(t).toMatch(/stability policy/i);
    expect(t).toMatch(/provenance commands/i);
    const hrefs = [...s!.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(ROUTES.DEVELOPERS);
    expect(hrefs).toContain(ROUTES.PROVENANCE);
  });

  it('site-home-positioning: Pipelines facts match the package', async () => {
    const { main } = await renderHome();
    const t = textOf(section(main, /Built for pipelines/i)!);
    expect(Object.keys(OPTIONS)).toContain('fail-on');
    expect(read('packages/rendercheck/src/mcp/server.ts')).toMatch(/'check_provenance'|'verify_text'/);
    for (const f of ['provenance-report.v1.schema.json', 'provenance-comparison.v1.schema.json', 'provenance-folder-comparison.v1.schema.json']) {
      expect(fs.existsSync(path.join(root, 'packages/rendercheck/schemas', f))).toBe(true);
    }
    expect(fs.existsSync(path.join(root, 'packages/rendercheck/STABILITY.md'))).toBe(true);
    for (const flag of t.match(/--[a-z-]+/g) ?? []) expect(Object.keys(OPTIONS).map((k) => `--${k}`)).toContain(flag);
  });

  it('site-home-positioning: Proof items are checkable', async () => {
    const { main } = await renderHome();
    const s = section(main, /Proof you can check/i);
    expect(s).not.toBeNull();
    const items = [...s!.querySelectorAll('[data-proof-item]')];
    expect(items.length).toBe(4);
    for (const item of items) {
      const a = item.querySelector('a');
      expect(a?.getAttribute('href'), item.textContent ?? '').toMatch(/^(https:\/\/|\/)/);
    }
    const t = textOf(s!);
    expect(t).toMatch(/signed build attestation/i);
    expect(t).toMatch(/MIT/);
    expect(t).toMatch(/JSON Schemas/);
    expect(t).toMatch(/no network calls/i);
    expect(t).toMatch(/usage log/i);
  });

  it('site-home-positioning: Build attestation claim is backed', () => {
    const wf = read('.github/workflows/release-rendercheck.yml');
    expect(wf).toMatch(/id-token:\s*write/);
    expect(wf).toMatch(/npm publish[^\n]*--provenance/);
  });

  it('site-home-positioning: No browser-only or adoption claims', async () => {
    const { main } = await renderHome();
    const t = textOf(main);
    expect(t).not.toMatch(/never leave the browser|bytes uploaded|trusted by|\bcustomers\b|\d[\d,.]*\s*(downloads|stars|users|installs)/i);
    expect(main.querySelectorAll('img[alt*="logo" i]').length).toBe(0);
  });

  it('site-home-positioning: Limits strip content', async () => {
    const { main } = await renderHome();
    const s = section(main, /What it will not claim/i);
    expect(s).not.toBeNull();
    const t = textOf(s!);
    expect(t).toMatch(/metadata only/i);
    expect(t).toMatch(/no pixel classifier/i);
    expect(t).toMatch(/no signature validation/i);
    expect(t).toMatch(/never says an image is not AI/i);
    for (const o of ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid']) expect(t).toContain(o);
    expect(t).toContain('conclusive: false');
    expect([...s!.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain(ROUTES.PROVENANCE);
  });

  it('site-home-positioning: Provenance wording', async () => {
    const { main } = await renderHome();
    const t = textOf(main, ['[data-sample]', '[data-limits]']);
    expect(t).not.toMatch(/\b(detected|identified|flagged|verified|authentic)\b/i);
    expect(t).not.toMatch(/\b(image|file|photo) (is|was) (not AI|real|genuine|authentic|verified|detected)\b/i);
    expect(textOf(main, ['[data-sample]'])).toMatch(/\bclaims?\b/i);
  });

  it('site-home-positioning: Copy check passes', async () => {
    const { main } = await renderHome();
    const dash = textOf(main).indexOf('—');
    expect(dash < 0 ? '' : textOf(main).slice(Math.max(0, dash - 60), dash + 20)).toBe('');
    for (const f of ['components/home/HeroStage.tsx', 'components/home/HomepageMinimalPremium.tsx', 'components/home/HomeSections.tsx']) {
      expect(read(f), f).not.toContain('—');
    }
  });
});

describe('home metadata', () => {
  it('home metadata and structured data do not offer a browser tool', () => {
    const html = read('index.html');
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
    const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
    for (const text of [title, desc]) {
      expect(text).toMatch(/what AI ships|what a screen shows|what users see/i);
      expect(text).not.toMatch(/extract text|free browser tool|image-to-text/i);
    }
    expect(desc).toMatch(/image (file|metadata)/i);
    const ld = read('src/structuredData.tsx');
    expect(ld).not.toMatch(/free (browser|image-to-text)/i);
  });
});
