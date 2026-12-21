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
const promptNodes = (name: string) => {
  const c = chunksOf(name).chunks.find((x) => x.type === 'tEXt' && readTextChunk(x).key === 'prompt')!;
  return JSON.parse(readTextChunk(c).value) as Record<string, { class_type: string; inputs: { text?: string } }>;
};

describe('limit fixtures: the set', () => {
  it('has every fixture task 2.3 asks for', () => {
    expect(all.map((f) => f.name).sort()).toEqual(['text-bomb', 'value-100000', 'value-512', 'values-20x512', 'many-chunks', 'ztxt-damaged'].sort());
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

describe('limit fixtures: value lengths, counted in characters', () => {
  const lengthOf = (s: string) => [...s].length;

  it('value-512 has a prompt text of exactly the per-value cap', () => {
    const nodes = promptNodes('value-512');
    expect(lengthOf(nodes['6'].inputs.text!)).toBe(MAX_UNTRUSTED_VALUE_CHARS);
  });

  it('value-100000 has a prompt text of 100,000 characters, under the chunk size limit', () => {
    const nodes = promptNodes('value-100000');
    expect(lengthOf(nodes['6'].inputs.text!)).toBe(100_000);
    expect(byName('value-100000').bytes.length).toBeLessThan(MAX_TEXT_VALUE_BYTES);
  });

  it('values-20x512 has twenty text values of 512 characters, more than the report cap in total', () => {
    const nodes = promptNodes('values-20x512');
    const texts = Object.values(nodes).map((n) => n.inputs.text).filter((t): t is string => typeof t === 'string');
    expect(texts).toHaveLength(20);
    expect(texts.every((t) => lengthOf(t) === MAX_UNTRUSTED_VALUE_CHARS)).toBe(true);
    expect(texts.length * MAX_UNTRUSTED_VALUE_CHARS).toBeGreaterThan(MAX_UNTRUSTED_TOTAL_CHARS);
  });

  it('all three are valid ComfyUI prompts that make an AI claim', () => {
    for (const name of ['value-512', 'value-100000', 'values-20x512']) {
      for (const node of Object.values(promptNodes(name))) expect(typeof node.class_type).toBe('string');
      expect(byName(name).expected.outcome).toBe('ai_claim_in_metadata');
    }
  });
});
