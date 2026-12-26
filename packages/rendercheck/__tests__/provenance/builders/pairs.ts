/**
 * Task 1.3 of the add-provenance-diff change: pairs of files (an original and a processed copy) for
 * the situations the comparison spec names. Each pair also says what the reader must find in each
 * file, so a test can check the buffers before it trusts them as input to the comparison.
 */
import { a1111Parameters, comfyPrompt } from './generators';
import { manifest, manifestStore } from './jumbf';
import { chunk, itxtChunk, simplePng, textChunk } from './png';
import { iptc, xmpPacket } from './xmp';
import type { ClaimKind, Outcome, SignalType } from '../../../src/provenance/report';

export interface ExpectedSignal {
  type: SignalType;
  ai_claim: boolean;
  claim_kind?: ClaimKind;
}

export interface ExpectedSide {
  outcome: Outcome;
  signals: ExpectedSignal[];
}

export interface PairFixture {
  name: string;
  original: Uint8Array;
  processed: Uint8Array;
  expected: { original: ExpectedSide; processed: ExpectedSide };
}

const TRAINED = iptc('trainedAlgorithmicMedia');
const COMPOSITE = iptc('compositeWithTrainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');

export const xmpChunk = (value: string): Uint8Array => itxtChunk('XML:com.adobe.xmp', xmpPacket({ value }));
const c2paChunk = (digitalSourceType: string): Uint8Array => chunk('caBX', manifestStore(manifest({ actions: [{ digitalSourceType }] })));

const xmpClaim = (kind: ClaimKind): ExpectedSignal => ({ type: 'xmp', ai_claim: true, claim_kind: kind });
const c2paClaim = (kind: ClaimKind): ExpectedSignal => ({ type: 'c2pa', ai_claim: true, claim_kind: kind });
const textClaim: ExpectedSignal = { type: 'png-text', ai_claim: true, claim_kind: 'generator_chunk' };
const claimSide = (...signals: ExpectedSignal[]): ExpectedSide => ({ outcome: 'ai_claim_in_metadata', signals });
const none: ExpectedSide = { outcome: 'no_provenance_found', signals: [] };

const withChunks = (...before: Uint8Array[]): Uint8Array => simplePng({ before });

export function pairFixtures(): PairFixture[] {
  return [
    {
      name: 'same-claim',
      original: withChunks(xmpChunk(TRAINED)),
      processed: simplePng({ before: [xmpChunk(TRAINED)], pixel: [10, 20, 30] }),
      expected: { original: claimSide(xmpClaim('generated')), processed: claimSide(xmpClaim('generated')) },
    },
    {
      name: 'claim-removed',
      original: withChunks(xmpChunk(TRAINED)),
      processed: withChunks(),
      expected: { original: claimSide(xmpClaim('generated')), processed: none },
    },
    {
      name: 'kind-changed',
      original: withChunks(xmpChunk(TRAINED)),
      processed: withChunks(xmpChunk(COMPOSITE)),
      expected: { original: claimSide(xmpClaim('generated')), processed: claimSide(xmpClaim('composited_or_edited')) },
    },
    {
      name: 'c2pa-kind-changed',
      original: withChunks(c2paChunk(TRAINED)),
      processed: withChunks(c2paChunk(COMPOSITE)),
      expected: { original: claimSide(c2paClaim('generated')), processed: claimSide(c2paClaim('composited_or_edited')) },
    },
    {
      name: 'one-of-two-claims-removed',
      original: withChunks(c2paChunk(TRAINED), xmpChunk(TRAINED)),
      processed: withChunks(xmpChunk(TRAINED)),
      expected: { original: claimSide(c2paClaim('generated'), xmpClaim('generated')), processed: claimSide(xmpClaim('generated')) },
    },
    {
      name: 'extra-plain-signal-in-copy',
      original: withChunks(xmpChunk(TRAINED)),
      processed: withChunks(xmpChunk(TRAINED), c2paChunk(CAMERA)),
      expected: {
        original: claimSide(xmpClaim('generated')),
        processed: { outcome: 'ai_claim_in_metadata', signals: [xmpClaim('generated'), { type: 'c2pa', ai_claim: false }] },
      },
    },
    {
      name: 'original-without-claim',
      original: withChunks(xmpChunk(CAMERA)),
      processed: withChunks(),
      expected: { original: { outcome: 'metadata_without_ai_claim', signals: [{ type: 'xmp', ai_claim: false }] }, processed: none },
    },
    {
      name: 'no-metadata-in-original-claim-in-copy',
      original: withChunks(),
      processed: withChunks(xmpChunk(TRAINED)),
      expected: { original: none, processed: claimSide(xmpClaim('generated')) },
    },
    {
      name: 'plain-signal-where-claim-was',
      original: withChunks(xmpChunk(TRAINED)),
      processed: withChunks(xmpChunk(CAMERA)),
      expected: { original: claimSide(xmpClaim('generated')), processed: { outcome: 'metadata_without_ai_claim', signals: [{ type: 'xmp', ai_claim: false }] } },
    },
    {
      name: 'two-text-signals-one-kept',
      original: withChunks(textChunk('prompt', comfyPrompt()), textChunk('parameters', a1111Parameters())),
      processed: withChunks(textChunk('prompt', comfyPrompt('another prompt'))),
      expected: { original: claimSide(textClaim, textClaim), processed: claimSide(textClaim) },
    },
    {
      name: 'pixels-only',
      original: simplePng({ before: [textChunk('prompt', comfyPrompt())], pixel: [255, 0, 0] }),
      processed: simplePng({ before: [textChunk('prompt', comfyPrompt())], pixel: [0, 0, 255] }),
      expected: { original: claimSide(textClaim), processed: claimSide(textClaim) },
    },
  ];
}
