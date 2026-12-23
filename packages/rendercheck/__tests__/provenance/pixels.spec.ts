/**
 * Task 9.6: pixel independence. The report is a function of the metadata only, so two files that
 * differ in image data alone give byte-identical reports. Pairs are built here with the builders,
 * and the whole fixture corpus is run again with its image data replaced.
 */
import { describe, expect, it } from 'vitest';
import * as jpegjs from 'jpeg-js';
import zlib from 'node:zlib';
import { checkProvenance } from '../../src/provenance';
import { allFixtures } from './fixtures';
import { a1111Parameters, comfyPrompt } from './builders/generators';
import { concat, equal, readU16, readU32 } from './builders/bytes';
import { baseJpeg, exifSegment, insertAfterApp0, listSegments, segment, xmpSegment } from './builders/jpeg';
import { jpegWithManifest, manifest, manifestStore } from './builders/jumbf';
import { chunk, ihdr, iend, itxtChunk, png, simplePng, textChunk, ztxtChunk } from './builders/png';
import { iptc, xmpPacket } from './builders/xmp';

const report = (bytes: Uint8Array): string => JSON.stringify(checkProvenance(bytes));

/** A deterministic noise generator, so image data can be made large and unlike the base image. */
function noise(n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n);
  let a = seed >>> 0;
  for (let i = 0; i < n; i++) {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    out[i] = a >>> 24;
  }
  return out;
}

/** A PNG image-data chunk holding a valid zlib stream for `width` by `height` RGB pixels. */
function idatFor(width: number, height: number, seed: number): Uint8Array {
  const rows: number[] = [];
  const px = noise(width * height * 3, seed);
  for (let y = 0; y < height; y++) rows.push(0, ...px.subarray(y * width * 3, (y + 1) * width * 3));
  return chunk('IDAT', Uint8Array.from(zlib.deflateSync(Buffer.from(rows))));
}

const TRAINED = iptc('trainedAlgorithmicMedia');

describe('pixel independence', () => {
  it('ai-image-provenance: Same signals, different pixels', () => {
    const metadataSets: Array<[string, Uint8Array[], string]> = [
      ['no metadata', [], 'no_provenance_found'],
      ['ComfyUI prompt', [textChunk('prompt', comfyPrompt())], 'ai_claim_in_metadata'],
      ['A1111 parameters', [textChunk('parameters', a1111Parameters())], 'ai_claim_in_metadata'],
      ['compressed text', [ztxtChunk('prompt', comfyPrompt()), itxtChunk('workflow', comfyPrompt(), true)], 'ai_claim_in_metadata'],
      ['XMP in iTXt', [itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: TRAINED }))], 'ai_claim_in_metadata'],
      ['non-claim text', [textChunk('Comment', 'hello'), textChunk('parameters', 'hello')], 'no_provenance_found'],
      ['manifest', [chunk('caBX', manifestStore(manifest({ actions: [{ digitalSourceType: TRAINED }] })))], 'ai_claim_in_metadata'],
      ['camera manifest', [chunk('caBX', manifestStore(manifest({ actions: [{ digitalSourceType: iptc('digitalCapture') }] })))], 'metadata_without_ai_claim'],
      ['damaged text', [chunk('zTXt', Uint8Array.of(0x70, 0, 0, 0x78, 0x9c, 0xff, 0xff))], 'no_provenance_found'],
    ];
    const images: Array<[string, Uint8Array[]]> = [
      ['red 1x1', [ihdr(), idatFor(1, 1, 1)]],
      ['noise 1x1', [ihdr(), idatFor(1, 1, 99)]],
      ['noise 64x48', [ihdr(64, 48), idatFor(64, 48, 7)]],
      ['noise 200x200 in two IDAT chunks', [ihdr(200, 200), idatFor(200, 200, 5), idatFor(200, 200, 6)]],
      ['empty image data', [ihdr(), chunk('IDAT')]],
    ];
    let compared = 0;
    for (const [label, meta, outcome] of metadataSets) {
      // The metadata chunks sit between the header and the image data, as in the fixtures.
      const build = ([header, ...data]: Uint8Array[]) => png([header, ...meta, ...data, iend()]);
      const first = build(images[0][1]);
      expect(JSON.parse(report(first)).outcome, label).toBe(outcome);
      for (const [imageLabel, image] of images.slice(1)) {
        const other = build(image);
        expect(equal(first, other), `${label} / ${imageLabel}: the files differ`).toBe(false);
        expect(report(other), `${label} / ${imageLabel}`).toBe(report(first));
        compared++;
      }
      // Image data after the metadata is also image data.
      const late = png([ihdr(), ...images[0][1].slice(1), ...meta, iend()]);
      expect(report(late), `${label} / metadata after the image`).toBe(report(first));
    }
    expect(compared).toBe(metadataSets.length * (images.length - 1));

    // JPEG: the same metadata segments in front of different baseline images.
    const jpegImage = (width: number, height: number, seed: number, quality = 90): Uint8Array =>
      Uint8Array.from(jpegjs.encode({ data: Buffer.from(noise(width * height * 4, seed)), width, height }, quality).data);
    const manifestSegments = listSegments(jpegWithManifest(manifestStore(manifest({ actions: [{ digitalSourceType: TRAINED }] })))).segments.filter((s) => s.marker === 0xeb);
    expect(manifestSegments.length).toBeGreaterThan(0);
    const jpegSets: Array<[string, Uint8Array[], string]> = [
      ['no metadata', [], 'no_provenance_found'],
      ['XMP claim', [xmpSegment(xmpPacket({ value: TRAINED }))], 'ai_claim_in_metadata'],
      ['XMP camera', [xmpSegment(xmpPacket({ value: iptc('digitalCapture') }))], 'metadata_without_ai_claim'],
      ['manifest claim', manifestSegments.map((s) => segment(s.marker, s.data)), 'ai_claim_in_metadata'],
      ['EXIF text only', [exifSegment(a1111Parameters())], 'no_provenance_found'],
    ];
    const jpegImages: Array<[string, Uint8Array]> = [
      ['grey 8x8', baseJpeg(200)],
      ['dark 8x8', baseJpeg(10)],
      ['noise 8x8', jpegImage(8, 8, 3)],
      ['noise 40x30', jpegImage(40, 30, 4)],
      ['noise 130x130 low quality', jpegImage(130, 130, 5, 20)],
    ];
    for (const [label, segments, outcome] of jpegSets) {
      const reports = jpegImages.map(([, image]) => report(insertAfterApp0(image, segments)));
      expect(JSON.parse(reports[0]).outcome, label).toBe(outcome);
      jpegImages.forEach(([imageLabel], i) => expect(reports[i], `${label} / ${imageLabel}`).toBe(reports[0]));
      // The images really differ.
      expect(new Set(jpegImages.map(([, image]) => Buffer.from(image).toString('hex'))).size).toBe(jpegImages.length);
    }
  });

  it('ai-image-provenance: Image data replaced', () => {
    const replacementIdat = chunk('IDAT', Uint8Array.from(zlib.deflateSync(Buffer.from([0, 12, 34, 56]))));
    const donorScan = entropyRange(baseJpeg(30));
    expect(donorScan).toBeDefined();
    const donor = baseJpeg(30).subarray(donorScan!.start, donorScan!.end);

    let pngs = 0;
    let jpegs = 0;
    let skipped = 0;
    for (const f of allFixtures()) {
      if (f.bytes.length > 4_000_000) {
        skipped++;
        continue;
      }
      const replaced = f.bytes[0] === 0x89 ? replacePngImageData(f.bytes, replacementIdat) : replaceJpegImageData(f.bytes, donor);
      if (!replaced) {
        skipped++;
        continue;
      }
      expect(equal(replaced, f.bytes), `${f.name}: the image data really changed`).toBe(false);
      expect(report(replaced), f.name).toBe(report(f.bytes));
      if (f.bytes[0] === 0x89) pngs++;
      else jpegs++;
    }
    // Guard against the loop quietly skipping everything.
    expect(pngs).toBeGreaterThanOrEqual(38);
    expect(jpegs).toBeGreaterThanOrEqual(45);
    expect(skipped).toBeLessThanOrEqual(10);
  });

  it('does not let the pixel values of a claim-bearing file change which signals are reported', () => {
    // A file whose image data is made of text that looks like metadata still reports no signal from it.
    const decoy = `{"3":{"class_type":"KSampler","inputs":{}}} Steps: 20, Sampler: Euler ${TRAINED}`;
    const decoyImage = chunk('IDAT', new TextEncoder().encode(decoy));
    const plain = simplePng();
    const withDecoy = png([ihdr(), decoyImage, iend()]);
    expect(report(withDecoy)).toBe(report(plain));
    const decoyJpeg = insertAfterApp0(baseJpeg(), []);
    const scan = entropyRange(decoyJpeg)!;
    const stuffed = concat(decoyJpeg.subarray(0, scan.start), new TextEncoder().encode(decoy), decoyJpeg.subarray(scan.end));
    expect(report(stuffed)).toBe(report(decoyJpeg));
  });
});

