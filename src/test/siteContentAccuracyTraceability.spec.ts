/**
 * Every scenario of site-content-accuracy (change correct-site-claims) has a test titled exactly
 * "site-content-accuracy: <Scenario name>".
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, uncovered } from '../../packages/rendercheck/__tests__/provenance/helpers/traceability';

const repoRoot = path.join(__dirname, '..', '..');

function specFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'dist' ? [] : specFiles(full);
    return /\.spec\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const REFRESH_KEYS = [
  'State card is current',
  'Retired hosted API card is gone',
  'Compatibility statement matches the package',
  'Developers links the references',
  'Exit codes are documented',
  'Agents are told OCR text is untrusted',
  'Usage log matches behaviour',
  'Provenance links the schemas and policy',
  'Product page covers the shipped surfaces',
  'About lists provenance',
  'llms.txt versions are current',
].map((n) => `site-content-accuracy: ${n}`);

describe('traceability: the scenarios of refresh-site-for-0-9', () => {
  it('has a named test for each of its scenarios', () => {
    const own = path.join(__dirname, 'siteContentAccuracyTraceability.spec.ts');
    const files = [...specFiles(path.join(repoRoot, 'src')), ...specFiles(path.join(repoRoot, 'e2e'))].filter((f) => f !== own);
    expect(uncovered(REFRESH_KEYS, files.map((f) => fs.readFileSync(f, 'utf8')))).toEqual([]);
  });
});

describe('traceability: the scenarios of correct-site-claims', () => {
  const keys = changeScenarioKeys(repoRoot, 'correct-site-claims');

  it('finds the scenarios', () => {
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBeGreaterThanOrEqual(7);
    expect(keys.every((k) => k.startsWith('site-content-accuracy: '))).toBe(true);
  });

  it('has a named test for every scenario', () => {
    const own = path.join(__dirname, 'siteContentAccuracyTraceability.spec.ts');
    const files = [...specFiles(path.join(repoRoot, 'src')), ...specFiles(path.join(repoRoot, 'e2e'))].filter((f) => f !== own);
    expect(uncovered(keys, files.map((f) => fs.readFileSync(f, 'utf8')))).toEqual([]);
  });
});
