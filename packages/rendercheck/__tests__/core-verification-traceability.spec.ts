/**
 * Every scenario of the core-verification capability (change harden-core-verification) has a test
 * titled exactly "core-verification: <Scenario name>".
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, uncovered } from './provenance/helpers/traceability';

const repoRoot = path.join(__dirname, '..', '..', '..');
const CHANGE = 'harden-core-verification';

function specFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : specFiles(full);
    return /\.spec\.ts$/.test(e.name) ? [full] : [];
  });
}

describe('traceability: the scenarios of harden-core-verification', () => {
  const keys = changeScenarioKeys(repoRoot, CHANGE);

  it('finds the new capability and its scenarios', () => {
    expect(new Set(keys).size).toBe(keys.length);
    // Later changes add scenarios to the same capability, so this is a floor, not an exact count.
    expect(keys.length).toBeGreaterThanOrEqual(12);
    expect(keys.every((k) => k.startsWith('core-verification: '))).toBe(true);
    expect(keys).toContain('core-verification: Corrupt image is exit 2');
  });

  it('has a named test for every scenario of the change', () => {
    const own = path.join(__dirname, 'core-verification-traceability.spec.ts');
    const sources = specFiles(__dirname).filter((f) => f !== own).map((f) => fs.readFileSync(f, 'utf8'));
    expect(uncovered(keys, sources)).toEqual([]);
  });
});
