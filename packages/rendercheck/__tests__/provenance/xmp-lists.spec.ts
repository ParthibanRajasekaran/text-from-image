/** The outcome of a file whose XMP source type is written as an RDF list (read-xmp-source-type-lists). */
import { describe, expect, it } from 'vitest';
import { checkProvenance } from '../../src/provenance';
import { itxtChunk, simplePng } from './builders/png';
import { iptc, IPTC_NS } from './builders/xmp';

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const png = (body: string) =>
  simplePng({
    before: [
      itxtChunk(
        'XML:com.adobe.xmp',
        `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="${RDF}"><rdf:Description xmlns:Iptc4xmpExt="${IPTC_NS}">${body}</rdf:Description></rdf:RDF></x:xmpmeta>`
      ),
    ],
  });

describe('source types in an RDF list: outcome', () => {
  it('a Bag item with an AI term gives an AI claim, listed as an XMP signal', () => {
    const r = checkProvenance(png(`<Iptc4xmpExt:DigitalSourceType><rdf:Bag><rdf:li>${iptc('trainedAlgorithmicMedia')}</rdf:li></rdf:Bag></Iptc4xmpExt:DigitalSourceType>`));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.conclusive).toBe(false);
    expect(r.signals.some((s) => s.type === 'xmp' && s.ai_claim)).toBe(true);
    expect(r.warnings).toEqual([]);
  });

  it('a Seq item with a camera term gives no AI claim', () => {
    const r = checkProvenance(png(`<Iptc4xmpExt:DigitalSourceType><rdf:Seq><rdf:li rdf:resource="${iptc('digitalCapture')}"/></rdf:Seq></Iptc4xmpExt:DigitalSourceType>`));
    expect(r.outcome).toBe('metadata_without_ai_claim');
  });

  it('an AI term beside a camera term in one list still gives an AI claim', () => {
    const r = checkProvenance(png(`<Iptc4xmpExt:DigitalSourceType><rdf:Bag><rdf:li>${iptc('digitalCapture')}</rdf:li><rdf:li>${iptc('compositeSynthetic')}</rdf:li></rdf:Bag></Iptc4xmpExt:DigitalSourceType>`));
    expect(r.outcome).toBe('ai_claim_in_metadata');
  });
});
