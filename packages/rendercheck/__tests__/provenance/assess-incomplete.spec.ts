/** Task 9.4: a container error after a signal keeps what was read; with nothing read the file is invalid. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, type ProvenanceReport } from '../../src/provenance';
import { MAX_CHUNKS } from '../../src/provenance/limits';
import { allFixtures } from './fixtures';
import { DAMAGED_DEFLATE, chunk, idat, ihdr, itxtChunk, png, simplePng, textChunk, ztxtRaw } from './builders/png';
import { concat } from './builders/bytes';
import { comfyPrompt } from './builders/generators';
import { appendAfterEnd, baseJpeg, insertAfterApp0, listSegments, mpfSegment, xmpSegment } from './builders/jpeg';
import { jpegWithManifest, manifest, manifestStore } from './builders/jumbf';
import { iptc, xmpPacket } from './builders/xmp';

const ALL = allFixtures();

const run = (name: string): ProvenanceReport => {
  const f = ALL.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return checkProvenance(f.bytes);
};
const CAMERA = iptc('digitalCapture');
const prompt = textChunk('prompt', comfyPrompt());

describe('assess: incomplete scans', () => {
  it('ai-image-provenance: PNG without an end chunk', () => {
    const r = run('png-no-iend-claim');
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.warnings).toContain('scan_incomplete');
    expect(r.signals).toHaveLength(1);
    expect(r.reason).toBeUndefined();
  });

  it('ai-image-provenance: Truncated after a claim', () => {
    const r = run('png-truncated-after-claim');
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.signals).toHaveLength(1);
  });

  it('ai-image-provenance: Truncated after a non-claim', () => {
    const r = run('jpeg-truncated-mid-segment');
    expect(r.outcome).toBe('metadata_without_ai_claim');
    expect(r.warnings).toContain('scan_incomplete');
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].ai_claim).toBe(false);
  });

  it('ai-image-provenance: Truncated after an unreadable signal only', () => {
    const r = run('png-truncated-after-unreadable');
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toContain('malformed container');
    expect(r.signals).toEqual([]);
    expect(r.warnings).not.toContain('scan_incomplete');
    // What was found stays visible: the damaged chunk is still listed.
    expect(r.unreadable_signals.map((u) => u.kind)).toEqual(['png-text']);
  });

  it('ai-image-provenance: Corrupt container', () => {
    const r = run('bad-chunk-length');
    expect(r.outcome).toBe('invalid');
    expect(r.reason).toContain('malformed container');
    expect(r.warnings).toEqual([]);
  });

  it('ai-image-provenance: Exactly at the chunk limit', () => {
    const r = run('many-chunks-10000');
    expect(r.outcome).toBe('no_provenance_found');
    expect(r.warnings).toEqual([]);
  });

  it('ai-image-provenance: Too many chunks', () => {
    const r = run('many-chunks');
    expect(r.outcome).toBe('no_provenance_found');
    expect(r.warnings).toEqual(['scan_incomplete']);
  });

  it('keeps a signal read before the chunk limit and adds scan_incomplete once', () => {
    const filler = Array.from({ length: MAX_CHUNKS + 5 }, (_, i) => textChunk('note', `n${i}`));
    const r = checkProvenance(simplePng({ before: [prompt, ...filler] }));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.warnings).toEqual(['scan_incomplete']);
  });

  it('does not read a claim that sits after the chunk limit', () => {
    const filler = Array.from({ length: MAX_CHUNKS }, (_, i) => textChunk('note', `n${i}`));
    const r = checkProvenance(simplePng({ before: [...filler, prompt] }));
    expect(r.outcome).toBe('no_provenance_found');
    expect(r.warnings).toEqual(['scan_incomplete']);
  });

  it('gives invalid, not a report with signals, when a PNG is cut before any signal', () => {
    const r = checkProvenance(concat(png([ihdr()]), idat().subarray(0, 5)));
    expect(r.outcome).toBe('invalid');
    expect(r.signals).toEqual([]);
  });

  it('adds scan_incomplete only once when a PNG with a claim has more than one problem', () => {
    const r = checkProvenance(concat(png([ihdr(), prompt, ztxtRaw('x', DAMAGED_DEFLATE)]), idat().subarray(0, 3)));
    expect(r.warnings).toEqual(['scan_incomplete']);
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.unreadable_signals).toHaveLength(1);
  });

  it('keeps a PNG XMP non-claim read before a cut', () => {
    const bytes = concat(png([ihdr(), itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: CAMERA }))]), idat().subarray(0, 3));
    const r = checkProvenance(bytes);
    expect(r.outcome).toBe('metadata_without_ai_claim');
    expect(r.warnings).toEqual(['scan_incomplete']);
  });

  it('gives invalid for a JPEG cut before any signal, and keeps a JPEG claim read before the cut', () => {
    const cutEarly = baseJpeg().subarray(0, 30);
    const e = checkProvenance(cutEarly);
    expect(e.outcome).toBe('invalid');
    expect(e.reason).toContain('malformed container');

    const withClaim = insertAfterApp0(baseJpeg(), [xmpSegment(xmpPacket({ value: iptc('trainedAlgorithmicMedia') }))]);
    const segs = listSegments(withClaim).segments;
    const after = segs[segs.length - 1];
    const r = checkProvenance(withClaim.subarray(0, after.offset + 6));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.warnings).toContain('scan_incomplete');
  });

  it('lists warnings in a fixed order whatever order they arose in', () => {
    // Trailing data after IEND comes from the walker; scan_incomplete from the chunk limit on a JPEG with a late EOI.
    const a = checkProvenance(simplePng({ before: [prompt], trailing: textChunk('x', 'y') }));
    expect(a.warnings).toEqual(['trailing_data']);
    const filler = Array.from({ length: MAX_CHUNKS + 2 }, (_, i) => textChunk('note', `n${i}`));
    const b = checkProvenance(simplePng({ before: filler, trailing: textChunk('x', 'y') }));
    expect(b.warnings).toEqual(['scan_incomplete']); // the walker stops before IEND, so trailing bytes are never reached
  });

  it('lists every warning at once in the one fixed order', () => {
    // A JPEG with a multi-picture segment, a remote reference, a manifest with an earlier ingredient
    // manifest, and bytes after the end of the image.
    const ingredient = manifestStore(manifest({ urn: 'urn:c2pa:ingredient', actions: [{ digitalSourceType: iptc('trainedAlgorithmicMedia') }] }), manifest({ urn: 'urn:c2pa:active', actions: [{ digitalSourceType: CAMERA }] }));
    const withManifest = jpegWithManifest(ingredient);
    const base = insertAfterApp0(withManifest, [mpfSegment(), xmpSegment(xmpPacket({ provenanceRef: 'https://example.com/m.c2pa' }))]);
    const r = checkProvenance(appendAfterEnd(base, textChunk('x', 'y')));
    expect(r.warnings).toEqual(['trailing_data', 'embedded_image_not_scanned', 'ingredients_not_scanned', 'Remote manifest referenced, not fetched.']);
  });

  it('puts scan_incomplete first among the warnings', () => {
    const ingredient = manifestStore(manifest({ urn: 'urn:c2pa:a', actions: [{}] }), manifest({ urn: 'urn:c2pa:b', actions: [{}] }));
    const filler = Array.from({ length: MAX_CHUNKS + 2 }, (_, i) => textChunk('note', `n${i}`));
    const r = checkProvenance(simplePng({ before: [chunk('caBX', ingredient), itxtChunk('XML:com.adobe.xmp', xmpPacket({ provenanceRef: 'https://example.com/m.c2pa' })), ...filler] }));
    expect(r.warnings).toEqual(['scan_incomplete', 'ingredients_not_scanned', 'Remote manifest referenced, not fetched.']);
  });
});
