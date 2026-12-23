/** Task 5.3 of the add-ai-image-provenance change: the JPEG walker. */
import { describe, expect, it } from 'vitest';
import { walkJpeg } from '../../src/provenance/container';
import { MAX_CHUNKS } from '../../src/provenance/limits';
import { ascii, concat, u16, u32 } from './builders/bytes';
import { baseJpeg, insertAfterApp0, mpfSegment, segment, xmpSegment, XMP_HEADER } from './builders/jpeg';
import { allFixtures } from './fixtures';

const fixture = (name: string): Uint8Array => {
  const f = allFixtures().find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f.bytes;
};
const B = (...n: number[]): Uint8Array => Uint8Array.from(n);
const SOI = B(0xff, 0xd8);
const EOI = B(0xff, 0xd9);
const SOS = segment(0xda, B(1, 1, 0, 0, 63, 0));
const app = (n: number, bytes = 4): Uint8Array => segment(0xe0 + n, new Uint8Array(bytes));
/** A minimal JPEG: SOI, the given parts, EOI. */
const jpg = (...parts: Uint8Array[]): Uint8Array => concat(SOI, ...parts, EOI);
const xmpOf = (s: string): Uint8Array => xmpSegment(s);
const jumbf = (instance: number, sequence: number, body: Uint8Array): Uint8Array => segment(0xeb, concat(ascii('JP'), u16(instance), u32(sequence), body));
const dataText = (d: Uint8Array): string => Buffer.from(d).toString('latin1');

describe('walkJpeg: segments', () => {
  it('returns XMP packets after the header, in file order', () => {
    const r = walkJpeg(jpg(xmpOf('<a/>'), app(1), xmpOf('<b/>')));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
    expect(r.items.map((i) => i.kind)).toEqual(['xmp', 'xmp']);
    expect(r.items.map((i) => dataText(i.data))).toEqual(['<a/>', '<b/>']);
  });

  it('only an APP1 with the exact XMP header is XMP', () => {
    const other = segment(0xe1, concat(ascii('Exif\0\0'), ascii('<a/>')));
    const wrongMarker = segment(0xe2, concat(ascii(XMP_HEADER), ascii('<a/>')));
    const noNul = segment(0xe1, ascii('http://ns.adobe.com/xap/1.0/<a/>'));
    const extension = segment(0xe1, concat(ascii('http://ns.adobe.com/xmp/extension/\0'), ascii('<a/>')));
    expect(walkJpeg(jpg(other, wrongMarker, noNul, extension)).items).toEqual([]);
  });

  it('accepts an XMP segment with an empty packet', () => {
    const r = walkJpeg(jpg(segment(0xe1, ascii(XMP_HEADER))));
    expect(r.items).toHaveLength(1);
    expect(r.items[0].data.length).toBe(0);
  });

  it('returns APP11 fragments with instance, sequence and unstripped box data', () => {
    const body = concat(u32(20), ascii('jumb'), ascii('0123456789AB'));
    const r = walkJpeg(jpg(jumbf(0x1234, 7, body), jumbf(0x1234, 8, B(9, 9))));
    expect(r.items).toHaveLength(2);
    const first = r.items[0];
    expect(first.kind).toBe('jumbf');
    if (first.kind !== 'jumbf') throw new Error('unreachable');
    expect(first.instance).toBe(0x1234);
    expect(first.sequence).toBe(7);
    expect(Array.from(first.data)).toEqual(Array.from(body));
    const second = r.items[1];
    expect(second.kind === 'jumbf' && second.sequence).toBe(8);
  });

  it('reads a sequence number with the high bit set', () => {
    const r = walkJpeg(jpg(jumbf(1, 0xfffffff0, B(1))));
    expect(r.items[0].kind === 'jumbf' && r.items[0].sequence).toBe(0xfffffff0);
  });

  it('ignores APP11 without the JP prefix or with too little payload', () => {
    const notJp = segment(0xeb, concat(ascii('XX'), u16(1), u32(1), B(1)));
    const short = segment(0xeb, concat(ascii('JP'), u16(1), B(0, 0, 0)));
    const halfJp1 = segment(0xeb, concat(ascii('JQ'), u16(1), u32(1), B(1)));
    const halfJp2 = segment(0xeb, concat(ascii('QP'), u16(1), u32(1), B(1)));
    expect(walkJpeg(jpg(notJp, short, halfJp1, halfJp2)).items).toEqual([]);
    const exact = segment(0xeb, concat(ascii('JP'), u16(1), u32(1)));
    const r = walkJpeg(jpg(exact));
    expect(r.items).toHaveLength(1);
    expect(r.items[0].data.length).toBe(0);
  });

  it('keeps XMP and JUMBF items in one list in file order', () => {
    const r = walkJpeg(jpg(xmpOf('x'), jumbf(1, 1, B(1)), xmpOf('y')));
    expect(r.items.map((i) => i.kind)).toEqual(['xmp', 'jumbf', 'xmp']);
  });

  it('walks a real JPEG with inserted segments', () => {
    const r = walkJpeg(insertAfterApp0(baseJpeg(), [xmpOf('<p/>')]));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
    expect(r.items).toHaveLength(1);
  });

  it('accepts a zero length payload, a segment length of exactly 2', () => {
    const r = walkJpeg(jpg(segment(0xe5, new Uint8Array(0)), xmpOf('x')));
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(1);
  });

  it('rejects a segment length of 0 or 1', () => {
    for (const len of [0, 1]) {
      const r = walkJpeg(concat(SOI, xmpOf('before'), B(0xff, 0xe3), u16(len), B(0, 0, 0, 0), EOI));
      expect(r.error, `length ${len}`).toMatch(/^malformed container: segment length is smaller than its own size/);
      expect(r.items).toHaveLength(1);
    }
  });
});

