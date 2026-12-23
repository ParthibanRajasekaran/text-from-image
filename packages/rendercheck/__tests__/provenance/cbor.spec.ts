/**
 * Task 8.1 of the add-ai-image-provenance change: the iterative CBOR reader and its limits.
 * Inputs are written as hex taken from RFC 8949 appendix A, or built with the fixture encoder, so the
 * reader is checked against something other than its own logic.
 */
import { describe, expect, it } from 'vitest';
import { cborEncode, nestedArrays } from './builders/cbor';
import { concat } from './builders/bytes';
import { MAX_DATA_DEPTH } from '../../src/provenance/limits';
import { decodeCbor } from '../../src/provenance/cbor';

const fromHex = (h: string): Uint8Array => Uint8Array.from(Buffer.from(h.replace(/\s+/g, ''), 'hex'));
const ok = (h: string): unknown => {
  const r = decodeCbor(fromHex(h));
  if (!r.ok) throw new Error(`expected ok for ${h}, got ${r.reason}`);
  return r.value;
};
const bad = (h: string): string => {
  const r = decodeCbor(fromHex(h));
  if (r.ok) throw new Error(`expected failure for ${h}`);
  return r.reason;
};
/** Plain-object view of a null-prototype value, for comparing with toEqual. */
const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? `${x}n` : x instanceof Uint8Array ? { bytes: Buffer.from(x).toString('hex') } : x)));

describe('cbor reader: RFC 8949 appendix A, numbers and simple values', () => {
  it.each([
    ['00', 0],
    ['01', 1],
    ['0a', 10],
    ['17', 23],
    ['1818', 24],
    ['18ff', 255],
    ['38ff', -256],
    ['1819', 25],
    ['1864', 100],
    ['1903e8', 1000],
    ['1a000f4240', 1_000_000],
    ['1b000000e8d4a51000', 1_000_000_000_000],
    ['20', -1],
    ['29', -10],
    ['3863', -100],
    ['3903e7', -1000],
    ['f90000', 0],
    ['f93c00', 1],
    ['fb3ff199999999999a', 1.1],
    ['f93e00', 1.5],
    ['f97bff', 65504],
    ['fa47c35000', 100000],
    ['fa7f7fffff', 3.4028234663852886e38],
    ['fb7e37e43c8800759c', 1e300],
    ['f90001', 5.960464477539063e-8],
    ['f90400', 0.00006103515625],
    ['f9c400', -4],
    ['fbc010666666666666', -4.1],
    ['f97c00', Infinity],
    ['f9fc00', -Infinity],
    ['f4', false],
    ['f5', true],
    ['f6', null],
  ])('reads %s as %j', (hex, expected) => {
    expect(ok(hex)).toBe(expected);
  });

  it('reads the half precision negative zero and NaN', () => {
    expect(Object.is(ok('f98000'), -0)).toBe(true);
    expect(ok('f97e00')).toBeNaN();
  });

  it('reads the largest 64-bit integers without losing digits', () => {
    expect(ok('1bffffffffffffffff')).toBe(18446744073709551615n);
    expect(ok('3bffffffffffffffff')).toBe(-18446744073709551616n);
  });

  it('keeps small 64-bit integers as numbers and reads the first unsafe one as a bigint', () => {
    expect(ok('1b001fffffffffffff')).toBe(Number.MAX_SAFE_INTEGER);
    expect(ok('1b0020000000000000')).toBe(9007199254740992n);
  });

  it('reads undefined and other simple values as undefined', () => {
    expect(ok('f7')).toBeUndefined();
    expect(ok('f0')).toBeUndefined();
    expect(ok('f820')).toBeUndefined();
    expect(ok('f8ff')).toBeUndefined();
  });
});

