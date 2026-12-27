/**
 * Every scenario of the change polish-repo-for-contributors has a test titled
 * "repo-contributor-experience: <Scenario name>" in src/test/repoFrontDoor.spec.ts.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { changeScenarioKeys, uncovered } from '../../packages/rendercheck/__tests__/provenance/helpers/traceability';

const repoRoot = path.join(__dirname, '..', '..');

describe('repo front door traceability', () => {
  const keys = changeScenarioKeys(repoRoot, 'polish-repo-for-contributors');

  it('finds the 22 scenarios of the capability', () => {
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(22);
    expect(keys).toContain('repo-contributor-experience: README length');
  });

  it('has a named test for every scenario', () => {
    const source = fs.readFileSync(path.join(__dirname, 'repoFrontDoor.spec.ts'), 'utf8');
    expect(uncovered(keys, [source])).toEqual([]);
  });
});