describe('walkJpeg: markers without a length', () => {
  it('skips TEM, restart markers and FF01 between segments', () => {
    const r = walkJpeg(concat(SOI, B(0xff, 0x01), B(0xff, 0xd0), B(0xff, 0xd7), xmpOf('x'), B(0xff, 0x01), EOI));
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(1);
  });

  it('does not read a length after them', () => {
    // If a length were read after TEM, the next two bytes would be taken as one.
    const r = walkJpeg(concat(SOI, B(0xff, 0x01), B(0xff, 0xd9)));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
  });

  it('a second SOI is skipped like a marker without a length', () => {
    const r = walkJpeg(concat(SOI, SOI, xmpOf('x'), EOI));
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(1);
  });

  it('skips fill bytes before a marker', () => {
    const r = walkJpeg(concat(SOI, B(0xff, 0xff, 0xff), xmpOf('x'), B(0xff, 0xff), EOI));
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(1);
  });

  it('a stray byte that is not a marker is an error', () => {
    const r = walkJpeg(concat(SOI, xmpOf('x'), B(0x12, 0x34), EOI));
    expect(r.error).toMatch(/^malformed container/);
    expect(r.items).toHaveLength(1);
  });

  it('FF00 outside scan data is an error', () => {
    expect(walkJpeg(concat(SOI, B(0xff, 0x00), EOI)).error).toMatch(/expected a marker/);
  });
});

