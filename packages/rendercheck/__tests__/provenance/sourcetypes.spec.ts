/**
 * Task 7.2 of the add-ai-image-provenance change: deciding whether a source type value is an AI
 * claim, by exact full-URI match. Scenario tests read a real XMP packet first, so the reader and the
 * classifier are exercised together.
 */
import { describe, expect, it } from 'vitest';
import { iptc, xmpPacket } from './builders/xmp';
import { readXmp } from '../../src/provenance/xmp';
import { classifySourceType, type SourceTypeClass } from '../../src/provenance/sourcetypes';

/** The classes of every source type value found in a packet. */
function classesOf(packet: string): SourceTypeClass[] {
  const r = readXmp(new Uint8Array(Buffer.from(packet, 'utf8')));
  if (!r.ok) throw new Error(r.reason);
  return r.sourceTypes.map(classifySourceType);
}
const generated: SourceTypeClass = { ai: true, kind: 'generated' };
const composited: SourceTypeClass = { ai: true, kind: 'composited_or_edited' };
const C2PA_DATA = 'http://c2pa.org/digitalsourcetype/trainedAlgorithmicData';

describe('classifySourceType', () => {
  it('ai-image-provenance: Trained algorithmic media', () => {
    expect(classesOf(xmpPacket({ value: iptc('trainedAlgorithmicMedia') }))).toEqual([generated]);
  });

  it('ai-image-provenance: Composite synthetic', () => {
    expect(classesOf(xmpPacket({ value: iptc('compositeSynthetic') }))).toEqual([composited]);
  });

  it('ai-image-provenance: Purely algorithmic media', () => {
    expect(classesOf(xmpPacket({ value: iptc('algorithmicMedia') }))).toEqual([{ ai: false }]);
  });

  it('ai-image-provenance: Different scheme or case', () => {
    expect(classesOf(xmpPacket({ value: 'https://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia' }))).toEqual([{ ai: false }]);
    expect(classesOf(xmpPacket({ value: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedalgorithmicmedia' }))).toEqual([{ ai: false }]);
  });

  it('ai-image-provenance: Short term name only', () => {
    expect(classesOf(xmpPacket({ value: 'trainedAlgorithmicMedia' }))).toEqual([{ ai: false }]);
  });

  it('ai-image-provenance: Unknown source type', () => {
    expect(classesOf(xmpPacket({ value: 'http://example.com/terms/unknown' }))).toEqual([{ ai: false }]);
  });

  it('ai-image-provenance: Metadata makes no AI claim', () => {
    expect(classesOf(xmpPacket({ value: iptc('digitalCapture') }))).toEqual([{ ai: false }]);
  });

  it('classifies the same term the same way in every XMP form', () => {
    for (const form of ['attribute', 'element', 'resource'] as const) {
      expect(classesOf(xmpPacket({ value: iptc('compositeWithTrainedAlgorithmicMedia'), form }))).toEqual([composited]);
    }
  });

  it('has the four AI terms with the documented kinds', () => {
    expect(classifySourceType(iptc('trainedAlgorithmicMedia'))).toEqual(generated);
    expect(classifySourceType(C2PA_DATA)).toEqual(generated);
    expect(classifySourceType(iptc('compositeWithTrainedAlgorithmicMedia'))).toEqual(composited);
    expect(classifySourceType(iptc('compositeSynthetic'))).toEqual(composited);
  });

  it('treats other IPTC terms as not AI', () => {
    for (const term of ['algorithmicMedia', 'digitalCapture', 'minorHumanEdits', 'compositeCapture', 'dataDrivenMedia', 'virtualRecording', 'screenCapture']) {
      expect(classifySourceType(iptc(term))).toEqual({ ai: false });
    }
  });

  it('is case sensitive and scheme exact for every AI term', () => {
    for (const term of [iptc('trainedAlgorithmicMedia'), iptc('compositeWithTrainedAlgorithmicMedia'), iptc('compositeSynthetic'), C2PA_DATA]) {
      expect(classifySourceType(term.replace('http:', 'https:'))).toEqual({ ai: false });
      expect(classifySourceType(term.replace('http:', 'HTTP:'))).toEqual({ ai: false });
      expect(classifySourceType(term.toLowerCase())).toEqual({ ai: false });
      expect(classifySourceType(term.toUpperCase())).toEqual({ ai: false });
      expect(classifySourceType(term.slice(term.lastIndexOf('/') + 1))).toEqual({ ai: false });
      expect(classifySourceType(term + '/')).toEqual({ ai: false });
      expect(classifySourceType(' ' + term)).toEqual({ ai: false });
      expect(classifySourceType(term + ' ')).toEqual({ ai: false });
      expect(classifySourceType(term + '#x')).toEqual({ ai: false });
      expect(classifySourceType(term.slice(0, -1))).toEqual({ ai: false });
    }
  });

  it('does not accept an IPTC AI term under the C2PA host or the reverse', () => {
    expect(classifySourceType('http://c2pa.org/digitalsourcetype/trainedAlgorithmicMedia')).toEqual({ ai: false });
    expect(classifySourceType('http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicData')).toEqual({ ai: false });
    expect(classifySourceType('http://c2pa.org/digitalsourcetype/compositeSynthetic')).toEqual({ ai: false });
  });

  it('is not fooled by object prototype names or an empty value', () => {
    for (const v of ['', '__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(classifySourceType(v)).toEqual({ ai: false });
    }
  });

  it('returns a fresh object each time', () => {
    const a = classifySourceType(iptc('trainedAlgorithmicMedia'));
    const b = classifySourceType(iptc('trainedAlgorithmicMedia'));
    expect(a).not.toBe(b);
  });
});
