/**
 * Every scenario of the capability provenance-site-page (change add-provenance-page, or its archive
 * and the main spec once archived) must have a test whose title is exactly
 * "provenance-site-page: <Scenario name>", in this repository's site tests or the package tests.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, uncovered } from '../../packages/rendercheck/__tests__/provenance/helpers/traceability';

const repoRoot = path.join(__dirname, '..', '..');
const CHANGE = 'add-provenance-page';

function specFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : specFiles(full);
    return /\.spec\.tsx?$/.test(e.name) ? [full] : [];
  });
}

describe('provenance-site-page traceability', () => {
  const keys = changeScenarioKeys(repoRoot, CHANGE);

  it('finds the scenarios of the capability', () => {
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(16);
    expect(keys).toContain('provenance-site-page: Samples match the tool');
    expect(keys).toContain('provenance-site-page: Lazy route');
  });

  it('has a named test for every scenario', () => {
    const own = path.join(__dirname, 'provenancePageTraceability.spec.ts');
    const files = [...specFiles(path.join(repoRoot, 'src')), ...specFiles(path.join(repoRoot, 'packages', 'rendercheck', '__tests__'))].filter((f) => f !== own);
    const missing = uncovered(keys, files.map((f) => fs.readFileSync(f, 'utf8')));
    expect(missing).toEqual([]);
  });

  it('notices a scenario without a test', () => {
    expect(uncovered(['provenance-site-page: No such scenario'], ["it('provenance-site-page: Page renders', () => {})"])).toEqual(['provenance-site-page: No such scenario']);
  });
});
