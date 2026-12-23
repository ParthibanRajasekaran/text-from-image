/** Task 9.3: signals that cannot be read are listed with a kind and a reason, and are never counted as read. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, type ProvenanceReport } from '../../src/provenance';
import { allFixtures } from './fixtures';
import { DAMAGED_DEFLATE, chunk, itxtChunk, simplePng, textChunk, ztxtRaw } from './builders/png';
import { nestedArrayValue } from './builders/cbor';
import { concat, u16, u32, ascii } from './builders/bytes';
import { a1111Parameters, comfyPrompt } from './builders/generators';
import { baseJpeg, insertAfterApp0, segment, xmpSegment } from './builders/jpeg';
import { iptc, xmpPacket } from './builders/xmp';
import { jpegWithManifest, manifest, manifestStore, nestedSuperboxes, pngWithManifest } from './builders/jumbf';

const ALL = allFixtures();

const run = (name: string): ProvenanceReport => {
  const f = ALL.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return checkProvenance(f.bytes);
};
const TRAINED = iptc('trainedAlgorithmicMedia');
const kinds = (r: ProvenanceReport): string[] => r.unreadable_signals.map((u) => u.kind);

describe('assess: unreadable signals', () => {
  it('ai-image-provenance: Decompression bomb', () => {
    const r = run('text-bomb');
    expect(r.unreadable_signals).toHaveLength(1);
    expect(r.unreadable_signals[0].kind).toBe('png-text');
    expect(r.unreadable_signals[0].reason).toContain('1 MiB');
    expect(r.signals).toEqual([]);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('ai-image-provenance: Deeply nested data', () => {
    const r = run('c2pa-data-nested-33');
    expect(kinds(r)).toEqual(['c2pa']);
    expect(r.unreadable_signals[0].reason).toBeTruthy();
    // The AI source type sat on the same action: an unreadable manifest must not leak a claim.
    expect(r.signals).toEqual([]);
    expect(r.untrusted_data).toEqual([]);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('ai-image-provenance: Deeply nested boxes', () => {
    const r = run('c2pa-boxes-nested-17');
    expect(kinds(r)).toEqual(['c2pa']);
    expect(r.unreadable_signals[0].reason).toContain('nested');
    expect(r.signals).toEqual([]);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('ai-image-provenance: Nesting at the limit', () => {
    // 16 levels of boxes (store 1, manifest 2, assertion store 3, then 13 nested superboxes) and an
    // assertion whose data is 32 levels deep (assertion map 1, actions array 2, action map 3, then 29 arrays).
    const bytes = jpegWithManifest(
      manifestStore(manifest({ actions: [{ digitalSourceType: TRAINED, parameters: nestedArrayValue(29) }], extraAssertions: [nestedSuperboxes(13)] })),
    );
    const r = checkProvenance(bytes);
    expect(r.unreadable_signals).toEqual([]);
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0]).toMatchObject({ type: 'c2pa', ai_claim: true });
    expect(r.outcome).toBe('ai_claim_in_metadata');
  });

  it('ai-image-provenance: Corrupt compressed text chunk', () => {
    const r = run('ztxt-damaged');
    expect(kinds(r)).toEqual(['png-text']);
    expect(r.unreadable_signals[0].reason).toBeTruthy();
    expect(r.signals).toEqual([]);
    // The outcome follows the remaining signals: none here, and with a claim beside it, the claim.
    expect(r.outcome).toBe('no_provenance_found');
    const beside = checkProvenance(simplePng({ before: [ztxtRaw('prompt', DAMAGED_DEFLATE), textChunk('prompt', comfyPrompt())] }));
    expect(kinds(beside)).toEqual(['png-text']);
    expect(beside.outcome).toBe('ai_claim_in_metadata');
    expect(beside.signals).toHaveLength(1);
  });

  it('ai-image-provenance: Manifest cut off inside its chunk', () => {
    const r = run('c2pa-png-overrun');
    expect(kinds(r)).toEqual(['c2pa']);
    expect(r.signals).toEqual([]);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('ai-image-provenance: Cut-off manifest beside a claim', () => {
    const r = run('c2pa-png-overrun-with-prompt');
    expect(kinds(r)).toEqual(['c2pa']);
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].type).toBe('png-text');
  });

  it('does not count an unreadable signal as a signal read when the outcome is chosen', () => {
    // A usable image with only unreadable signals is no_provenance_found, never metadata_without_ai_claim.
    for (const name of ['ztxt-damaged', 'text-bomb', 'xmp-doctype', 'xmp-entity', 'c2pa-png-overrun', 'c2pa-data-nested-33', 'c2pa-boxes-nested-17']) {
      const r = run(name);
      expect(r.signals, name).toEqual([]);
      expect(r.outcome, name).toBe('no_provenance_found');
      expect(r.unreadable_signals.length, name).toBeGreaterThan(0);
    }
  });

  it('keeps a readable non-claim signal beside an unreadable one: metadata_without_ai_claim', () => {
    const bytes = simplePng({ before: [ztxtRaw('x', DAMAGED_DEFLATE), itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: iptc('digitalCapture') }))] });
    const r = checkProvenance(bytes);
    expect(r.outcome).toBe('metadata_without_ai_claim');
    expect(kinds(r)).toEqual(['png-text']);
  });

  it('lists an unreadable XMP packet with the kind xmp, in a JPEG and in a PNG', () => {
    expect(kinds(run('xmp-doctype'))).toEqual(['xmp']);
    expect(kinds(run('xmp-entity'))).toEqual(['xmp']);
    const inPng = checkProvenance(simplePng({ before: [itxtChunk('XML:com.adobe.xmp', '<!DOCTYPE x [<!ENTITY a "b">]><x:xmpmeta xmlns:x="adobe:ns:meta/"/>')] }));
    expect(kinds(inPng)).toEqual(['xmp']);
    expect(inPng.outcome).toBe('no_provenance_found');
  });

  it('lists a manifest that cannot be joined from its APP11 fragments as one unreadable c2pa signal', () => {
    // Only fragment number 2 of its instance is present: the sequence has a gap.
    const store = manifestStore(manifest({ actions: [{ digitalSourceType: TRAINED }] }));
    const lone = segment(0xeb, concat(ascii('JP'), u16(7), u32(2), store.subarray(0, 8), store.subarray(8)));
    const r = checkProvenance(insertAfterApp0(baseJpeg(), [lone]));
    expect(kinds(r)).toEqual(['c2pa']);
    expect(r.signals).toEqual([]);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('lists a PNG caBX chunk that is not a manifest store as unreadable, with no claim', () => {
    const r = checkProvenance(simplePng({ before: [chunk('caBX', new Uint8Array([1, 2, 3]))] }));
    expect(kinds(r)).toEqual(['c2pa']);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('gives a static reason that holds no text from the file', () => {
    const secret = 'SECRETKEYNAME';
    const damaged = checkProvenance(simplePng({ before: [ztxtRaw(secret, DAMAGED_DEFLATE)] }));
    const xmp = checkProvenance(jpegXmp(`<x:xmpmeta xmlns:x="adobe:ns:meta/"><${secret}></x:xmpmeta>`));
    const manifestBad = checkProvenance(pngWithManifest(concat(u32(9999), ascii('jumb'), ascii(secret))));
    for (const r of [damaged, xmp, manifestBad]) {
      expect(r.unreadable_signals.length).toBeGreaterThan(0);
      expect(JSON.stringify(r)).not.toContain(secret);
    }
  });

  it('lists each unreadable chunk once, in file order', () => {
    const bytes = simplePng({ before: [ztxtRaw('a', DAMAGED_DEFLATE), chunk('caBX', new Uint8Array([9])), ztxtRaw('b', DAMAGED_DEFLATE)] });
    expect(kinds(checkProvenance(bytes))).toEqual(['png-text', 'c2pa', 'png-text']);
  });

  it('lists a text chunk with no key terminator as unreadable', () => {
    const r = checkProvenance(simplePng({ before: [chunk('tEXt', ascii('nokeyterminator'))] }));
    expect(kinds(r)).toEqual(['png-text']);
  });

  it('does not let an A1111 chunk beside a damaged chunk change', () => {
    const r = checkProvenance(simplePng({ before: [ztxtRaw('x', DAMAGED_DEFLATE), textChunk('parameters', a1111Parameters())] }));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(kinds(r)).toEqual(['png-text']);
  });
});

function jpegXmp(xml: string): Uint8Array {
  return insertAfterApp0(baseJpeg(), [xmpSegment(xml)]);
}
