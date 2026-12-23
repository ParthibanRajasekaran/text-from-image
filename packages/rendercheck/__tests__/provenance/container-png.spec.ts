/** Task 5.2 of the add-ai-image-provenance change: the PNG walker and the format sniff. */
import { describe, expect, it } from 'vitest';
import { sniff, walkPng } from '../../src/provenance/container';
import { MAX_CHUNKS } from '../../src/provenance/limits';
import { concat, latin1, u32 } from './builders/bytes';
import { chunk, idat, ihdr, iend, png, PNG_SIGNATURE, simplePng, textChunk } from './builders/png';
import { baseJpeg } from './builders/jpeg';
import { allFixtures } from './fixtures';

const fixture = (name: string): Uint8Array => {
  const f = allFixtures().find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f.bytes;
};
const text = (i: number): Uint8Array => textChunk('note', `n${i}`);
const types = (b: Uint8Array): string[] => walkPng(b).items.map((i) => i.type);

describe('sniff: format comes from the leading bytes', () => {
  it('ai-image-provenance: Wrong extension', () => {
    // A valid PNG is a PNG whatever it is called; sniff never sees a name.
    expect(sniff(fixture('png-named-txt'))).toBe('png');
  });

  it('ai-image-provenance: Text file named as an image', () => {
    expect(sniff(fixture('text-named-png'))).toBe('unsupported');
  });

  it('classifies the sample formats', () => {
    expect(sniff(new Uint8Array(0))).toBe('empty');
    expect(sniff(fixture('gif'))).toBe('unsupported');
    expect(sniff(simplePng())).toBe('png');
    expect(sniff(baseJpeg())).toBe('jpeg');
  });

  it('needs the whole PNG signature and both JPEG bytes', () => {
    expect(sniff(PNG_SIGNATURE.subarray(0, 7))).toBe('unsupported');
    expect(sniff(Uint8Array.of(0xff))).toBe('unsupported');
    expect(sniff(Uint8Array.of(0xff, 0xd8))).toBe('jpeg');
    expect(sniff(Uint8Array.of(0xff, 0xd9))).toBe('unsupported');
    const almost = Uint8Array.from(PNG_SIGNATURE);
    almost[7] = 0x0b;
    expect(sniff(almost)).toBe('unsupported');
  });

  it('a one byte file is not empty', () => {
    expect(sniff(Uint8Array.of(0))).toBe('unsupported');
  });
});

describe('walkPng: reading chunks', () => {
  it('returns text and manifest chunks in file order with data only', () => {
    const a = chunk('tEXt', latin1('a\0one'));
    const r = walkPng(png([ihdr(), a, chunk('caBX', Uint8Array.of(1, 2, 3)), idat(), chunk('iTXt', latin1('k\0\0\0\0\0v')), chunk('zTXt', latin1('z')), iend()]));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
    expect(r.items.map((i) => i.type)).toEqual(['tEXt', 'caBX', 'iTXt', 'zTXt']);
    expect(Buffer.from(r.items[0].data).toString('latin1')).toBe('a\0one');
    expect(Array.from(r.items[1].data)).toEqual([1, 2, 3]);
  });

  it('ignores other chunk types, including look-alikes in the wrong case', () => {
    expect(types(png([ihdr(), chunk('TEXt', latin1('a\0b')), chunk('text', latin1('a\0b')), chunk('tEXT', latin1('a\0b')), idat(), iend()]))).toEqual([]);
  });

  it('accepts a zero length chunk', () => {
    const r = walkPng(png([ihdr(), chunk('tEXt'), iend()]));
    expect(r.items).toHaveLength(1);
    expect(r.items[0].data.length).toBe(0);
    expect(r.error).toBeUndefined();
  });

  it('does not check the checksum', () => {
    const bad = chunk('tEXt', latin1('a\0b'));
    bad[bad.length - 1] ^= 0xff;
    const r = walkPng(png([ihdr(), bad, iend()]));
    expect(r.items).toHaveLength(1);
    expect(r.error).toBeUndefined();
  });

  it('reads a late chunk after the image data', () => {
    expect(types(simplePng({ afterImage: [text(1)] }))).toEqual(['tEXt']);
  });

  it('rejects input that is not a PNG', () => {
    for (const bytes of [new Uint8Array(0), fixture('gif'), baseJpeg()]) {
      const r = walkPng(bytes);
      expect(r.error).toMatch(/^malformed container/);
      expect(r.items).toEqual([]);
    }
  });

  it('a bare signature is an error without IEND', () => {
    expect(walkPng(PNG_SIGNATURE).error).toMatch(/IEND/);
  });
});

