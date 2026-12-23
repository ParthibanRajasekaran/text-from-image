/** What assess hands to the report builder is already bounded: untrusted text is cut while it is collected. */
import { describe, expect, it, vi } from 'vitest';

const seen: Array<readonly string[] | undefined> = [];
vi.mock('../../src/provenance/report', async (orig) => {
  const actual = await orig<typeof import('../../src/provenance/report')>();
  return {
    ...actual,
    buildReport: (input: Parameters<typeof actual.buildReport>[0]) => {
      seen.push(input.untrusted);
      return actual.buildReport(input);
    },
  };
});

import { checkProvenance } from '../../src/provenance';
import { simplePng, textChunk } from './builders/png';
import { comfyPrompt } from './builders/generators';

describe('assess: collection bounds', () => {
  it('holds at most 513 code points per value and stops collecting past 4,096 code points', () => {
    seen.length = 0;
    const big = textChunk('prompt', comfyPrompt('x'.repeat(5000)));
    const r = checkProvenance(simplePng({ before: Array.from({ length: 40 }, () => big) }));
    expect(r.signals).toHaveLength(40);
    const held = seen[0]!;
    // Eight full values reach 4,096; one empty marker follows, and no more.
    expect(held.length).toBe(9);
    expect(held.slice(0, 8).every((v) => [...v].length === 513)).toBe(true);
    expect(held[8]).toBe('');
  });
});
