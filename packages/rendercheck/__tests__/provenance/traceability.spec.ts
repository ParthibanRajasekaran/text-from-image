/**
 * Task 1.3 of the add-ai-image-provenance change: every scenario in the three specs must have a
 * named test. A test counts for a scenario when its title is exactly "<capability>: <scenario name>",
 * for example it('provenance-cli: Record contents', ...). Names are keyed by capability because
 * "Record contents" appears in two specs, and titles must match exactly so that "Oversized base64
 * gives no report" cannot stand in for the scenario "Oversized base64".
 *
 * Until the change is implemented this only reports what is still uncovered. Task 13.2 turns on
 * strict mode (PROVENANCE_TRACE_STRICT=1, or change STRICT_DEFAULT below), which fails on any gap.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { findSpecDirs, scenarioKeys, uncovered } from './helpers/traceability';

const STRICT_DEFAULT = false;
const strict = process.env.PROVENANCE_TRACE_STRICT ? process.env.PROVENANCE_TRACE_STRICT === '1' : STRICT_DEFAULT;
const repoRoot = path.join(__dirname, '..', '..', '..', '..');
const testsDir = path.join(__dirname, '..');

function specFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? specFiles(full) : /\.spec\.ts$/.test(e.name) ? [full] : [];
  });
}

describe('traceability: reading the specs', () => {
  it('keys each scenario by capability', () => {
    const md = `### Requirement: A\ntext\n\n#### Scenario: One\n- **WHEN** x\n\n#### Scenario: Two, with a comma\n- **WHEN** y\n`;
    expect(scenarioKeys('cap-a', md)).toEqual(['cap-a: One', 'cap-a: Two, with a comma']);
  });

  it('counts a scenario as covered when a test title is exactly its key', () => {
    const keys = ['cap-a: One', 'cap-a: Two', 'cap-b: One'];
    const sources = [`it('cap-a: One', () => {}); it("cap-b: One", () => {})`];
    expect(uncovered(keys, sources)).toEqual(['cap-a: Two']);
  });

  it('does not count a longer title as covering a shorter scenario name', () => {
    expect(uncovered(['cap-a: Oversized base64'], [`it('cap-a: Oversized base64 gives no report', () => {})`])).toEqual(['cap-a: Oversized base64']);
  });

  it('does not let one capability cover the same scenario name in another', () => {
    expect(uncovered(['cap-a: Record contents', 'cap-b: Record contents'], [`it('cap-a: Record contents', () => {})`])).toEqual(['cap-b: Record contents']);
  });
});

describe('traceability: the real specs', () => {
  const found = findSpecDirs(repoRoot);
  const keys = found.flatMap(({ capability, file }) => scenarioKeys(capability, fs.readFileSync(file, 'utf8')));

  it('finds the three capabilities and all of their scenarios', () => {
    expect(found.map((f) => f.capability).sort()).toEqual(['ai-image-provenance', 'provenance-cli', 'provenance-mcp']);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBeGreaterThanOrEqual(120);
  });

  it(strict ? 'has a named test for every scenario' : 'reports which scenarios still have no named test', () => {
    const own = path.join(__dirname, 'traceability.spec.ts');
    const sources = specFiles(testsDir).filter((f) => f !== own).map((f) => fs.readFileSync(f, 'utf8'));
    const missing = uncovered(keys, sources);
    console.info(`traceability: ${keys.length - missing.length} of ${keys.length} scenarios have a named test; ${missing.length} do not yet.`);
    if (strict) expect(missing).toEqual([]);
    else expect(missing.length).toBeLessThanOrEqual(keys.length);
  });
});
