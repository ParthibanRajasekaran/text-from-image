/** An unexpected throw in a reader never loses what was already read. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/provenance/pngtext', async (orig) => {
  const actual = await orig<typeof import('../../src/provenance/pngtext')>();
  return {
    ...actual,
    recogniseGenerator: (key: string, value: string) => {
      if (value.includes('BOOM')) throw new Error('forced');
      return actual.recogniseGenerator(key, value);
    },
  };
});

import { checkProvenance } from '../../src/provenance';
import { simplePng, textChunk } from './builders/png';
import { comfyPrompt } from './builders/generators';

describe('assess: a throw while reading', () => {
  it('keeps the signals read so far and adds scan_incomplete', () => {
    const r = checkProvenance(simplePng({ before: [textChunk('prompt', comfyPrompt()), textChunk('Comment', 'BOOM')] }));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.signals).toHaveLength(1);
    expect(r.warnings).toEqual(['scan_incomplete']);
  });

  it('gives invalid only when nothing was read yet', () => {
    const r = checkProvenance(simplePng({ before: [textChunk('Comment', 'BOOM'), textChunk('prompt', comfyPrompt())] }));
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toBe('the file could not be assessed');
  });
});
