/** Task 2.6: C2PA manifest fixtures, in JPEG (APP11) and PNG (caBX). Nothing here is signed. */
import { comfyPrompt } from '../builders/generators';
import { textChunk } from '../builders/png';
import { concat, u32, readU32 } from '../builders/bytes';
import { iptc } from '../builders/xmp';
import { jpegWithManifest, manifest, manifestStore, nestedDataAssertion, nestedSuperboxes, pngWithManifest, type ManifestOptions } from '../builders/jumbf';
import type { Expected, Fixture } from './types';

const TRAINED = iptc('trainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');
const aiClaim: Expected = { outcome: 'ai_claim_in_metadata', claims: [{ type: 'c2pa', strength: 'c2pa_not_validated', kind: 'generated' }] };
const noClaim: Expected = { outcome: 'metadata_without_ai_claim' };
const brokenManifest = { outcome: 'no_provenance_found', unreadableSignals: ['c2pa'] } as const;

const store = (o: ManifestOptions = {}): Uint8Array => manifestStore(manifest(o));

/** The store with its first box declaring a length longer than the whole store. */
function overrunning(): Uint8Array {
  const bytes = store({ actions: [{ digitalSourceType: TRAINED }] });
  return concat(u32(readU32(bytes, 0) + 1000), bytes.subarray(4));
}

export function c2paFixtures(): Fixture[] {
  const jpeg = (name: string, bytes: Uint8Array, expected: Expected): Fixture => ({ name, fileName: `${name}.jpg`, bytes, expected });
  const png = (name: string, bytes: Uint8Array, expected: Expected): Fixture => ({ name, fileName: `${name}.png`, bytes, expected });
  return [
    jpeg('c2pa-jpeg-trained', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }] })), aiClaim),
    jpeg('c2pa-jpeg-camera', jpegWithManifest(store({ actions: [{ digitalSourceType: CAMERA }] })), noClaim),
    jpeg('c2pa-forged-camera', jpegWithManifest(store({ urn: 'urn:c2pa:forged', actions: [{ digitalSourceType: CAMERA }], signature: new Uint8Array(64).fill(0xff) })), noClaim),
    jpeg('c2pa-jpeg-no-source-type', jpegWithManifest(store({ actions: [{}] })), noClaim),
    jpeg('c2pa-jpeg-second-action-ai', jpegWithManifest(store({ actions: [{ digitalSourceType: CAMERA }, { action: 'c2pa.edited', digitalSourceType: TRAINED }] })), aiClaim),
    jpeg('c2pa-jpeg-trained-data', jpegWithManifest(store({ actions: [{ digitalSourceType: 'http://c2pa.org/digitalsourcetype/trainedAlgorithmicData' }] })), aiClaim),
    jpeg('c2pa-jpeg-v2', jpegWithManifest(store({ actionsLabel: 'c2pa.actions.v2', actions: [{ digitalSourceType: TRAINED }], templates: [{ digitalSourceType: TRAINED }] })), aiClaim),
    jpeg('c2pa-jpeg-fragmented', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }] }), 150), aiClaim),
    jpeg(
      'c2pa-jpeg-ingredient',
      jpegWithManifest(manifestStore(manifest({ urn: 'urn:c2pa:ingredient', actions: [{ digitalSourceType: TRAINED }] }), manifest({ urn: 'urn:c2pa:active', actions: [{ digitalSourceType: CAMERA }] }))),
      { outcome: 'metadata_without_ai_claim', warnings: ['ingredients_not_scanned'] },
    ),
    png('c2pa-png-trained', pngWithManifest(store({ actions: [{ digitalSourceType: TRAINED }] })), aiClaim),
    png('c2pa-png-camera', pngWithManifest(store({ actions: [{ digitalSourceType: CAMERA }] })), noClaim),
    png('c2pa-png-overrun', pngWithManifest(overrunning()), { ...brokenManifest }),
    png('c2pa-png-overrun-with-prompt', pngWithManifest(overrunning(), [textChunk('prompt', comfyPrompt())]), {
      outcome: 'ai_claim_in_metadata',
      claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }],
      unreadableSignals: ['c2pa'],
    }),
    // 33 nested arrays: one more than the data limit of 32.
    jpeg('c2pa-data-nested-33', jpegWithManifest(store({ extraAssertions: [nestedDataAssertion(33)] })), { ...brokenManifest }),
    // Store 1 + manifest 2 + 15 nested superboxes = 17 levels: one more than the box limit of 16.
    jpeg('c2pa-boxes-nested-17', jpegWithManifest(store({ extraChildren: [nestedSuperboxes(15)] })), { ...brokenManifest }),
    jpeg('c2pa-signature-a', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }], signature: new Uint8Array(64).fill(0x11) })), aiClaim),
    jpeg('c2pa-signature-b', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }], signature: new Uint8Array(64).fill(0x22) })), aiClaim),
  ];
}
