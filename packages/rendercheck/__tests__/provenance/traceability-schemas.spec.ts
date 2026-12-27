/**
 * Task 1.2 of the add-report-schemas change: every scenario of the provenance-report-schemas
 * capability has a test titled exactly "provenance-report-schemas: <Scenario name>". Strict mode
 * (PROVENANCE_SCHEMAS_TRACE_STRICT=1) is turned on by task 6.1; until then this test only reports gaps.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, uncovered } from './helpers/traceability';

const STRICT_DEFAULT = false;
const strict = process.env.PROVENANCE_SCHEMAS_TRACE_STRICT ? process.env.PROVENANCE_SCHEMAS_TRACE_STRICT === '1' : STRICT_DEFAULT;
const repoRoot = path.join(__dirname, '..', '..', '..', '..');
const testsDir = path.join(__dirname, '..');
const CHANGE = 'add-report-schemas';

function specFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? specFiles(full) : /\.spec\.ts$/.test(e.name) ? [full] : [];
  });
}

describe('traceability: the scenarios of add-report-schemas', () => {
  const keys = changeScenarioKeys(repoRoot, CHANGE);

  it('finds the new capability and its scenarios', () => {
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.every((k) => k.startsWith('provenance-report-schemas: '))).toBe(true);
    expect(keys).toContain('provenance-report-schemas: Every outcome validates');
    expect(keys).toContain('provenance-report-schemas: Site copy equals package copy');
  });

  it(strict ? 'has a named test for every scenario of the change' : 'lists the scenarios of the change that still have no named test', () => {
    const own = path.join(__dirname, 'traceability-schemas.spec.ts');
    const sources = specFiles(testsDir).filter((f) => f !== own).map((f) => fs.readFileSync(f, 'utf8'));
    const missing = uncovered(keys, sources);
    console.info(`traceability (${CHANGE}): ${keys.length - missing.length} of ${keys.length} scenarios have a named test.`);
    if (missing.length) console.info(`not yet covered:\n  ${missing.join('\n  ')}`);
    if (strict) expect(missing).toEqual([]);
  });
});