describe('walkPng: corrupt containers', () => {
  it('ai-image-provenance: Corrupt container', () => {
    const r = walkPng(fixture('bad-chunk-length'));
    expect(r.error).toMatch(/^malformed container: chunk length runs past the end of the file/);
    expect(r.items).toEqual([]);
  });

  it('keeps the chunks read before a bad length', () => {
    const r = walkPng(concat(png([ihdr(), text(1)]), u32(0x7fffffff), latin1('tEXt'), latin1('short')));
    expect(r.items).toHaveLength(1);
    expect(r.error).toMatch(/runs past the end/);
  });

  it('rejects the largest possible length, 0xFFFFFFFF', () => {
    const r = walkPng(concat(png([ihdr()]), u32(0xffffffff), latin1('tEXt'), latin1('0123456789')));
    expect(r.error).toMatch(/runs past the end/);
  });

  it('rejects a length that leaves no room for the checksum', () => {
    const c = chunk('tEXt', latin1('a\0b'));
    const r = walkPng(concat(png([ihdr()]), c.subarray(0, c.length - 1)));
    expect(r.error).toMatch(/runs past the end/);
    expect(r.items).toEqual([]);
  });

  it('accepts a chunk whose end is exactly the end of the file when it is IEND', () => {
    const r = walkPng(png([ihdr(), iend()]));
    expect(r.error).toBeUndefined();
  });

  it('reports a partial chunk header', () => {
    for (let n = 1; n < 12; n++) {
      const r = walkPng(concat(png([ihdr()]), chunk('tEXt', latin1('a\0b')).subarray(0, n)));
      expect(r.error).toMatch(/runs past the end/);
    }
  });

  it('a PNG ending between chunks without IEND is an error and keeps its items', () => {
    const r = walkPng(png([ihdr(), text(1), idat()]));
    expect(r.error).toMatch(/IEND/);
    expect(r.items).toHaveLength(1);
    expect(r.warnings).toEqual([]);
  });

  it('a PNG made only of a signature and IHDR has no IEND', () => {
    expect(walkPng(png([ihdr()])).error).toMatch(/IEND/);
  });

  it('truncated at every offset: never throws, and ends in an error until the whole file is there', () => {
    const full = simplePng({ before: [text(1)], afterImage: [text(2)] });
    for (let n = 0; n <= full.length; n++) {
      const cut = full.subarray(0, n);
      const r = walkPng(cut);
      if (n < full.length) {
        expect(r.error, `cut at ${n}`).toBeDefined();
      } else {
        expect(r.error).toBeUndefined();
        expect(r.items).toHaveLength(2);
      }
      expect(r.items.length).toBeLessThanOrEqual(2);
      expect(r.warnings).toEqual([]);
    }
  });

  it('truncated inside a chunk keeps exactly the complete chunks before it', () => {
    const full = simplePng({ before: [text(1)], afterImage: [text(2)] });
    const secondAt = full.length - 12 - iend().length + 12 - text(2).length; // start of the second text chunk
    expect(walkPng(full.subarray(0, secondAt + 3)).items).toHaveLength(1);
    expect(walkPng(full.subarray(0, secondAt)).items).toHaveLength(1);
    expect(walkPng(full.subarray(0, secondAt + text(2).length)).items).toHaveLength(2);
  });

  it('does not hang or throw on large random input', () => {
    let s = 12345;
    const rnd = (): number => (s = (s * 1103515245 + 12345) & 0x7fffffff) >>> 8;
    const big = new Uint8Array(2_000_000);
    for (let i = 0; i < big.length; i++) big[i] = rnd() & 0xff;
    big.set(PNG_SIGNATURE, 0);
    const started = Date.now();
    const r = walkPng(big);
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(r.error ?? r.warnings.length).toBeTruthy();
  });

  it('a long run of tiny chunks without IEND finishes at the limit', () => {
    const tiny = chunk('tEXt');
    const many = concat(PNG_SIGNATURE, ...Array.from({ length: MAX_CHUNKS + 50 }, () => tiny));
    const r = walkPng(many);
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.items).toHaveLength(MAX_CHUNKS);
  });
});

