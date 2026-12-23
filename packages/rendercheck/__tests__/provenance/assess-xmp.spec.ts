/** Tasks 7.1 and 7.3: XMP packets from JPEG and PNG reach the report, and a remote manifest reference is noted, never fetched. */
import { describe, expect, it } from 'vitest';
import { checkProvenance } from '../../src/provenance';
import { allFixtures } from './fixtures';
import { jpegWithXmp } from './fixtures/xmp';
import { itxtChunk, simplePng, textChunk } from './builders/png';
import { iptc, xmpPacket } from './builders/xmp';
import { baseJpeg, insertAfterApp0, segment, xmpSegment } from './builders/jpeg';
import { concat, ascii } from './builders/bytes';
import { withNetworkBlocked } from './helpers/network';

const ALL = allFixtures();

const fixture = (name: string): Uint8Array => {
  const f = ALL.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f.bytes;
};
const NOTE = 'Remote manifest referenced, not fetched.';
const TRAINED = iptc('trainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');

describe('assess: XMP packets', () => {
  it('ai-image-provenance: Remote manifest reference', async () => {
    const { result: r, calls } = await withNetworkBlocked(() => checkProvenance(fixture('xmp-remote-reference')));
    expect(calls).toEqual([]);
    expect(r.warnings).toContain(NOTE);
    expect(r.outcome).toBe('metadata_without_ai_claim');
    // The reference is a signal read, and it is not an AI claim.
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0]).toMatchObject({ type: 'xmp', ai_claim: false });
    // The address itself is file text and is not copied into the report.
    expect(JSON.stringify(r)).not.toContain('example.com');
    expect(r.untrusted_data).toEqual([]);
  });

  it('writes the remote note once even when two packets carry a reference, and lists both signals', () => {
    const packet = xmpPacket({ provenanceRef: 'https://example.com/m.c2pa' });
    const r = checkProvenance(insertAfterApp0(baseJpeg(), [xmpSegment(packet), xmpSegment(packet)]));
    expect(r.warnings.filter((w) => w === NOTE)).toHaveLength(1);
    expect(r.signals).toHaveLength(2);
  });

  it('adds the note beside a source type, and an AI claim still wins', () => {
    const r = checkProvenance(jpegWithXmp(xmpPacket({ value: TRAINED, provenanceRef: 'https://example.com/m.c2pa' })));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.warnings).toContain(NOTE);
    expect(r.signals.map((s) => s.ai_claim)).toEqual([true, false]);
  });

  it('adds the note for a reference in a PNG iTXt packet', () => {
    const r = checkProvenance(simplePng({ before: [itxtChunk('XML:com.adobe.xmp', xmpPacket({ provenanceRef: 'https://example.com/m.c2pa' }))] }));
    expect(r.warnings).toEqual([NOTE]);
    expect(r.outcome).toBe('metadata_without_ai_claim');
  });

  it('adds no note when no packet carries a reference', () => {
    expect(checkProvenance(jpegWithXmp(xmpPacket({ value: CAMERA }))).warnings).toEqual([]);
  });

  it('adds no note and no signal from an XMP packet that only has a title', () => {
    const r = checkProvenance(jpegWithXmp(xmpPacket({})));
    expect(r.warnings).toEqual([]);
    expect(r.signals).toEqual([]);
  });

  it('reads a commented-out claim as no signal, in a JPEG', () => {
    const r = checkProvenance(fixture('xmp-comment'));
    expect(r.signals).toEqual([]);
    expect(r.outcome).toBe('no_provenance_found');
    expect(r.unreadable_signals).toEqual([]);
  });

  it('reads a claim inside CDATA as no signal', () => {
    expect(checkProvenance(fixture('xmp-cdata')).signals).toEqual([]);
  });

  it('lists the entity packet as unreadable and reads no claim from it', () => {
    const r = checkProvenance(fixture('xmp-entity'));
    expect(r.unreadable_signals.map((u) => u.kind)).toEqual(['xmp']);
    expect(r.signals).toEqual([]);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('reads an uncompressed and a compressed PNG iTXt packet the same way', () => {
    const packet = xmpPacket({ value: TRAINED });
    const plain = checkProvenance(simplePng({ before: [itxtChunk('XML:com.adobe.xmp', packet)] }));
    const packed = checkProvenance(simplePng({ before: [itxtChunk('XML:com.adobe.xmp', packet, true)] }));
    expect(plain.outcome).toBe('ai_claim_in_metadata');
    expect(packed).toEqual(plain);
  });

  it('reads an XMP packet only from an iTXt chunk keyed XML:com.adobe.xmp', () => {
    const packet = xmpPacket({ value: TRAINED });
    for (const before of [[textChunk('XML:com.adobe.xmp', packet)], [itxtChunk('xml:com.adobe.xmp', packet)], [itxtChunk('Description', packet)]]) {
      const r = checkProvenance(simplePng({ before }));
      expect(r.signals).toEqual([]);
      expect(r.outcome).toBe('no_provenance_found');
    }
  });

  it('ignores an APP1 segment that is not XMP (EXIF header) and an XMP header on another marker', () => {
    const exif = segment(0xe1, concat(ascii('Exif\0\0'), ascii(xmpPacket({ value: TRAINED }))));
    const wrongMarker = segment(0xe2, concat(ascii('http://ns.adobe.com/xap/1.0/\0'), ascii(xmpPacket({ value: TRAINED }))));
    const r = checkProvenance(insertAfterApp0(baseJpeg(), [exif, wrongMarker]));
    expect(r.signals).toEqual([]);
  });

  it('puts the source type value, and nothing else from the packet, in untrusted_data', () => {
    const r = checkProvenance(jpegWithXmp(xmpPacket({ value: CAMERA, title: 'A title only the file knows' })));
    expect(r.untrusted_data).toEqual([{ text: CAMERA, truncated: false }]);
    expect(JSON.stringify({ ...r, untrusted_data: [] })).not.toContain('only the file knows');
  });

  it('puts an unreadable packet nowhere in untrusted_data', () => {
    expect(checkProvenance(fixture('xmp-doctype')).untrusted_data).toEqual([]);
  });

  it('reads a late PNG chunk after the image data as well', () => {
    const r = checkProvenance(simplePng({ afterImage: [itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: TRAINED }))] }));
    expect(r.outcome).toBe('ai_claim_in_metadata');
  });
});
