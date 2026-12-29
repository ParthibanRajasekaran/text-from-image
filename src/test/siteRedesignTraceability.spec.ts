/**
 * Every scenario of the three capabilities of the change redesign-site-enterprise (site-design-system,
 * site-structure, site-quality) must have a test whose title is exactly "<capability>: <Scenario name>",
 * in the site tests (src, components, e2e) or the package tests.
 *
 * Strictness: every scenario has a test, so an uncovered scenario FAILS this test. Set
 * SITE_REDESIGN_TRACE_STRICT=0 to only report the uncovered scenarios while a new scenario is being written.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, uncovered } from '../../packages/rendercheck/__tests__/provenance/helpers/traceability';

const repoRoot = path.join(__dirname, '..', '..');
const CHANGE = 'redesign-site-enterprise';
const STRICT = process.env.SITE_REDESIGN_TRACE_STRICT !== '0';

function specFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'dist' ? [] : specFiles(full);
    return /\.spec\.tsx?$/.test(e.name) ? [full] : [];
  });
}

describe('site-redesign traceability', () => {
  const keys = changeScenarioKeys(repoRoot, CHANGE);

  it('finds the scenarios of the three capabilities', () => {
    expect(new Set(keys).size).toBe(keys.length);
    // Later changes add scenarios to these capabilities, so these are floors, not exact counts.
    expect(keys.length).toBeGreaterThanOrEqual(45);
    expect(keys.filter((k) => k.startsWith('site-design-system: ')).length).toBeGreaterThanOrEqual(18);
    expect(keys.filter((k) => k.startsWith('site-structure: ')).length).toBeGreaterThanOrEqual(16);
    expect(keys.filter((k) => k.startsWith('site-quality: ')).length).toBeGreaterThanOrEqual(11);
    expect(keys).toContain('site-quality: Shift below threshold');
    expect(keys).toContain('site-structure: Header items');
  });

  it('has a named test for every scenario (strict unless SITE_REDESIGN_TRACE_STRICT=0)', () => {
    const own = path.join(__dirname, 'siteRedesignTraceability.spec.ts');
    const files = [
      ...specFiles(path.join(repoRoot, 'src')),
      ...specFiles(path.join(repoRoot, 'components')),
      ...specFiles(path.join(repoRoot, 'e2e')),
      ...specFiles(path.join(repoRoot, 'packages', 'rendercheck', '__tests__')),
    ].filter((f) => f !== own);
    const missing = uncovered(keys, files.map((f) => fs.readFileSync(f, 'utf8')));
    if (missing.length) {
      console.info(`site-redesign traceability: ${missing.length} of ${keys.length} scenarios have no test yet:\n  ${missing.join('\n  ')}`);
    }
    if (STRICT) expect(missing).toEqual([]);
    else expect(missing.length).toBeLessThanOrEqual(keys.length);
  });

  it('notices a scenario without a test', () => {
    expect(uncovered(['site-quality: No such scenario'], ["it('site-quality: Single main on every route', () => {})"])).toEqual(['site-quality: No such scenario']);
  });
});
