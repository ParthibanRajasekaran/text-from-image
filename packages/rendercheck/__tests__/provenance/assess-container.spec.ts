/** Task 5.1: the minimal pipeline. Format and size decisions, made before any signal is read. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, reportForTooLarge, MAX_FILE_BYTES, type ProvenanceReport } from '../../src/provenance';
import { sniff } from '../../src/provenance/container';
import { allFixtures } from './fixtures';
import { simplePng } from './builders/png';
import { baseJpeg } from './builders/jpeg';

const ALL = allFixtures();

const byName = (name: string): Uint8Array => {
  const f = ALL.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f.bytes;
};

const isOneOfFour = (r: ProvenanceReport): boolean => ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid'].includes(r.outcome);

describe('assess: format and size', () => {
  it('ai-image-provenance: Stripped file', () => {
    const r = checkProvenance(simplePng());
    expect(r.outcome).toBe('no_provenance_found');
    expect(r.signals).toEqual([]);
    expect(r.unreadable_signals).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.untrusted_data).toEqual([]);
    expect(r.reason).toBeUndefined();
    expect(r.conclusive).toBe(false);
  });

  it('gives a plain JPEG with no metadata the same outcome', () => {
    expect(checkProvenance(baseJpeg()).outcome).toBe('no_provenance_found');
  });

  it('ai-image-provenance: Unsupported format', () => {
    const r = checkProvenance(byName('gif'));
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toContain('unsupported format');
    expect(r.signals).toEqual([]);
  });

  it('ai-image-provenance: Empty file', () => {
    const r = checkProvenance(new Uint8Array(0));
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toBe('empty file');
  });

  it('ai-image-provenance: Wrong extension', () => {
    // The fixture is a valid PNG whose file name is photo.txt; only its bytes are given to the reader.
    const fixture = ALL.find((f) => f.name === 'png-named-txt')!;
    expect(fixture.fileName).toBe('photo.txt');
    expect(sniff(fixture.bytes)).toBe('png');
    const r = checkProvenance(fixture.bytes);
    expect(r.outcome).toBe('no_provenance_found');
    expect(r).toEqual(checkProvenance(byName('stripped')));
  });

  it('ai-image-provenance: Text file named as an image', () => {
    const fixture = ALL.find((f) => f.name === 'text-named-png')!;
    expect(fixture.fileName).toBe('photo.png');
    const r = checkProvenance(fixture.bytes);
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toContain('unsupported format');
  });

  it('does not call a short PNG-like or JPEG-like prefix a supported file', () => {
    expect(checkProvenance(Uint8Array.of(0x89, 0x50, 0x4e)).outcome).toBe('invalid');
    expect(checkProvenance(Uint8Array.of(0xff)).outcome).toBe('invalid');
  });

  it('ai-image-provenance: Oversized file', () => {
    const r = reportForTooLarge(MAX_FILE_BYTES + 1);
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toContain('64 MiB');
    expect(r.reason).toContain('size limit');
    expect(r.signals).toEqual([]);
    expect(r.conclusive).toBe(false);
    expect(r.summary).toBe('The file could not be used. See reason.');

    // assess is also safe when handed more than the limit: it looks only at the length, never at a byte.
    const touched: Array<string | symbol> = [];
    const fake = new Proxy(new Uint8Array(1), {
      get(target, prop) {
        if (prop === 'length') return MAX_FILE_BYTES + 1;
        touched.push(prop);
        return Reflect.get(target, prop);
      },
      getPrototypeOf: () => Uint8Array.prototype,
    }) as unknown as Uint8Array;
    const viaAssess = checkProvenance(fake);
    expect(viaAssess).toEqual(r);
    expect(touched).toEqual([]);
  });

  it('accepts a file of exactly the size limit as far as the size rule goes', () => {
    const bytes = new Uint8Array(MAX_FILE_BYTES); // all zero bytes: not an image, but not too large
    const r = checkProvenance(bytes);
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toContain('unsupported format');
  });

  it('never throws and always gives one report for input that is not bytes', () => {
    for (const bad of [null, undefined, 'text', 42, {}, [1, 2, 3]]) {
      const r = checkProvenance(bad as unknown as Uint8Array);
      expect(isOneOfFour(r)).toBe(true);
      expect(r.outcome).toBe('invalid');
      expect(r.reason).toBeTruthy();
    }
  });

  it('gives the same report for the same bytes, and does not change its input', () => {
    const bytes = byName('comfy-prompt-only');
    const copy = Uint8Array.from(bytes);
    const a = checkProvenance(bytes);
    const b = checkProvenance(bytes);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(Buffer.from(bytes).equals(Buffer.from(copy))).toBe(true);
  });

  it('reads a view into a larger buffer by its own range only', () => {
    const png = simplePng();
    const padded = new Uint8Array(png.length + 20).fill(0x41);
    padded.set(png, 10);
    expect(checkProvenance(padded.subarray(10, 10 + png.length))).toEqual(checkProvenance(png));
  });

  it('still gives one invalid report when reading the bytes itself fails', () => {
    const hostile = new Proxy(new Uint8Array(10), {
      get(target, prop) {
        if (prop === 'length') return 10;
        throw new Error('cannot read');
      },
      getPrototypeOf: () => Uint8Array.prototype,
    }) as unknown as Uint8Array;
    const r = checkProvenance(hostile);
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toBe('the file could not be assessed');
  });
});