/** Replaces every complete IDAT chunk before the first IEND; undefined when there is none. */
function replacePngImageData(bytes: Uint8Array, replacement: Uint8Array): Uint8Array | undefined {
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let at = 8;
  let changed = false;
  while (at + 12 <= bytes.length) {
    const length = readU32(bytes, at);
    if (at + 12 + length > bytes.length) break;
    const type = Buffer.from(bytes.subarray(at + 4, at + 8)).toString('latin1');
    const whole = bytes.subarray(at, at + 12 + length);
    if (type === 'IDAT') {
      parts.push(replacement);
      changed = true;
    } else {
      parts.push(whole);
    }
    at += 12 + length;
    if (type === 'IEND') break;
  }
  if (!changed) return undefined;
  parts.push(bytes.subarray(at));
  return concat(...parts);
}

/** The entropy-coded bytes after the scan header, up to the next real marker. */
function entropyRange(bytes: Uint8Array): { start: number; end: number } | undefined {
  const read = listSegments(bytes);
  const sos = read.segments.find((s) => s.marker === 0xda);
  if (!sos) return undefined;
  const start = sos.offset + 2 + readU16(bytes, sos.offset + 2);
  let end = start;
  while (end < bytes.length) {
    if (bytes[end] === 0xff && bytes[end + 1] !== 0x00 && !(bytes[end + 1] >= 0xd0 && bytes[end + 1] <= 0xd7)) break;
    end += bytes[end] === 0xff ? 2 : 1;
  }
  return { start, end };
}

/** Swaps the scan data of a JPEG for the scan data of another image; undefined when the file has no scan. */
function replaceJpegImageData(bytes: Uint8Array, donor: Uint8Array): Uint8Array | undefined {
  const range = entropyRange(bytes);
  if (!range || range.end === range.start || range.end >= bytes.length) return undefined;
  // Only files whose image ends with a marker where the scan stops: that marker stays.
  return concat(bytes.subarray(0, range.start), donor, bytes.subarray(range.end));
}