describe('cbor reader: RFC 8949 appendix A, strings, arrays, maps', () => {
  it('reads byte strings and text', () => {
    expect(plain(ok('40'))).toEqual({ bytes: '' });
    expect(plain(ok('4401020304'))).toEqual({ bytes: '01020304' });
    expect(ok('60')).toBe('');
    expect(ok('6161')).toBe('a');
    expect(ok('6449455446')).toBe('IETF');
    expect(ok('62225c')).toBe('"\\');
    expect(ok('62c3bc')).toBe('\u00fc');
    expect(ok('63e6b0b4')).toBe('\u6c34');
    expect(ok('64f0908591')).toBe('\u{10151}');
  });

  it('keeps a leading byte order mark in text', () => {
    expect(ok('64efbbbf61')).toBe('\ufeffa');
  });

  it('reads arrays', () => {
    expect(ok('80')).toEqual([]);
    expect(ok('83010203')).toEqual([1, 2, 3]);
    expect(ok('8301820203820405')).toEqual([1, [2, 3], [4, 5]]);
    const long = Array.from({ length: 25 }, (_, i) => i + 1);
    expect(ok('98190102030405060708090a0b0c0d0e0f101112131415161718181819')).toEqual(long);
  });

  it('reads maps with string keys as null-prototype objects', () => {
    const m = ok('a26161016162820203') as Record<string, unknown>;
    expect(Object.getPrototypeOf(m)).toBeNull();
    expect({ ...m }).toEqual({ a: 1, b: [2, 3] });
    const nested = ok('826161a161626163') as unknown[];
    expect(nested[0]).toBe('a');
    expect(Object.getPrototypeOf(nested[1])).toBeNull();
    expect({ ...(nested[1] as object) }).toEqual({ b: 'c' });
    expect(Object.keys(ok('a0') as object)).toEqual([]);
  });

  it('reads five-entry maps in order', () => {
    const m = ok('a56161614161626142616361436164614461656145') as Record<string, unknown>;
    expect(Object.keys(m)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

describe('cbor reader: indefinite lengths', () => {
  it('joins indefinite byte and text strings', () => {
    expect(plain(ok('5f42010243030405ff'))).toEqual({ bytes: '0102030405' });
    expect(ok('7f657374726561646d696e67ff')).toBe('streaming');
    expect(ok('5fff') instanceof Uint8Array).toBe(true);
    expect(ok('7fff')).toBe('');
  });

  it('reads indefinite arrays and maps, alone and mixed with definite ones', () => {
    expect(ok('9fff')).toEqual([]);
    expect(ok('9f018202039f0405ffff')).toEqual([1, [2, 3], [4, 5]]);
    expect(ok('9f01820203820405ff')).toEqual([1, [2, 3], [4, 5]]);
    expect(ok('83018202039f0405ff')).toEqual([1, [2, 3], [4, 5]]);
    expect(ok('83019f0203ff820405')).toEqual([1, [2, 3], [4, 5]]);
    expect({ ...(ok('bf61610161629f0203ffff') as object) }).toEqual({ a: 1, b: [2, 3] });
    const m = ok('826161bf61626163ff') as unknown[];
    expect({ ...(m[1] as object) }).toEqual({ b: 'c' });
    expect({ ...(ok('bf6346756ef563416d7421ff') as object) }).toEqual({ Fun: true, Amt: -2 });
  });

  it('reads a 25-item indefinite array', () => {
    expect(ok('9f0102030405060708090a0b0c0d0e0f101112131415161718181819ff')).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });

  it('rejects malformed indefinite forms', () => {
    expect(bad('5f4101')).toMatch(/./); // chunk then end of data, no break
    expect(bad('9f01')).toMatch(/./); // no break
    expect(bad('bf616101')).toMatch(/./);
    expect(bad('ff')).toMatch(/break/i); // a lone break
    expect(bad('1f')).toMatch(/./); // indefinite unsigned integer
    expect(bad('3f')).toMatch(/./);
    expect(bad('df00')).toMatch(/./); // indefinite tag
    expect(bad('5f6161ff')).toMatch(/./); // a text chunk inside a byte string
    expect(bad('7f4161ff')).toMatch(/./); // a byte chunk inside a text string
    expect(bad('5f5f40ffff')).toMatch(/./); // a nested indefinite chunk
    expect(bad('bf6161ff')).toMatch(/./); // break where a map value is due
    expect(bad('83019fff')).toMatch(/./); // a definite array cut short by nothing: needs 3 items
    expect(bad('81ff')).toMatch(/break/i); // a break inside a definite array
    expect(bad('a1ffff')).toMatch(/break/i);
    expect(bad('c1ff')).toMatch(/break/i); // break right after a tag
    expect(bad('9fc1ff')).toMatch(/break/i);
  });
});

describe('cbor reader: tags are skipped', () => {
  it('returns the tagged value itself', () => {
    expect(ok('c074323031332d30332d32315432303a30343a30305a')).toBe('2013-03-21T20:04:00Z');
    expect(ok('c11a514b67b0')).toBe(1363896240);
    expect(plain(ok('d74401020304'))).toEqual({ bytes: '01020304' });
    expect(ok('d82076687474703a2f2f7777772e6578616d706c652e636f6d')).toBe('http://www.example.com');
  });

  it('skips a bignum tag and returns its bytes', () => {
    expect(plain(ok('c249010000000000000000'))).toEqual({ bytes: '010000000000000000' });
  });

  it('skips stacked tags, a tag on a container and a tag on a map key', () => {
    expect(ok('c1c2c303')).toBe(3);
    expect(ok('c28301c102c303')).toEqual([1, 2, 3]);
    expect({ ...(ok('a1c1616101') as object) }).toEqual({ a: 1 });
  });

  it('rejects a tag with nothing after it', () => {
    expect(bad('c1')).toMatch(/./);
    expect(bad('d8')).toMatch(/./);
  });

  it('counts every tag against the element budget', () => {
    const chain = concat(new Uint8Array(1_000_000).fill(0xc1), Uint8Array.of(0));
    const r = decodeCbor(chain);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/element/i);
  });
});

describe('cbor reader: malformed input', () => {
  it.each([
    ['empty input', ''],
    ['reserved additional information 28', '1c'],
    ['reserved additional information 29', '3d'],
    ['reserved additional information 30', '5e'],
    ['a truncated integer', '1a0000'],
    ['a truncated float', 'fb3ff1'],
    ['a truncated half float', 'f93c'],
    ['a text string cut short', '6461'],
    ['a byte string cut short', '4401'],
    ['an array cut short', '8301'],
    ['a map cut short', 'a2616101'],
    ['a two-byte simple value below 32 (f800)', 'f800'],
    ['a two-byte simple value below 32 (f81f)', 'f81f'],
    ['reserved additional information 28 on a simple value', 'fc'],
    ['reserved additional information 28 on text', '7c'],
    ['reserved additional information 28 on an array', '9c'],
    ['reserved additional information 28 on a map', 'bc'],
    ['reserved additional information 28 on a tag', 'dc00'],
    ['a map with a key and no value', 'a16161'],
    ['a simple value with its byte missing', 'f8'],
    ['invalid UTF-8 in text', '62c328'],
  ])('rejects %s', (_name, hex) => {
    expect(bad(hex)).toBeTruthy();
  });

  it('rejects bytes after the one item', () => {
    expect(bad('0000')).toMatch(/trailing/i);
    expect(bad('80ff')).toMatch(/trailing/i);
  });

  it('rejects every proper prefix of a well-formed item and accepts the whole', () => {
    const doc = cborEncode({
      actions: [{ action: 'c2pa.created', digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia', parameters: [1, -5, 70000, 5_000_000_000, 1.5, true, null, Uint8Array.of(1, 2, 3)] }],
      n: 'x'.repeat(300),
    });
    expect(decodeCbor(doc).ok).toBe(true);
    for (let i = 0; i < doc.length; i++) expect(decodeCbor(doc.subarray(0, i)).ok, `prefix ${i}`).toBe(false);
  });
});

describe('cbor reader: declared lengths larger than the data', () => {
  it.each([
    ['a byte string of 2^64-1 bytes', '5bffffffffffffffff'],
    ['a text string of 2^64-1 bytes', '7bffffffffffffffff'],
    ['an array of 2^64-1 items', '9bffffffffffffffff'],
    ['a map of 2^64-1 pairs', 'bbffffffffffffffff'],
    ['a byte string of 4 GiB', '5b0000000100000000'],
    ['an array of 2^31 items', '9a80000000'],
    ['an array of 10 items with one present', '8a00'],
    ['a map of 5 pairs with 2 present', 'a5616100616200'],
    ['a byte string of 2^53 bytes', '5b0020000000000000'],
  ])('rejects %s without allocating it', (_n, hex) => {
    const started = Date.now();
    expect(bad(hex)).toMatch(/length|data/i);
    expect(Date.now() - started).toBeLessThan(500);
  });

  it('rejects an array declared with exactly one more item than the data holds', () => {
    expect(decodeCbor(fromHex('820001')).ok).toBe(true);
    expect(decodeCbor(fromHex('83' + '0001')).ok).toBe(false);
  });
});

describe('cbor reader: data depth', () => {
  const arrays = (n: number) => decodeCbor(nestedArrays(n));

  it('reads exactly the maximum depth and stops one level past it', () => {
    expect(MAX_DATA_DEPTH).toBe(32);
    expect(arrays(MAX_DATA_DEPTH).ok).toBe(true);
    const r = arrays(MAX_DATA_DEPTH + 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/depth/i);
  });

  it('counts the top-level item as level 1', () => {
    expect(arrays(1).ok).toBe(true);
    // A map in an array in a map is level 3: 30 more arrays reach 33.
    const wrap = (inner: Uint8Array) => concat(Uint8Array.of(0xa1, 0x61, 0x61, 0x81), inner); // {"a": [ inner ]}
    expect(decodeCbor(wrap(nestedArrays(MAX_DATA_DEPTH - 2))).ok).toBe(true);
    expect(decodeCbor(wrap(nestedArrays(MAX_DATA_DEPTH - 1))).ok).toBe(false);
  });

  it('applies the same limit to maps and indefinite containers', () => {
    const maps = (n: number) => concat(...Array.from({ length: n }, () => Uint8Array.of(0xa1, 0x61, 0x61)), Uint8Array.of(0));
    expect(decodeCbor(maps(MAX_DATA_DEPTH)).ok).toBe(true);
    expect(decodeCbor(maps(MAX_DATA_DEPTH + 1)).ok).toBe(false);
    const open = (n: number) => concat(new Uint8Array(n).fill(0x9f), Uint8Array.of(0), new Uint8Array(n).fill(0xff));
    expect(decodeCbor(open(MAX_DATA_DEPTH)).ok).toBe(true);
    expect(decodeCbor(open(MAX_DATA_DEPTH + 1)).ok).toBe(false);
  });

  it('does not count tags or scalars as levels', () => {
    const tagged = concat(...Array.from({ length: MAX_DATA_DEPTH }, () => Uint8Array.of(0xc1, 0x81)), Uint8Array.of(0));
    expect(decodeCbor(tagged).ok).toBe(true);
  });

  it('stops 100,000 nested arrays without overflowing the stack', () => {
    const r = decodeCbor(nestedArrays(100_000));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/depth/i);
  });

  it('stops 100,000 nested unterminated indefinite arrays and 100,000 nested maps', () => {
    expect(decodeCbor(new Uint8Array(100_000).fill(0x9f)).ok).toBe(false);
    expect(decodeCbor(concat(...Array.from({ length: 100_000 }, () => Uint8Array.of(0xa1, 0x61, 0x61)), Uint8Array.of(0))).ok).toBe(false);
  });
});

describe('cbor reader: element budget', () => {
  it('reads as many elements as the budget allows and no more', () => {
    const three = fromHex('83010203'); // the array and three items: 4 elements
    expect(decodeCbor(three, { maxElements: 4 }).ok).toBe(true);
    const r = decodeCbor(three, { maxElements: 3 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/element/i);
  });

  it('counts each chunk of an indefinite string and each map key and value', () => {
    expect(decodeCbor(fromHex('5f42010243030405ff'), { maxElements: 3 }).ok).toBe(true);
    expect(decodeCbor(fromHex('5f42010243030405ff'), { maxElements: 2 }).ok).toBe(false);
    expect(decodeCbor(fromHex('a161610 1'), { maxElements: 3 }).ok).toBe(true);
    expect(decodeCbor(fromHex('a1616101'), { maxElements: 2 }).ok).toBe(false);
  });

  it('has a default budget that stops a very large flat array', () => {
    const items = 300_000;
    const bytes = concat(Uint8Array.of(0x9a, 0, 0x04, 0x93, 0xe0), new Uint8Array(items)); // header says 300,000 items, each 0x00
    const r = decodeCbor(bytes);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/element/i);
  });

  it('accepts a flat array comfortably under the default budget', () => {
    const items = 50_000;
    const bytes = concat(Uint8Array.of(0x99, 0xc3, 0x50), new Uint8Array(items));
    expect(decodeCbor(bytes).ok).toBe(true);
  });
});

describe('cbor reader: map keys', () => {
  it('never lets a __proto__ key reach Object.prototype', () => {
    const doc = cborEncode(JSON.parse('{"__proto__":{"polluted":true},"ok":1,"inner":{"__proto__":{"deep":true},"x":2}}'));
    const r = decodeCbor(doc);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const v = r.value as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).deep).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false);
    expect(Object.getPrototypeOf(v)).toBeNull();
    expect(Object.prototype.hasOwnProperty.call(v, '__proto__')).toBe(false);
    expect(v.ok).toBe(1);
    const inner = v.inner as Record<string, unknown>;
    expect(Object.getPrototypeOf(inner)).toBeNull();
    expect(Object.prototype.hasOwnProperty.call(inner, '__proto__')).toBe(false);
    expect(inner.x).toBe(2);
    expect(v.polluted).toBeUndefined();
  });

  it('does not treat a repeated __proto__ key as a duplicate', () => {
    const doc = fromHex('a2' + '695f5f70726f746f5f5f' + '01' + '695f5f70726f746f5f5f' + '02');
    expect(decodeCbor(doc).ok).toBe(true);
  });

  it('keeps keys such as constructor and toString as plain data', () => {
    const r = decodeCbor(cborEncode({ constructor: 1, toString: 2, hasOwnProperty: 3 }));
    expect(r.ok).toBe(true);
    if (r.ok) expect({ ...(r.value as object) }).toEqual({ constructor: 1, toString: 2, hasOwnProperty: 3 });
  });

  it('rejects duplicate keys, so two readers cannot disagree about which one wins', () => {
    const r = decodeCbor(fromHex('a26161016161 02'));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/duplicate/i);
    expect(decodeCbor(fromHex('bf616101616102ff')).ok).toBe(false);
  });

  it('drops entries whose key is not a text string, and keeps the rest', () => {
    expect({ ...(ok('a201020304') as object) }).toEqual({});
    expect({ ...(ok('a3010261610a41016162') as object) }).toEqual({ a: 10 }); // keys 1, "a" and h'01'
    expect({ ...(ok('a2016178616101') as object) }).toEqual({ a: 1 });
    expect({ ...(ok('a28101026161 03') as object) }).toEqual({ a: 3 }); // an array as a key
    expect({ ...(ok('a2f50161 6102') as object) }).toEqual({ a: 2 });
  });

  it('still counts a dropped key and its value against the depth limit', () => {
    const deepValue = concat(Uint8Array.of(0xa1, 0x01), nestedArrays(MAX_DATA_DEPTH));
    expect(decodeCbor(deepValue).ok).toBe(false);
  });
});

describe('cbor reader: any bytes', () => {
  it('never throws on random input and always answers ok true or false', () => {
    let seed = 0x2545f491;
    const next = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) & 0xff;
    };
    for (let n = 0; n < 3000; n++) {
      const bytes = Uint8Array.from({ length: 1 + (n % 64) }, next);
      const r = decodeCbor(bytes);
      expect(typeof r.ok).toBe('boolean');
      if (!r.ok) expect(typeof r.reason).toBe('string');
    }
  });

  it('never throws on structured garbage made of heads only', () => {
    const heads = [0x00, 0x1b, 0x3b, 0x5b, 0x5f, 0x7b, 0x7f, 0x9b, 0x9f, 0xbb, 0xbf, 0xc1, 0xdb, 0xf9, 0xfa, 0xfb, 0xff, 0x61, 0x41, 0x81, 0xa1];
    for (const a of heads) for (const b of heads) for (const c of heads) expect(() => decodeCbor(Uint8Array.of(a, b, c, 0, 0, 0, 0, 0, 0, 0, 0, 0))).not.toThrow();
  });

  it('works on a view into a larger buffer', () => {
    const big = concat(Uint8Array.of(9, 9), fromHex('83010203'), Uint8Array.of(9));
    expect(decodeCbor(big.subarray(2, 6))).toEqual({ ok: true, value: [1, 2, 3] });
  });
});
