/**
 * Task 2.3 of the add-ai-image-provenance change: fixtures that sit on and over the limits.
 * Each one is decoded back to prove it really is the size the scenario needs.
 */
import { describe, expect, it } from 'vitest';
import zlib from 'node:zlib';
import { readChunks, readTextChunk } from './builders/png';
import { MAX_CHUNKS, MAX_TEXT_VALUE_BYTES, MAX_UNTRUSTED_TOTAL_CHARS, MAX_UNTRUSTED_VALUE_CHARS } from '../../src/provenance/limits';
import { limitFixtures } from './fixtures/limits';

const all = limitFixtures();
const byName = (name: string) => {
  const f = all.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f;
};
const chunksOf = (name: string) => readChunks(byName(name).bytes);

describe('limit fixtures: the set', () => {
  it('has every fixture task 2.3 asks for', () => {
    expect(all.map((f) => f.name).sort()).toEqual(['text-bomb', 'value-100000', 'value-512', 'values-20x512', 'many-chunks', 'many-chunks-10000', 'ztxt-damaged'].sort());
  });

  it('is the same every time', () => {
    const again = limitFixtures();
    for (const f of all) expect(Buffer.from(again.find((x) => x.name === f.name)!.bytes).equals(Buffer.from(f.bytes)), f.name).toBe(true);
  });
});

describe('limit fixtures: damaged and oversized compressed text', () => {
  it('ztxt-damaged has a zTXt chunk whose compressed data does not inflate', () => {
    const c = chunksOf('ztxt-damaged');
    expect(c.error).toBeUndefined();
    const z = c.chunks.find((x) => x.type === 'zTXt')!;
    expect(z.crcOk).toBe(true); // the chunk is intact; only the data inside it is damaged
    expect(() => readTextChunk(z)).toThrow();
    expect(byName('ztxt-damaged').expected).toMatchObject({ outcome: 'no_provenance_found', unreadableSignals: ['png-text'] });
  });

  it('text-bomb inflates past the text limit and is under 2 KiB on disk', () => {
    const f = byName('text-bomb');
    expect(f.bytes.length).toBeLessThan(2048);
    const z = chunksOf('text-bomb').chunks.find((x) => x.type === 'zTXt')!;
    const keyEnd = z.data.indexOf(0);
    const inflated = zlib.inflateSync(Buffer.from(z.data.subarray(keyEnd + 2)));
    expect(inflated.length).toBeGreaterThan(MAX_TEXT_VALUE_BYTES);
    expect(f.expected).toMatchObject({ outcome: 'no_provenance_found', unreadableSignals: ['png-text'] });
  });
});

describe('limit fixtures: the chunk count', () => {
  it('many-chunks has 10,001 text chunks and none of them is a signal', () => {
    const c = chunksOf('many-chunks');
    expect(c.error).toBeUndefined();
    const text = c.chunks.filter((x) => x.type === 'tEXt');
    expect(text).toHaveLength(MAX_CHUNKS + 1);
    expect(text.some((x) => ['prompt', 'workflow', 'parameters'].includes(readTextChunk(x).key))).toBe(false);
    expect(byName('many-chunks').expected).toMatchObject({ outcome: 'no_provenance_found', warnings: ['scan_incomplete'] });
  });
});

describe('limit fixtures: exactly at the chunk limit', () => {
  it('many-chunks-10000 has exactly 10,000 chunks in total, counting header, image data and end', () => {
    const c = chunksOf('many-chunks-10000');
    expect(c.error).toBeUndefined();
    expect(c.chunks).toHaveLength(MAX_CHUNKS);
    expect(c.chunks.filter((x) => x.type === 'tEXt')).toHaveLength(MAX_CHUNKS - 3);
    const e = byName('many-chunks-10000').expected;
    expect(e.outcome).toBe('no_provenance_found');
    expect(e.warnings).toBeUndefined();
  });
});

describe('limit fixtures: value lengths, counted in characters', () => {
  const lengthOf = (s: string) => [...s].length;
  /** The text chunks that are signals, with their whole values: one untrusted entry each. */
  const signalTexts = (name: string) =>
    chunksOf(name).chunks.filter((x) => x.type === 'tEXt').map((x) => readTextChunk(x)).filter((t) => t.key === 'parameters').map((t) => t.value);

  it('value-512 is one parameters chunk whose whole value is exactly the per-value cap', () => {
    const v = signalTexts('value-512');
    expect(v).toHaveLength(1);
    expect(lengthOf(v[0])).toBe(MAX_UNTRUSTED_VALUE_CHARS);
    expect(byName('value-512').expected.untrusted).toEqual({ firstEntryChars: 512, firstEntryTruncated: false, totalTruncated: false });
  });

  it('value-100000 is one parameters chunk of 100,000 characters, under the chunk size limit', () => {
    const v = signalTexts('value-100000');
    expect(v).toHaveLength(1);
    expect(lengthOf(v[0])).toBe(100_000);
    expect(byName('value-100000').bytes.length).toBeLessThan(MAX_TEXT_VALUE_BYTES);
    expect(byName('value-100000').expected.untrusted).toEqual({ firstEntryChars: 512, firstEntryTruncated: true, totalTruncated: false });
  });

  it('values-20x512 is twenty parameters chunks of 512 characters, more than the report cap in total', () => {
    const v = signalTexts('values-20x512');
    expect(v).toHaveLength(20);
    expect(v.every((t) => lengthOf(t) === MAX_UNTRUSTED_VALUE_CHARS)).toBe(true);
    expect(v.length * MAX_UNTRUSTED_VALUE_CHARS).toBeGreaterThan(MAX_UNTRUSTED_TOTAL_CHARS);
    expect(byName('values-20x512').expected.untrusted).toEqual({ totalChars: MAX_UNTRUSTED_TOTAL_CHARS, totalTruncated: true });
  });

  it('every value is a real Automatic1111 settings text, so each chunk is a signal', () => {
    for (const name of ['value-512', 'value-100000', 'values-20x512']) {
      for (const t of signalTexts(name)) expect(t, name).toMatch(/Steps: \d+, Sampler: /);
      expect(byName(name).expected.outcome).toBe('ai_claim_in_metadata');
    }
  });
});
