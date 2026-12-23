/** Task 8.4 and the manifest side of the report: one signal per manifest, never validated, unaffected by signature bytes. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, C2PA_NOT_VALIDATED } from '../../src/provenance';
import { C2PA_SIGNAL_DESCRIPTION, noValidation } from '../../src/provenance/c2pa';
import { allFixtures } from './fixtures';
import { chunk, simplePng } from './builders/png';
import { ascii, concat, u16, u32 } from './builders/bytes';
import { iptc } from './builders/xmp';
import { baseJpeg, insertAfterApp0, segment } from './builders/jpeg';
import { jpegWithManifest, manifest, manifestStore } from './builders/jumbf';
import { withNetworkBlocked } from './helpers/network';

const ALL = allFixtures();

const fixture = (name: string): Uint8Array => {
  const f = ALL.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f.bytes;
};
const TRAINED = iptc('trainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');
const store = (...types: string[]): Uint8Array => manifestStore(manifest({ actions: types.map((digitalSourceType) => ({ digitalSourceType })) }));

describe('assess: C2PA signals', () => {
  it('ai-image-provenance: Well-formed manifest', () => {
    for (const bytes of [jpegWithManifest(store(CAMERA)), simplePng({ before: [chunk('caBX', store(CAMERA))] }), jpegWithManifest(store(TRAINED))]) {
      const r = checkProvenance(bytes);
      expect(r.signals).toHaveLength(1);
      expect(r.signals[0].type).toBe('c2pa');
      expect(r.signals[0].validation).toBe('not_performed');
      expect(r.signals[0].description).toBe('Manifest present, signature not validated.');
    }
  });

  it('uses the one shared sentence for the description and the seam always answers not_performed', () => {
    expect(C2PA_SIGNAL_DESCRIPTION).toBe(C2PA_NOT_VALIDATED);
    expect(C2PA_NOT_VALIDATED).toBe('Manifest present, signature not validated.');
    expect(noValidation.validate(new Uint8Array(0))).toEqual({ validation: 'not_performed' });
  });

  it('ai-image-provenance: Altered signature bytes', () => {
    const a = checkProvenance(fixture('c2pa-signature-a'));
    const b = checkProvenance(fixture('c2pa-signature-b'));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.signals[0]).toMatchObject({ type: 'c2pa', ai_claim: true });
    // Also against the same manifest with the default (all zero) signature, and with the signature of a forged one.
    const plain = checkProvenance(jpegWithManifest(store(TRAINED)));
    expect(JSON.stringify(plain)).toBe(JSON.stringify(a));
  });

  it('gives a forged camera manifest the same report as a plain camera manifest', () => {
    const forged = checkProvenance(fixture('c2pa-forged-camera'));
    const plain = checkProvenance(fixture('c2pa-jpeg-camera'));
    expect(JSON.stringify(forged)).toBe(JSON.stringify(plain));
  });

  it('describes every c2pa signal the same way, claim or not', () => {
    for (const name of ['c2pa-jpeg-trained', 'c2pa-jpeg-camera', 'c2pa-jpeg-no-source-type', 'c2pa-png-trained', 'c2pa-png-camera']) {
      const [s] = checkProvenance(fixture(name)).signals;
      expect(s, name).toMatchObject({ type: 'c2pa', validation: 'not_performed', description: C2PA_NOT_VALIDATED });
    }
  });

  it('reads a manifest split over many APP11 fragments the same as one in a single segment', () => {
    expect(checkProvenance(fixture('c2pa-jpeg-fragmented'))).toEqual(checkProvenance(fixture('c2pa-jpeg-trained')));
  });

  it('reads the active manifest only: the last one in the store', () => {
    const r = checkProvenance(fixture('c2pa-jpeg-ingredient'));
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].ai_claim).toBe(false);
    expect(r.warnings).toEqual(['ingredients_not_scanned']);
  });

  it('lists the source type of every action as untrusted data, in order, for one signal', () => {
    const r = checkProvenance(jpegWithManifest(store(CAMERA, TRAINED, 'http://example.com/terms/unknown')));
    expect(r.signals).toHaveLength(1);
    expect(r.untrusted_data.map((e) => e.text)).toEqual([CAMERA, TRAINED, 'http://example.com/terms/unknown']);
  });

  it('lists two stores in separate APP11 instances as two signals', () => {
    const a = store(CAMERA);
    const b = store(TRAINED);
    const seg = (instance: number, s: Uint8Array) => segment(0xeb, concat(ascii('JP'), u16(instance), u32(1), s));
    const r = checkProvenance(insertAfterApp0(baseJpeg(), [seg(1, a), seg(2, b)]));
    expect(r.signals.map((s) => s.ai_claim)).toEqual([false, true]);
    expect(r.outcome).toBe('ai_claim_in_metadata');
  });

  it('makes no network request', async () => {
    const { calls } = await withNetworkBlocked(() => checkProvenance(fixture('c2pa-jpeg-trained')));
    expect(calls).toEqual([]);
  });
});
