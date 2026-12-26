/**
 * Task 1.1 of the add-provenance-diff change: the traceability helper reads the delta specs of the
 * change and the main specs, merges them by requirement and scenario name, and lists every scenario
 * of this change that has no named test. Strict mode (PROVENANCE_DIFF_TRACE_STRICT=1) is turned on
 * by task 7.1; until then this test only reports the gaps.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, mergeScenarioKeys, parseRequirements, uncovered } from './helpers/traceability';

const STRICT_DEFAULT = false;
const strict = process.env.PROVENANCE_DIFF_TRACE_STRICT ? process.env.PROVENANCE_DIFF_TRACE_STRICT === '1' : STRICT_DEFAULT;
const repoRoot = path.join(__dirname, '..', '..', '..', '..');
const testsDir = path.join(__dirname, '..');
const CHANGE = 'add-provenance-diff';

function specFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? specFiles(full) : /\.spec\.ts$/.test(e.name) ? [full] : [];
  });
}

const MAIN = `# cap Specification

## Requirements

### Requirement: Alpha
text

#### Scenario: One
- **WHEN** x

#### Scenario: Two
- **WHEN** y

### Requirement: Beta
text

#### Scenario: Three
- **WHEN** z
`;

const DELTA = `# cap Specification

## ADDED Requirements

### Requirement: Gamma
text

#### Scenario: Four
- **WHEN** a

## MODIFIED Requirements

### Requirement: Alpha
text changed

#### Scenario: One
- **WHEN** x

#### Scenario: Two
- **WHEN** y

#### Scenario: Two and a half
- **WHEN** w
`;

describe('traceability: merging a change with the main specs', () => {
  it('parses requirements with the section they sit in', () => {
    const reqs = parseRequirements(DELTA);
    expect(reqs.map((r) => [r.section, r.name, r.scenarios])).toEqual([
      ['ADDED', 'Gamma', ['Four']],
      ['MODIFIED', 'Alpha', ['One', 'Two', 'Two and a half']],
    ]);
  });

  it('counts a modified requirement once when it appears in both places', () => {
    const keys = mergeScenarioKeys('cap', MAIN, DELTA);
    expect([...keys].sort()).toEqual(['cap: Four', 'cap: One', 'cap: Three', 'cap: Two', 'cap: Two and a half']);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('lets a modified requirement replace the scenarios of the main requirement', () => {
    const modified = DELTA.replace('#### Scenario: Two\n', '#### Scenario: Deux\n');
    expect(mergeScenarioKeys('cap', MAIN, modified)).not.toContain('cap: Two');
    expect(mergeScenarioKeys('cap', MAIN, modified)).toContain('cap: Deux');
  });

  it('removes the scenarios of a removed requirement', () => {
    const removed = `## REMOVED Requirements\n\n### Requirement: Beta\n`;
    expect(mergeScenarioKeys('cap', MAIN, removed)).not.toContain('cap: Three');
  });

  it('reads the main spec alone, the change alone, and the archived form (same text in both)', () => {
    expect([...mergeScenarioKeys('cap', MAIN, undefined)].sort()).toEqual(['cap: One', 'cap: Three', 'cap: Two']);
    expect([...mergeScenarioKeys('cap', undefined, DELTA)].sort()).toEqual(['cap: Four', 'cap: One', 'cap: Two', 'cap: Two and a half']);
    expect([...mergeScenarioKeys('cap', DELTA, DELTA)].sort()).toEqual([...mergeScenarioKeys('cap', undefined, DELTA)].sort());
  });

  it('keeps the same scenario name in two capabilities apart', () => {
    expect(mergeScenarioKeys('cap-a', MAIN, undefined)).toContain('cap-a: One');
    expect(mergeScenarioKeys('cap-b', MAIN, undefined)).toContain('cap-b: One');
  });
});

describe('traceability: the scenarios of add-provenance-diff', () => {
  const keys = changeScenarioKeys(repoRoot, CHANGE);

  it('finds the new capability and the two modified ones', () => {
    expect(new Set(keys).size).toBe(keys.length);
    for (const cap of ['provenance-comparison', 'provenance-cli', 'provenance-mcp']) {
      expect(keys.some((k) => k.startsWith(`${cap}: `))).toBe(true);
    }
    expect(keys).toContain('provenance-comparison: Claim carried over');
    expect(keys).toContain('provenance-cli: Diff with one path');
    expect(keys).toContain('provenance-mcp: Tool is listed');
  });

  it('still counts the scenarios of the earlier change', () => {
    expect(keys).toContain('provenance-cli: No file');
    expect(keys).toContain('provenance-cli: Gate fires on a claim');
    expect(keys).toContain('provenance-cli: Unknown gate value');
    expect(keys.some((k) => k.startsWith('ai-image-provenance: '))).toBe(false);
  });

  it(strict ? 'has a named test for every scenario of the change' : 'lists the scenarios of the change that still have no named test', () => {
    const own = path.join(__dirname, 'traceability-diff.spec.ts');
    const sources = specFiles(testsDir).filter((f) => f !== own).map((f) => fs.readFileSync(f, 'utf8'));
    const missing = uncovered(keys, sources);
    console.info(`traceability (${CHANGE}): ${keys.length - missing.length} of ${keys.length} scenarios have a named test.`);
    if (missing.length) console.info(`not yet covered:\n  ${missing.join('\n  ')}`);
    if (strict) expect(missing).toEqual([]);
    else expect(missing.filter((k) => k.startsWith('provenance-comparison: '))).toEqual([]);
  });
});