describe('walkJpeg: entropy-coded data', () => {
  const scan = (data: Uint8Array, ...after: Uint8Array[]): Uint8Array => concat(SOI, xmpOf('before'), SOS, data, ...after, EOI);

  it('skips stuffed FF00 bytes', () => {
    const r = walkJpeg(scan(B(1, 0xff, 0x00, 2, 0xff, 0x00, 0xff, 0x00)));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
  });

  it('skips restart markers RST0 to RST7 inside scan data', () => {
    for (let m = 0xd0; m <= 0xd7; m++) {
      const r = walkJpeg(scan(B(1, 2, 0xff, m, 3, 4), xmpOf('late')));
      expect(r.error, `RST ${m.toString(16)}`).toBeUndefined();
      expect(r.items.map((i) => dataText(i.data)), `RST ${m.toString(16)}`).toEqual(['before', 'late']);
    }
  });

  it('FFD8 and FFD9 are not restart markers: they end the scan', () => {
    // FFD8 (SOI) ends the scan and is then a marker without a length; the EOI after it ends the file.
    const r = walkJpeg(concat(SOI, SOS, B(1, 0xff, 0xd8), xmpOf('late'), EOI));
    expect(r.items).toHaveLength(1);
    expect(r.error).toBeUndefined();
    const r2 = walkJpeg(concat(SOI, SOS, B(1, 2, 0xff, 0xd9), B(5, 5)));
    expect(r2.warnings).toEqual(['trailing_data']);
  });

  it('FFD8 inside scan data ends the scan, so a stray byte after it is an error', () => {
    expect(walkJpeg(concat(SOI, SOS, B(1, 0xff, 0xd8, 0x12), EOI)).error).toMatch(/expected a marker/);
  });

  it('FFCF and FFDA-like markers end the scan', () => {
    const r = walkJpeg(concat(SOI, SOS, B(1, 0xff, 0xcf), B(0xff, 0xd9)));
    // FFCF is SOF15 with a length: 0xFFD9 is read as its length, which runs past the end.
    expect(r.error).toMatch(/runs past/);
  });

  it('an FFD9-looking pattern after a stuffed FF00 is not an end of image', () => {
    // Bytes FF 00 D9 are a stuffed byte then data, not EOI.
    const r = walkJpeg(scan(B(0xff, 0x00, 0xd9, 0xff, 0x00, 0xd9), xmpOf('late')));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
    expect(r.items).toHaveLength(2);
  });

  it('a second EOI-like pattern inside scan data does not end the file or give trailing data', () => {
    const r = walkJpeg(scan(B(0x10, 0xff, 0x00, 0xd9, 0x20, 0xff, 0x00, 0xd9), xmpOf('late')));
    expect(r.warnings).toEqual([]);
    expect(r.items.map((i) => dataText(i.data))).toEqual(['before', 'late']);
  });

  it('a real EOI ends the image and the bytes after it are trailing data, not read', () => {
    const r = walkJpeg(concat(scan(B(1, 2, 3)), xmpOf('hidden'), EOI));
    expect(r.warnings).toEqual(['trailing_data']);
    expect(r.items).toHaveLength(1);
    expect(r.error).toBeUndefined();
  });

  it('0xFFFF fill bytes before a marker after scan data are skipped', () => {
    const r = walkJpeg(scan(B(1, 2, 0xff, 0xff, 0xff), xmpOf('late')));
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(2);
  });

  it('0xFFFF then a restart marker is still a restart marker', () => {
    const r = walkJpeg(scan(B(1, 0xff, 0xff, 0xd3, 2), xmpOf('late')));
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(2);
  });

  it('0xFFFF then 00 is stuffing after a fill byte', () => {
    const r = walkJpeg(scan(B(1, 0xff, 0xff, 0x00, 2), xmpOf('late')));
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(2);
  });

  it('a second scan after another segment is walked too', () => {
    const r = walkJpeg(concat(SOI, SOS, B(1, 0xff, 0x00), app(2), xmpOf('mid'), SOS, B(3, 0xff, 0xd0, 4), xmpOf('end'), EOI));
    expect(r.error).toBeUndefined();
    expect(r.items.map((i) => dataText(i.data))).toEqual(['mid', 'end']);
  });

  it('scan data that ends in a lone FF is an error', () => {
    const r = walkJpeg(concat(SOI, SOS, B(1, 2, 0xff)));
    expect(r.error).toMatch(/^malformed container/);
  });

  it('scan data with no marker after it is an error', () => {
    const r = walkJpeg(concat(SOI, xmpOf('before'), SOS, B(1, 2, 3)));
    expect(r.error).toMatch(/end of image/);
    expect(r.items).toHaveLength(1);
  });

  it('scan data does not count towards the chunk limit', () => {
    const restarts = concat(...Array.from({ length: MAX_CHUNKS + 100 }, () => B(1, 0xff, 0xd0, 0xff, 0x00)));
    const r = walkJpeg(scan(restarts, xmpOf('late')));
    expect(r.warnings).toEqual([]);
    expect(r.items).toHaveLength(2);
  });

  it('a 5 MB scan finishes quickly', () => {
    const big = new Uint8Array(5_000_000).fill(0x41);
    const started = Date.now();
    expect(walkJpeg(scan(big)).error).toBeUndefined();
    expect(Date.now() - started).toBeLessThan(10_000);
  });
});

