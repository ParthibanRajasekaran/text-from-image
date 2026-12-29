/** The new scenarios of harden-agent-surfaces (agent-integration and the two core-verification additions) each have a named test. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { uncovered } from './provenance/helpers/traceability';

const KEYS = [
  'agent-integration: Stray marker keeps user content',
  'agent-integration: Re-running changes nothing',
  'agent-integration: Malformed server list is skipped',
  'agent-integration: Large request is answered',
  'agent-integration: Overflow is reported',
  'agent-integration: OCR results carry a notice',
  'core-verification: Long mismatch stays bounded',
  'core-verification: Single prefix',
];

function specFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : specFiles(full);
    return /\.spec\.ts$/.test(e.name) ? [full] : [];
  });
}

describe('traceability: harden-agent-surfaces (package scenarios)', () => {
  it('has a named test for every new package scenario', () => {
    const own = path.join(__dirname, 'agent-surfaces-traceability.spec.ts');
    const sources = specFiles(__dirname).filter((f) => f !== own).map((f) => fs.readFileSync(f, 'utf8'));
    expect(uncovered(KEYS, sources)).toEqual([]);
  });
});
