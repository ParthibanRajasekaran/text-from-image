/**
 * Every scenario of the change reposition-site-around-niche (site-home-positioning and the modified site-structure
 * requirements, whose full capability is counted) must have a test whose title is exactly "<capability>: <Scenario name>",
 * in the site tests (src, components, e2e) or the package tests.
 *
 * Strictness: every scenario has a test, so an uncovered scenario FAILS this test. Set
 * SITE_REPOSITION_TRACE_STRICT=0 to only report the uncovered scenarios while a new scenario is being written.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, uncovered } from '../../packages/rendercheck/__tests__/provenance/helpers/traceability';

const repoRoot = path.join(__dirname, '..', '..');
const CHANGE = 'reposition-site-around-niche';
const STRICT = process.env.SITE_REPOSITION_TRACE_STRICT !== '0';

function specFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'dist' ? [] : specFiles(full);
    return /\.spec\.tsx?$/.test(e.name) ? [full] : [];
  });
}

describe('site-reposition traceability', () => {
  const keys = changeScenarioKeys(repoRoot, CHANGE);

  it('finds the scenarios of the change', () => {
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(30);
    expect(keys.filter((k) => k.startsWith('site-home-positioning: ')).length).toBe(14);
    expect(keys.filter((k) => k.startsWith("site-structure: ")).length).toBe(16);
    expect(keys).toContain('site-home-positioning: Hero shows a real provenance report');
    expect(keys).toContain('site-structure: Header items');
  });

  it('has a named test for every scenario (strict unless SITE_REPOSITION_TRACE_STRICT=0)', () => {
    const own = path.join(__dirname, 'homePositioningTraceability.spec.ts');
    const files = [
      ...specFiles(path.join(repoRoot, 'src')),
      ...specFiles(path.join(repoRoot, 'components')),
      ...specFiles(path.join(repoRoot, 'e2e')),
      ...specFiles(path.join(repoRoot, 'packages', 'rendercheck', '__tests__')),
    ].filter((f) => f !== own);
    const missing = uncovered(keys, files.map((f) => fs.readFileSync(f, 'utf8')));
    if (missing.length) {
      console.info(`site-reposition traceability: ${missing.length} of ${keys.length} scenarios have no test yet:\n  ${missing.join('\n  ')}`);
    }
    if (STRICT) expect(missing).toEqual([]);
    else expect(missing.length).toBeLessThanOrEqual(keys.length);
  });

  it('notices a scenario without a test', () => {
    expect(uncovered(['site-quality: No such scenario'], ["it('site-quality: Single main on every route', () => {})"])).toEqual(['site-quality: No such scenario']);
  });
});
