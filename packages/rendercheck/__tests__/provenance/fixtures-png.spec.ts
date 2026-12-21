/**
 * Task 2.1 of the add-ai-image-provenance change: PNG and container fixtures. Each one is
 * decoded back here, so a builder bug cannot hide behind the reader that will later use the file.
 * pngjs, an independent decoder, confirms the files that should be valid PNGs.
 */
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import { readChunks, readTextChunk } from './builders/png';
import { pngFixtures } from './fixtures/png';

const all = pngFixtures();
const byName = (name: string) => {
  const f = all.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f;
};
const types = (name: string) => readChunks(byName(name).bytes).chunks.map((c) => c.type);

describe('png fixtures: the set', () => {
  it('has every fixture task 2.1 asks for', () => {
    expect(all.map((f) => f.name).sort()).toEqual(
      ['after-iend', 'bad-chunk-length', 'empty', 'gif', 'late-text-chunk', 'pixels-a', 'pixels-b', 'png-named-txt', 'png-no-iend-claim', 'png-truncated-after-claim', 'png-truncated-after-unreadable', 'stripped', 'text-named-png'].sort(),
    );
  });

  it('gives every fixture an expected outcome and a file name', () => {
    for (const f of all) {
      expect(['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid']).toContain(f.expected.outcome);
      expect(f.fileName.length).toBeGreaterThan(0);
    }
  });

  it('builds the same bytes every time', () => {
    const again = pngFixtures();
    for (const f of all) expect(Buffer.from(again.find((x) => x.name === f.name)!.bytes).equals(Buffer.from(f.bytes))).toBe(true);
  });
});

describe('png fixtures: decoded back', () => {
  it('stripped is a bare PNG: header, image data, end', () => {
    expect(types('stripped')).toEqual(['IHDR', 'IDAT', 'IEND']);
    expect(byName('stripped').expected.outcome).toBe('no_provenance_found');
    const png = PNG.sync.read(Buffer.from(byName('stripped').bytes));
    expect([png.width, png.height]).toEqual([1, 1]);
  });

  it('every chunk of every well-formed PNG has a correct length and checksum', () => {
    for (const name of ['stripped', 'png-named-txt', 'late-text-chunk', 'pixels-a', 'pixels-b', 'after-iend']) {
      const r = readChunks(byName(name).bytes);
      expect(r.error, name).toBeUndefined();
      expect(r.chunks.every((c) => c.crcOk), name).toBe(true);
    }
  });

  it('png-named-txt is the same valid PNG under a different file name', () => {
    expect(byName('png-named-txt').fileName).toBe('photo.txt');
    expect(Buffer.from(byName('png-named-txt').bytes).equals(Buffer.from(byName('stripped').bytes))).toBe(true);
  });

  it('after-iend has bytes after the first IEND chunk', () => {
    const r = readChunks(byName('after-iend').bytes);
    expect(r.chunks.map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND']);
    expect(r.trailing.length).toBeGreaterThan(0);
    expect(byName('after-iend').expected).toMatchObject({ outcome: 'no_provenance_found', warnings: ['trailing_data'] });
  });

  it('late-text-chunk puts a text chunk after the image data', () => {
    expect(types('late-text-chunk')).toEqual(['IHDR', 'IDAT', 'tEXt', 'IEND']);
    expect(byName('late-text-chunk').expected.outcome).toBe('ai_claim_in_metadata');
    expect(PNG.sync.read(Buffer.from(byName('late-text-chunk').bytes)).width).toBe(1);
  });

  it('bad-chunk-length declares a chunk longer than the file, before any text chunk', () => {
    const r = readChunks(byName('bad-chunk-length').bytes);
    expect(r.error).toBe('length past end of file');
    expect(r.chunks.map((c) => c.type)).toEqual(['IHDR']);
    expect(byName('bad-chunk-length').expected).toMatchObject({ outcome: 'invalid' });
  });

  it('pixels-a and pixels-b have identical text chunks and different image data', () => {
    const a = readChunks(byName('pixels-a').bytes).chunks;
    const b = readChunks(byName('pixels-b').bytes).chunks;
    const text = (cs: typeof a) => cs.filter((c) => c.type === 'tEXt').map((c) => Buffer.from(c.data).toString('latin1'));
    expect(text(a)).toEqual(text(b));
    expect(text(a).length).toBeGreaterThan(0);
    const idat = (cs: typeof a) => Buffer.from(cs.find((c) => c.type === 'IDAT')!.data);
    expect(idat(a).equals(idat(b))).toBe(false);
    const pa = PNG.sync.read(Buffer.from(byName('pixels-a').bytes)).data;
    const pb = PNG.sync.read(Buffer.from(byName('pixels-b').bytes)).data;
    expect(Buffer.from(pa).equals(Buffer.from(pb))).toBe(false);
  });
});

describe('png fixtures: scans that stop early', () => {
  it('png-no-iend-claim ends cleanly between chunks, with a prompt chunk and no IEND', () => {
    const r = readChunks(byName('png-no-iend-claim').bytes);
    expect(r.chunks.map((c) => c.type)).toEqual(['IHDR', 'tEXt', 'IDAT']);
    expect(r.error).toBe('no IEND chunk');
    expect(byName('png-no-iend-claim').expected).toMatchObject({ outcome: 'ai_claim_in_metadata', warnings: ['scan_incomplete'] });
  });

  it('png-truncated-after-claim keeps its prompt chunk and is cut inside the image data', () => {
    const r = readChunks(byName('png-truncated-after-claim').bytes);
    expect(r.chunks.map((c) => c.type)).toEqual(['IHDR', 'tEXt']);
    expect(r.error).toBe('length past end of file');
    expect(byName('png-truncated-after-claim').expected).toMatchObject({ outcome: 'ai_claim_in_metadata', warnings: ['scan_incomplete'] });
  });

  it('png-truncated-after-unreadable has only a damaged text chunk before the cut', () => {
    const r = readChunks(byName('png-truncated-after-unreadable').bytes);
    expect(r.chunks.map((c) => c.type)).toEqual(['IHDR', 'zTXt']);
    expect(() => readTextChunk(r.chunks[1])).toThrow();
    expect(r.error).toBe('length past end of file');
    expect(byName('png-truncated-after-unreadable').expected).toMatchObject({ outcome: 'invalid', reason: 'malformed container' });
  });
});

describe('png fixtures: files that are not PNGs', () => {
  it('gif starts with the GIF signature', () => {
    expect(Buffer.from(byName('gif').bytes.subarray(0, 6)).toString('latin1')).toBe('GIF89a');
    expect(byName('gif').expected.outcome).toBe('invalid');
  });

  it('empty has zero bytes', () => {
    expect(byName('empty').bytes.length).toBe(0);
    expect(byName('empty').expected.outcome).toBe('invalid');
  });

  it('text-named-png is plain text under a .png name', () => {
    const f = byName('text-named-png');
    expect(f.fileName).toBe('photo.png');
    expect(Buffer.from(f.bytes).toString('utf8')).toMatch(/^[\x20-\x7e\n]+$/);
    expect(f.expected.outcome).toBe('invalid');
  });
});
