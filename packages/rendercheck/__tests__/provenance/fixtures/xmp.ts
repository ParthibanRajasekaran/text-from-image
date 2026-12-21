/** Task 2.4: XMP source type fixtures, each in a JPEG APP1 segment. */
import { baseJpeg, insertAfterApp0, xmpSegment } from '../builders/jpeg';
import { itxtChunk, simplePng } from '../builders/png';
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
    make('xmp-composite-trained-element', { value: iptc('compositeWithTrainedAlgorithmicMedia'), form: 'element' }, ai('composited_or_edited')),
    make('xmp-composite-trained-resource', { value: iptc('compositeWithTrainedAlgorithmicMedia'), form: 'resource' }, ai('composited_or_edited')),
    make('xmp-composite-synthetic', { value: iptc('compositeSynthetic') }, ai('composited_or_edited')),
    make('xmp-composite-synthetic-element', { value: iptc('compositeSynthetic'), form: 'element' }, ai('composited_or_edited')),
    make('xmp-composite-synthetic-resource', { value: iptc('compositeSynthetic'), form: 'resource' }, ai('composited_or_edited')),
    make('xmp-algorithmic', { value: iptc('algorithmicMedia') }, noClaim),
    make('xmp-algorithmic-element', { value: iptc('algorithmicMedia'), form: 'element' }, noClaim),
    make('xmp-algorithmic-resource', { value: iptc('algorithmicMedia'), form: 'resource' }, noClaim),
    make('xmp-capture', { value: iptc('digitalCapture') }, noClaim),
    make('xmp-capture-element', { value: iptc('digitalCapture'), form: 'element' }, noClaim),
    make('xmp-capture-resource', { value: iptc('digitalCapture'), form: 'resource' }, noClaim),
    // The C2PA term, written in XMP: an AI claim wherever it appears.
    make('xmp-c2pa-trained-data', { value: 'http://c2pa.org/digitalsourcetype/trainedAlgorithmicData' }, ai('generated')),
    make('xmp-other-prefix', { value: iptc('trainedAlgorithmicMedia'), prefix: 'iptcExt' }, ai('generated')),
    make('xmp-https', { value: 'https://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia' }, noClaim),
    make('xmp-lowercase', { value: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedalgorithmicmedia' }, noClaim),
    make('xmp-bare-name', { value: 'trainedAlgorithmicMedia' }, noClaim),
    make('xmp-unknown-uri', { value: 'http://example.com/terms/unknown' }, noClaim),
    make('xmp-no-source-type', {}, { outcome: 'no_provenance_found' }),
    // The same packet in a PNG iTXt chunk, keyed XML:com.adobe.xmp, uncompressed.
    {
      name: 'png-xmp-trained',
      fileName: 'png-xmp-trained.png',
      bytes: simplePng({ before: [itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: iptc('trainedAlgorithmicMedia') }))] }),
      expected: ai('generated'),
    },
    make('xmp-remote-reference', { provenanceRef: 'https://example.com/manifest.c2pa' }, { outcome: 'metadata_without_ai_claim', notes: ['Remote manifest referenced, not fetched.'] }),
  ];
}
