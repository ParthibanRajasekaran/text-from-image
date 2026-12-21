/** Task 2.4: XMP source type fixtures, each in a JPEG APP1 segment. */
import { baseJpeg, insertAfterApp0, xmpSegment } from '../builders/jpeg';
import { iptc, xmpPacket, type XmpOptions } from '../builders/xmp';
import type { Expected, Fixture } from './types';

const ai = (kind: 'generated' | 'composited_or_edited'): Expected => ({ outcome: 'ai_claim_in_metadata', claims: [{ type: 'xmp', strength: 'unsigned', kind }] });
const noClaim: Expected = { outcome: 'metadata_without_ai_claim' };

export const jpegWithXmp = (xmp: string): Uint8Array => insertAfterApp0(baseJpeg(), [xmpSegment(xmp)]);

export function xmpFixtures(): Fixture[] {
  const make = (name: string, options: XmpOptions, expected: Expected): Fixture => ({ name, fileName: `${name}.jpg`, bytes: jpegWithXmp(xmpPacket(options)), expected });
  return [
    make('xmp-trained-attribute', { value: iptc('trainedAlgorithmicMedia'), form: 'attribute' }, ai('generated')),
    make('xmp-trained-element', { value: iptc('trainedAlgorithmicMedia'), form: 'element' }, ai('generated')),
    make('xmp-trained-resource', { value: iptc('trainedAlgorithmicMedia'), form: 'resource' }, ai('generated')),
    make('xmp-composite-trained', { value: iptc('compositeWithTrainedAlgorithmicMedia') }, ai('composited_or_edited')),
    make('xmp-composite-synthetic', { value: iptc('compositeSynthetic') }, ai('composited_or_edited')),
    make('xmp-algorithmic', { value: iptc('algorithmicMedia') }, noClaim),
    make('xmp-capture', { value: iptc('digitalCapture') }, noClaim),
    make('xmp-other-prefix', { value: iptc('trainedAlgorithmicMedia'), prefix: 'iptcExt' }, ai('generated')),
    make('xmp-https', { value: 'https://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia' }, noClaim),
    make('xmp-lowercase', { value: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedalgorithmicmedia' }, noClaim),
    make('xmp-bare-name', { value: 'trainedAlgorithmicMedia' }, noClaim),
    make('xmp-unknown-uri', { value: 'http://example.com/terms/unknown' }, noClaim),
    make('xmp-no-source-type', {}, { outcome: 'no_provenance_found' }),
    make('xmp-remote-reference', { provenanceRef: 'https://example.com/manifest.c2pa' }, { outcome: 'metadata_without_ai_claim', notes: ['Remote manifest referenced, not fetched.'] }),
  ];
}