describe('walkJpeg: the end of the image and corrupt files', () => {
  it('a plain JPEG has no warnings', () => {
    const r = walkJpeg(baseJpeg());
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
  });

  it('data after the end marker gives trailing_data and is not read', () => {
    const r = walkJpeg(fixture('jpeg-after-eoi'));
    expect(r.warnings).toEqual(['trailing_data']);
    expect(r.error).toBeUndefined();
  });

  it('a JPEG that ends without EOI is an error and keeps its items', () => {
    const r = walkJpeg(concat(SOI, xmpOf('x'), app(1)));
    expect(r.error).toMatch(/end of image/);
    expect(r.items).toHaveLength(1);
  });

  it('a segment length past the end of the file is an error and keeps earlier items', () => {
    const r = walkJpeg(fixture('jpeg-truncated-mid-segment'));
    expect(r.error).toMatch(/^malformed container: segment length runs past the end of the file/);
    expect(r.items).toHaveLength(1);
    expect(r.warnings).toEqual([]);
  });

  it('a segment whose length ends exactly at the end of the file is whole, then missing EOI', () => {
    const r = walkJpeg(concat(SOI, xmpOf('x')));
    expect(r.error).toMatch(/end of image/);
    expect(r.items).toHaveLength(1);
  });

  it('a segment that is one byte short is a length error', () => {
    const s = xmpOf('x');
    const r = walkJpeg(concat(SOI, s.subarray(0, s.length - 1)));
    expect(r.error).toMatch(/runs past/);
    expect(r.items).toEqual([]);
  });

  it('a marker with no room for a length is an error', () => {
    expect(walkJpeg(concat(SOI, B(0xff, 0xe1))).error).toMatch(/runs past/);
    expect(walkJpeg(concat(SOI, B(0xff, 0xe1, 0x00))).error).toMatch(/runs past/);
  });

  it('length 0xFFFF past the end is an error', () => {
    expect(walkJpeg(concat(SOI, B(0xff, 0xe1, 0xff, 0xff), new Uint8Array(10))).error).toMatch(/runs past/);
  });

  it('rejects input that is not a JPEG', () => {
    for (const bytes of [new Uint8Array(0), B(0xff), fixture('gif'), fixture('stripped')]) {
      const r = walkJpeg(bytes);
      expect(r.error).toMatch(/^malformed container/);
      expect(r.items).toEqual([]);
    }
  });

  it('SOI alone is an error, SOI and EOI is fine', () => {
    expect(walkJpeg(SOI).error).toBeDefined();
    expect(walkJpeg(concat(SOI, EOI)).error).toBeUndefined();
  });

  it('truncated at every offset: never throws, error until the whole file is there', () => {
    const full = concat(SOI, xmpOf('one'), SOS, B(1, 0xff, 0x00, 2, 0xff, 0xd0, 3), jumbf(1, 1, B(7)), EOI);
    for (let n = 0; n <= full.length; n++) {
      const r = walkJpeg(full.subarray(0, n));
      if (n < full.length) expect(r.error, `cut at ${n}`).toBeDefined();
      else {
        expect(r.error).toBeUndefined();
        expect(r.items).toHaveLength(2);
      }
      expect(r.warnings).toEqual([]);
    }
  });

  it('truncated at every offset of a real JPEG never throws', () => {
    const full = insertAfterApp0(baseJpeg(), [xmpOf('<x/>'), mpfSegment()]);
    for (let n = 0; n < full.length; n++) {
      const r = walkJpeg(full.subarray(0, n));
      expect(r.error, `cut at ${n}`).toBeDefined();
    }
    expect(walkJpeg(full).error).toBeUndefined();
  });

  it('does not hang or throw on large random input', () => {
    let s = 987;
    const rnd = (): number => (s = (s * 1103515245 + 12345) & 0x7fffffff) >>> 8;
    const big = new Uint8Array(2_000_000);
    for (let i = 0; i < big.length; i++) big[i] = rnd() & 0xff;
    big[0] = 0xff;
    big[1] = 0xd8;
    const started = Date.now();
    const r = walkJpeg(big);
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(r.error ?? r.warnings.length).toBeTruthy();
  });
});

