/**
 * Scenarios of site-quality that are checked outside a browser: structured data, the font preload in the
 * prerender step, the copy check and the trust-badge scan.
 */
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ROUTES, router } from '../../router';
// @ts-expect-error plain ES module without types
import { injectFontPreload } from '../../scripts/prerender.mjs';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

beforeAll(() => {
  (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
});
afterEach(() => cleanup());

async function ldOf(route: string) {
  const r = createMemoryRouter(router.routes, { initialEntries: [route] });
  const { container } = render(<RouterProvider router={r} />);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeTruthy());
  const blocks = [...container.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? '{}'));
  cleanup();
  return blocks;
}

describe('structured data', () => {
  it('site-quality: JSON-LD fields', async () => {
    for (const route of [ROUTES.PROVENANCE, ROUTES.DEVELOPERS]) {
      const blocks = await ldOf(route);
      expect(blocks.length, route).toBe(1);
      const ld = blocks[0];
      expect(ld['@type'], route).toBe('TechArticle');
      expect(typeof ld.headline, route).toBe('string');
      expect(ld.headline.length, route).toBeGreaterThan(10);
      expect(ld.headline.length, 'schema.org advises at most 110 characters').toBeLessThanOrEqual(110);
      expect(ld.author, route).toMatchObject({ '@type': 'Person', name: 'Parthiban Rajasekaran' });
      expect(ld.author.url, route).toMatch(/^https:\/\/getrendercheck\.com\/about$/);
      // the copy rules apply to the structured data too
      expect(JSON.stringify(ld)).not.toMatch(/—|\b(authentic|verified|only|first|real)\b/i);
    }
  });
});

describe('code font preload', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.writeFileSync(path.join(dir, 'assets', 'jetbrains-mono-latin-wght-normal-ABC123.woff2'), '');
  fs.writeFileSync(path.join(dir, 'assets', 'jetbrains-mono-latin-ext-wght-normal-XYZ.woff2'), '');
  fs.writeFileSync(path.join(dir, 'assets', 'jetbrains-mono-latin-wght-italic-ITA.woff2'), '');
  const page = (body: string) => `<!DOCTYPE html><html><head><title>t</title></head><body>${body}</body></html>`;

  it('adds one preload of the upright latin code font to a page with a code block', () => {
    const out = injectFontPreload(page('<div data-code-block></div>'), dir) as string;
    const links = out.match(/<link rel="preload"[^>]*>/g) ?? [];
    expect(links).toEqual(['<link rel="preload" href="/assets/jetbrains-mono-latin-wght-normal-ABC123.woff2" as="font" type="font/woff2" crossorigin>']);
    expect(out.indexOf('<link rel="preload"')).toBeLessThan(out.indexOf('</head>'));
    // running it twice does not add a second link
    expect((injectFontPreload(out, dir).match(/rel="preload"/g) ?? []).length).toBe(1);
  });

  it('leaves a page without code blocks alone, and a build without the font', () => {
    const plain = page('<p>text</p>');
    expect(injectFontPreload(plain, dir)).toBe(plain);
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-empty-'));
    const withCode = page('<div data-code-block></div>');
    expect(injectFontPreload(withCode, empty)).toBe(withCode);
  });

  it('is applied by the prerender step before a page is written', () => {
    expect(read('scripts/prerender.mjs')).toMatch(/injectFontPreload\(cleanHtml\(/);
  });
});

describe('font packages', () => {
  it('lists only the font packages that the entry file imports', () => {
    const declared = Object.keys(JSON.parse(read('package.json')).dependencies).filter((d) => d.startsWith('@fontsource'));
    const entry = read('index.tsx');
    expect(declared).toEqual(['@fontsource-variable/jetbrains-mono']);
    for (const d of declared) expect(entry).toContain(d);
    expect(read('package-lock.json')).not.toMatch(/fontsource-variable\/(inter|space-grotesk)/);
  });
});

describe('copy and claims', () => {
  const listFiles = (dir: string): string[] =>
    fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) return listFiles(rel);
      return /\.(tsx|md)$/.test(e.name) && !/\.spec\./.test(e.name) ? [rel] : [];
    });

  /** Trust-badge words. A sentence that says there is NO such thing is honest and is allowed. */
  const BADGE = /\b(SOC ?2?|ISO ?\d*|HIPAA|SLA)\b|\buptime\b|\btrusted by\b/gi;
  const CASE_SENSITIVE = new Set(['SOC', 'ISO', 'HIPAA', 'SLA']);
  function badgeHits(text: string): string[] {
    const hits: string[] = [];
    for (const m of text.matchAll(BADGE)) {
      const word = m[1] ?? m[0];
      if (CASE_SENSITIVE.has(word.split(/\s/)[0].toUpperCase()) && !/^[A-Z]/.test(word)) continue;
      const before = text.slice(Math.max(0, m.index! - 140), m.index!);
      const sentence = before.slice(before.lastIndexOf('.') + 1);
      if (/\b(no|not|never|without|neither|nor)\b/i.test(sentence)) continue;
      hits.push(m[0]);
    }
    return hits;
  }

  it('site-structure: Copy check passes', () => {
    // throws (non-zero exit) when either script finds a problem
    execFileSync('node', ['scripts/check-em-dashes.mjs'], { cwd: root, stdio: 'pipe' });
    execFileSync('node', ['scripts/check-claims.mjs'], { cwd: root, stdio: 'pipe' });
    // the files this change wrote or rewrote carry no em dash
    for (const f of ['pages/Provenance.tsx', 'pages/Developers.tsx', 'pages/Access.tsx', 'pages/RenderCheck.tsx', 'pages/Changelog.tsx', 'pages/CaseStudies.tsx', 'components/provenance/ProvenanceDiagrams.tsx', 'components/shell/Header.tsx', 'components/shell/Footer.tsx']) {
      expect(read(f), f).not.toMatch(/—/);
    }
  });

  it('site-structure: No trust badges', () => {
    const files = [...listFiles('pages'), ...listFiles('components'), 'index.html', 'public/llms.txt'];
    const found = files.flatMap((f) => badgeHits(read(f)).map((h) => `${f}: ${h}`));
    expect(found).toEqual([]);
  });

  it('notices a planted badge, and allows the sentence that denies one', () => {
    expect(badgeHits('We are SOC 2 compliant.')).toEqual(['SOC 2']);
    expect(badgeHits('Trusted by teams everywhere. 99.9% uptime, backed by an SLA.').length).toBe(3);
    expect(badgeHits('There is no security certification, such as SOC 2 or ISO 27001.')).toEqual([]);
    expect(badgeHits('We run a HIPAA programme.')).toEqual(['HIPAA']);
  });

  it('makes the claims script fail on a planted certification, trusted-by line or uptime figure', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claims-'));
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.mkdirSync(path.join(dir, 'pages'));
    fs.copyFileSync(path.join(root, 'scripts/check-claims.mjs'), path.join(dir, 'scripts/check-claims.mjs'));
    for (const planted of ['We are SOC 2 certified.', 'Trusted by teams.', '99.9% uptime.', 'Covered by an SLA.']) {
      fs.writeFileSync(path.join(dir, 'pages/Planted.tsx'), `export const x = '${planted}';\n`);
      expect(() => execFileSync('node', ['scripts/check-claims.mjs'], { cwd: dir, stdio: 'pipe' }), planted).toThrow();
    }
    fs.writeFileSync(path.join(dir, 'pages/Planted.tsx'), "export const x = 'Runs on your machine.';\n");
    execFileSync('node', ['scripts/check-claims.mjs'], { cwd: dir, stdio: 'pipe' });
  });
});
