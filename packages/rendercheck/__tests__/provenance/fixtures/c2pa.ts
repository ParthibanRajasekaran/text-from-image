/** Task 2.6: C2PA manifest fixtures, in JPEG (APP11) and PNG (caBX). Nothing here is signed. */
import { comfyPrompt, comfyWorkflow } from '../builders/generators';
import { nestedArrayValue } from '../builders/cbor';
import { textChunk } from '../builders/png';
import { concat, u32, readU32 } from '../builders/bytes';
import { iptc } from '../builders/xmp';
import { ingredientAssertion, jpegWithManifest, manifest, manifestStore, nestedSuperboxes, pngWithManifest, type ManifestOptions } from '../builders/jumbf';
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
    // Version 2: the action has no source type of its own, only the action template does.
    jpeg('c2pa-jpeg-template-only', jpegWithManifest(store({ actionsLabel: 'c2pa.actions.v2', actions: [{}], templates: [{ digitalSourceType: TRAINED }] })), aiClaim),
    jpeg('c2pa-jpeg-fragmented', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }] }), 150), aiClaim),
    jpeg(
      'c2pa-jpeg-ingredient',
      jpegWithManifest(manifestStore(manifest({ urn: 'urn:c2pa:ingredient', actions: [{ digitalSourceType: TRAINED }] }), manifest({ urn: 'urn:c2pa:active', actions: [{ digitalSourceType: CAMERA }] }))),
      { outcome: 'metadata_without_ai_claim', warnings: ['ingredients_not_scanned'] },
    ),
    // The active manifest has a real ingredient assertion that points at the earlier manifest.
    jpeg(
      'c2pa-jpeg-ingredient-assertion',
      jpegWithManifest(
        manifestStore(
          manifest({ urn: 'urn:c2pa:ingredient', actions: [{ digitalSourceType: TRAINED }] }),
          manifest({ urn: 'urn:c2pa:active', actions: [{ digitalSourceType: CAMERA }], extraAssertions: [ingredientAssertion('urn:c2pa:ingredient')] }),
        ),
      ),
      { outcome: 'metadata_without_ai_claim', warnings: ['ingredients_not_scanned'] },
    ),
    // A camera manifest and a ComfyUI workflow chunk in one file: any AI claim wins, and both signals are listed.
    png('c2pa-png-camera-with-workflow', pngWithManifest(store({ actions: [{ digitalSourceType: CAMERA }] }), [textChunk('workflow', comfyWorkflow())]), {
      outcome: 'ai_claim_in_metadata',
      claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }],
      signalCount: 2,
    }),
    png('c2pa-png-trained', pngWithManifest(store({ actions: [{ digitalSourceType: TRAINED }] })), aiClaim),
    png('c2pa-png-camera', pngWithManifest(store({ actions: [{ digitalSourceType: CAMERA }] })), noClaim),
    png('c2pa-png-overrun', pngWithManifest(overrunning()), { ...brokenManifest }),
    png('c2pa-png-overrun-with-prompt', pngWithManifest(overrunning(), [textChunk('prompt', comfyPrompt())]), {
      outcome: 'ai_claim_in_metadata',
      claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }],
      unreadableSignals: ['c2pa'],
    }),
    // 33 nested arrays inside an action's parameters: past the data limit of 32 however depth is counted.
    // The AI source type is on the same action, so an unreadable manifest must not leak a claim.
    jpeg('c2pa-data-nested-33', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED, parameters: nestedArrayValue(33) }] })), { ...brokenManifest }),
    // The whole assertion data is 32 levels: assertion map 1, actions array 2, action map 3, then 29 arrays.
    jpeg('c2pa-data-nested-32', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED, parameters: nestedArrayValue(29) }] })), aiClaim),
    // In the assertion store: store 1, manifest 2, assertion store 3, then 14 nested superboxes = 17 levels, one past the limit of 16.
    jpeg('c2pa-boxes-nested-17', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }], extraAssertions: [nestedSuperboxes(14)] })), { ...brokenManifest }),
    // Thirteen nested superboxes = 16 levels, exactly at the limit.
    jpeg('c2pa-boxes-nested-16', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }], extraAssertions: [nestedSuperboxes(13)] })), aiClaim),
    jpeg('c2pa-signature-a', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }], signature: new Uint8Array(64).fill(0x11) })), aiClaim),
    jpeg('c2pa-signature-b', jpegWithManifest(store({ actions: [{ digitalSourceType: TRAINED }], signature: new Uint8Array(64).fill(0x22) })), aiClaim),
  ];
}