describe('walkPng: the end of the image', () => {
  it('ai-image-provenance: Data after the end of the image', () => {
    const r = walkPng(fixture('after-iend'));
    expect(r.warnings).toEqual(['trailing_data']);
    expect(r.error).toBeUndefined();
    expect(r.items).toEqual([]);
  });

  it('does not read chunks after the first IEND', () => {
    const r = walkPng(simplePng({ trailing: concat(text(9), iend(), text(10)) }));
    expect(r.items).toEqual([]);
    expect(r.warnings).toEqual(['trailing_data']);
  });

  it('an IEND chunk that carries data ends the image without a trailing_data warning', () => {
    const data = Uint8Array.of(1, 2, 3, 4, 5);
    const end = chunk('IEND', data);
    expect(walkPng(png([ihdr(), idat(), end])).warnings).toEqual([]);
    expect(walkPng(png([ihdr(), idat(), end], Uint8Array.of(0))).warnings).toEqual(['trailing_data']);
  });

  it('a single trailing byte is trailing data', () => {
    expect(walkPng(simplePng({ trailing: Uint8Array.of(0) })).warnings).toEqual(['trailing_data']);
  });

  it('adds no warning when IEND is the last byte', () => {
    expect(walkPng(simplePng()).warnings).toEqual([]);
  });

  it('garbage after IEND is not an error, even a bad chunk length', () => {
    const r = walkPng(simplePng({ trailing: concat(u32(0xffffffff), latin1('tEXt')) }));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual(['trailing_data']);
  });

  it('keeps the chunks before IEND when there is trailing data', () => {
    const r = walkPng(simplePng({ before: [text(1)], trailing: latin1('x') }));
    expect(r.items).toHaveLength(1);
  });
});

describe('walkPng: the chunk limit counts every chunk', () => {
  // IHDR, IDAT and IEND count too, so a PNG of `total` chunks has total - 3 text chunks.
  const withTotal = (total: number, trailingChunks: Uint8Array[] = []): Uint8Array =>
    simplePng({ before: Array.from({ length: total - 3 }, (_, i) => text(i)) , afterImage: trailingChunks });

  it('ai-image-provenance: Exactly at the chunk limit', () => {
    const r = walkPng(withTotal(MAX_CHUNKS));
    expect(r.warnings).toEqual([]);
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(MAX_CHUNKS - 3);
  });

  it('exactly at the limit still reads the last chunk before IEND', () => {
    // 9,999 chunks, then the one text chunk that is chunk number 10,000 is IEND's neighbour: place
    // the text chunk last so that a limit applied one chunk early would drop it.
    const bytes = png([ihdr(), ...Array.from({ length: MAX_CHUNKS - 3 }, (_, i) => text(i)), text(99999), iend()]);
    const r = walkPng(bytes);
    expect(r.items).toHaveLength(MAX_CHUNKS - 2);
    expect(r.warnings).toEqual([]);
    expect(Buffer.from(r.items[r.items.length - 1].data).toString('latin1')).toBe('note\0n99999');
  });

  it('ai-image-provenance: Too many chunks', () => {
    const r = walkPng(fixture('many-chunks'));
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.error).toBeUndefined();
    // Only IHDR is a non-text chunk among the first 10,000.
    expect(r.items).toHaveLength(MAX_CHUNKS - 1);
  });

  it('one chunk over the limit gives the warning once and stops', () => {
    const r = walkPng(withTotal(MAX_CHUNKS + 1));
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(MAX_CHUNKS - 2);
  });

  it('stops at the limit even when later bytes are damaged', () => {
    const r = walkPng(concat(withTotal(MAX_CHUNKS).subarray(0, -iend().length), text(1), u32(0xffffffff), latin1('tEXt')));
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.error).toBeUndefined();
  });

  it('a file of exactly the limit that lacks IEND is an error, not an incomplete scan', () => {
    const bytes = png([ihdr(), ...Array.from({ length: MAX_CHUNKS - 1 }, (_, i) => text(i))]);
    const r = walkPng(bytes);
    expect(r.error).toMatch(/IEND/);
    expect(r.warnings).toEqual([]);
  });

  it('does not count trailing data after IEND', () => {
    const r = walkPng(simplePng({ before: Array.from({ length: MAX_CHUNKS - 3 }, (_, i) => text(i)), trailing: concat(text(1), text(2)) }));
    expect(r.warnings).toEqual(['trailing_data']);
  });
});
