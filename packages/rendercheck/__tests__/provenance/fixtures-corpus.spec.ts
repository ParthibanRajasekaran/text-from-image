/** The fixture map as a whole: later tasks run the reader and the fuzz tests over all of it. */
import { describe, expect, it } from 'vitest';
import { allFixtures } from './fixtures';

const all = allFixtures();

describe('fixture corpus', () => {
  it('has a unique name for every fixture', () => {
    const names = all.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('covers all four outcomes', () => {
    expect(new Set(all.map((f) => f.expected.outcome))).toEqual(new Set(['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid']));
  });

  it('keeps every fixture within the file size limit, so the size-limit case is built in the loader tests', () => {
    expect(Math.max(...all.map((f) => f.bytes.length))).toBeLessThan(64 * 1024 * 1024);
  });

  it('gives every invalid fixture a reason and no fixture a signal list it cannot have', () => {
    for (const f of all) {
      if (f.expected.outcome === 'invalid') expect(f.expected.reason, f.name).toBeTruthy();
      if (f.expected.outcome === 'ai_claim_in_metadata') expect(f.expected.claims?.length, f.name).toBeGreaterThan(0);
      if (f.expected.outcome !== 'ai_claim_in_metadata') expect(f.expected.claims, f.name).toBeUndefined();
    }
  });
});