describe('walkJpeg: multi-picture segment', () => {
  it('ai-image-provenance: Embedded image', () => {
    const r = walkJpeg(fixture('jpeg-mpf'));
    expect(r.warnings).toEqual(['embedded_image_not_scanned']);
    expect(r.error).toBeUndefined();
  });

  it('gives the warning once for several MPF segments', () => {
    expect(walkJpeg(jpg(mpfSegment(), mpfSegment())).warnings).toEqual(['embedded_image_not_scanned']);
  });

  it('only APP2 with the MPF identifier counts', () => {
    const icc = segment(0xe2, concat(ascii('ICC_PROFILE\0'), B(1, 1)));
    const wrongMarker = segment(0xe3, concat(ascii('MPF\0'), B(1)));
    const noNul = segment(0xe2, ascii('MPF'));
    expect(walkJpeg(jpg(icc, wrongMarker, noNul)).warnings).toEqual([]);
  });

  it('is reported together with trailing data, in the order found', () => {
    const r = walkJpeg(concat(jpg(mpfSegment()), B(1, 2, 3)));
    expect(r.warnings).toEqual(['embedded_image_not_scanned', 'trailing_data']);
  });
});

describe('walkJpeg: the segment limit counts every marker', () => {
  // SOI is the signature and is not counted; every marker after it is, EOI included.
  const filler = (n: number): Uint8Array => concat(...Array.from({ length: n }, () => app(3, 0)));

  it('exactly at the limit is scanned in full with no warning', () => {
    const r = walkJpeg(concat(SOI, filler(MAX_CHUNKS - 2), xmpOf('last'), EOI));
    expect(r.warnings).toEqual([]);
    expect(r.error).toBeUndefined();
    expect(r.items).toHaveLength(1);
  });

  it('the 10,001st marker gives scan_incomplete once, without an error', () => {
    const r = walkJpeg(concat(SOI, filler(MAX_CHUNKS - 1), xmpOf('last'), xmpOf('over'), EOI));
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.error).toBeUndefined();
    expect(r.items.map((i) => dataText(i.data))).toEqual(['last']);
  });

  it('counts markers without a length', () => {
    const r = walkJpeg(concat(SOI, ...Array.from({ length: MAX_CHUNKS }, () => B(0xff, 0x01)), xmpOf('over'), EOI));
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.items).toEqual([]);
  });

  it('counts the scan header but not the data in it', () => {
    const r = walkJpeg(concat(SOI, filler(MAX_CHUNKS - 3), SOS, B(1, 2, 3), xmpOf('last'), EOI));
    expect(r.warnings).toEqual([]);
    expect(r.items).toHaveLength(1);
  });

  it('a limit warning wins over a later corrupt segment', () => {
    const r = walkJpeg(concat(SOI, filler(MAX_CHUNKS), B(0xff, 0xe1, 0xff, 0xff)));
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.error).toBeUndefined();
  });

  it('a file of exactly the limit without EOI is an error, not an incomplete scan', () => {
    const r = walkJpeg(concat(SOI, filler(MAX_CHUNKS)));
    expect(r.error).toMatch(/end of image/);
    expect(r.warnings).toEqual([]);
  });
});
