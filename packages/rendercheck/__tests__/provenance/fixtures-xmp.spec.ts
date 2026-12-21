/**
 * Task 2.4 of the add-ai-image-provenance change: XMP source type fixtures in JPEG APP1.
 * Each is decoded back: jpeg-js (an independent decoder) must accept the file, the segment list
 * must show exactly one XMP packet, and the value inside must be the one the fixture is named for.
 */
import { describe, expect, it } from 'vitest';
import * as jpegjs from 'jpeg-js';
import { listSegments, xmpPacketsOf } from './builders/jpeg';
import { readChunks, readTextChunk } from './builders/png';
import { IPTC_NS, iptc } from './builders/xmp';
import { xmpFixtures } from './fixtures/xmp';

const all = xmpFixtures();
const byName = (name: string) => {
  const f = all.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f;
};
const packet = (name: string) => {
  const f = byName(name);
  if (f.fileName.endsWith('.png')) {
    const texts = readChunks(f.bytes).chunks.filter((c) => c.type === 'iTXt').map(readTextChunk);
    expect(texts.map((t) => t.key), name).toEqual(['XML:com.adobe.xmp']);
    return texts[0].value;
  }
  const p = xmpPacketsOf(f.bytes);
  expect(p, name).toHaveLength(1);
  return p[0];
};
/** An independent, deliberately plain way to pull the source type out of a packet. */
function sourceTypes(xml: string): string[] {
  const out: string[] = [];
  for (const m of xml.matchAll(/:DigitalSourceType\s*=\s*"([^"]*)"/g)) out.push(m[1]);
  for (const m of xml.matchAll(/:DigitalSourceType>([^<]*)<\/[\w]+:DigitalSourceType>/g)) out.push(m[1]);
  for (const m of xml.matchAll(/:DigitalSourceType[^>]*rdf:resource="([^"]*)"/g)) out.push(m[1]);
  return out;
}

describe('xmp fixtures: the set', () => {
  it('has every fixture task 2.4 asks for', () => {
    expect(all.map((f) => f.name).sort()).toEqual(
      [
        'png-xmp-trained',
        'xmp-algorithmic-element',
        'xmp-algorithmic-resource',
        'xmp-c2pa-trained-data',
        'xmp-capture-element',
        'xmp-capture-resource',
        'xmp-composite-synthetic-element',
        'xmp-composite-synthetic-resource',
        'xmp-composite-trained-element',
        'xmp-composite-trained-resource',
        'xmp-capture',
        'xmp-algorithmic',
        'xmp-bare-name',
        'xmp-composite-synthetic',
        'xmp-composite-trained',
        'xmp-https',
        'xmp-lowercase',
        'xmp-no-source-type',
        'xmp-other-prefix',
        'xmp-remote-reference',
        'xmp-trained-attribute',
        'xmp-trained-element',
        'xmp-trained-resource',
        'xmp-unknown-uri',
      ].sort(),
    );
  });

  it('is the same every time, and every file is a JPEG that an independent decoder accepts', () => {
    const again = xmpFixtures();
    for (const f of all) {
      expect(Buffer.from(again.find((x) => x.name === f.name)!.bytes).equals(Buffer.from(f.bytes)), f.name).toBe(true);
      if (f.fileName.endsWith('.png')) continue;
      const img = jpegjs.decode(f.bytes, { useTArray: true });
      expect([img.width, img.height], f.name).toEqual([8, 8]);
    }
  });

  it('has one XMP packet per file, with a begin and an end marker', () => {
    for (const f of all) {
      const p = packet(f.name);
      expect(p.startsWith('<?xpacket begin='), f.name).toBe(true);
      expect(p.trimEnd().endsWith('<?xpacket end="w"?>'), f.name).toBe(true);
      expect(p).toContain('<x:xmpmeta');
      expect(p).toContain('</x:xmpmeta>');
    }
  });

  it('puts the packet in an APP1 segment with the XMP header', () => {
    const segs = listSegments(byName('xmp-trained-attribute').bytes).segments;
    const app1 = segs.filter((s) => s.marker === 0xe1);
    expect(app1).toHaveLength(1);
    expect(Buffer.from(app1[0].data.subarray(0, 29)).toString('latin1')).toBe('http://ns.adobe.com/xap/1.0/\0');
  });
});

describe('xmp fixtures: the value inside each', () => {
  const table: Record<string, string | null> = {
    'xmp-trained-attribute': iptc('trainedAlgorithmicMedia'),
    'xmp-composite-trained-element': iptc('compositeWithTrainedAlgorithmicMedia'),
    'xmp-composite-trained-resource': iptc('compositeWithTrainedAlgorithmicMedia'),
    'xmp-composite-synthetic-element': iptc('compositeSynthetic'),
    'xmp-composite-synthetic-resource': iptc('compositeSynthetic'),
    'xmp-algorithmic-element': iptc('algorithmicMedia'),
    'xmp-algorithmic-resource': iptc('algorithmicMedia'),
    'xmp-capture-element': iptc('digitalCapture'),
    'xmp-capture-resource': iptc('digitalCapture'),
    'xmp-c2pa-trained-data': 'http://c2pa.org/digitalsourcetype/trainedAlgorithmicData',
    'png-xmp-trained': iptc('trainedAlgorithmicMedia'),
    'xmp-trained-element': iptc('trainedAlgorithmicMedia'),
    'xmp-trained-resource': iptc('trainedAlgorithmicMedia'),
    'xmp-composite-trained': iptc('compositeWithTrainedAlgorithmicMedia'),
    'xmp-composite-synthetic': iptc('compositeSynthetic'),
    'xmp-algorithmic': iptc('algorithmicMedia'),
    'xmp-capture': iptc('digitalCapture'),
    'xmp-other-prefix': iptc('trainedAlgorithmicMedia'),
    'xmp-https': 'https://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
    'xmp-lowercase': 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedalgorithmicmedia',
    'xmp-bare-name': 'trainedAlgorithmicMedia',
    'xmp-unknown-uri': 'http://example.com/terms/unknown',
    'xmp-no-source-type': null,
    'xmp-remote-reference': null,
  };

  it.each(Object.entries(table))('%s holds %s', (name, value) => {
    expect(sourceTypes(packet(name))).toEqual(value === null ? [] : [value]);
  });

  it('writes the same value in attribute, element and rdf:resource form', () => {
    expect(packet('xmp-trained-attribute')).toMatch(/Iptc4xmpExt:DigitalSourceType="/);
    expect(packet('xmp-trained-element')).toMatch(/<Iptc4xmpExt:DigitalSourceType>[^<]+<\/Iptc4xmpExt:DigitalSourceType>/);
    expect(packet('xmp-trained-resource')).toMatch(/<Iptc4xmpExt:DigitalSourceType rdf:resource="[^"]+"\/>/);
  });

  it('other-prefix binds the IPTC namespace to a different prefix and never uses Iptc4xmpExt', () => {
    const p = packet('xmp-other-prefix');
    expect(p).toContain(`xmlns:iptcExt="${IPTC_NS}"`);
    expect(p).toContain('iptcExt:DigitalSourceType=');
    expect(p).not.toContain('Iptc4xmpExt:');
  });

  it('remote-reference points at a manifest and has no source type or embedded manifest', () => {
    expect(packet('xmp-remote-reference')).toContain('dcterms:provenance="https://example.com/manifest.c2pa"');
  });

  it('no-source-type has XMP content that is not a source type', () => {
    expect(packet('xmp-no-source-type')).toContain('dc:title');
  });
});

describe('xmp fixtures: every term in every form', () => {
  it.each([
    ['xmp-composite-trained', 'attribute'],
    ['xmp-composite-trained-element', 'element'],
    ['xmp-composite-trained-resource', 'resource'],
    ['xmp-composite-synthetic', 'attribute'],
    ['xmp-composite-synthetic-element', 'element'],
    ['xmp-composite-synthetic-resource', 'resource'],
    ['xmp-algorithmic', 'attribute'],
    ['xmp-algorithmic-element', 'element'],
    ['xmp-algorithmic-resource', 'resource'],
    ['xmp-capture', 'attribute'],
    ['xmp-capture-element', 'element'],
    ['xmp-capture-resource', 'resource'],
  ])('%s is written in %s form', (name, form) => {
    const p = packet(name);
    const attribute = /Iptc4xmpExt:DigitalSourceType="/.test(p);
    const element = /<Iptc4xmpExt:DigitalSourceType>[^<]+<\/Iptc4xmpExt:DigitalSourceType>/.test(p);
    const resource = /<Iptc4xmpExt:DigitalSourceType rdf:resource="[^"]+"\/>/.test(p);
    expect({ attribute, element, resource }).toEqual({ attribute: form === 'attribute', element: form === 'element', resource: form === 'resource' });
  });

  it('png-xmp-trained is a PNG whose only text chunk is the XMP iTXt, written uncompressed', () => {
    const chunks = readChunks(byName('png-xmp-trained').bytes);
    expect(chunks.error).toBeUndefined();
    expect(chunks.chunks.map((c) => c.type)).toEqual(['IHDR', 'iTXt', 'IDAT', 'IEND']);
    expect(readTextChunk(chunks.chunks[1]).compressed).toBe(false);
  });
});

describe('xmp fixtures: what each must report', () => {
  const claim = (kind: 'generated' | 'composited_or_edited') => ({ type: 'xmp', strength: 'unsigned', kind });
  it.each([
    ['xmp-trained-attribute', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-trained-element', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-trained-resource', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-other-prefix', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-composite-trained', 'ai_claim_in_metadata', claim('composited_or_edited')],
    ['xmp-composite-synthetic', 'ai_claim_in_metadata', claim('composited_or_edited')],
    ['xmp-composite-trained-element', 'ai_claim_in_metadata', claim('composited_or_edited')],
    ['xmp-composite-trained-resource', 'ai_claim_in_metadata', claim('composited_or_edited')],
    ['xmp-composite-synthetic-element', 'ai_claim_in_metadata', claim('composited_or_edited')],
    ['xmp-composite-synthetic-resource', 'ai_claim_in_metadata', claim('composited_or_edited')],
    ['xmp-c2pa-trained-data', 'ai_claim_in_metadata', claim('generated')],
    ['png-xmp-trained', 'ai_claim_in_metadata', claim('generated')],
  ])('%s is an AI claim', (name, outcome, expectedClaim) => {
    expect(byName(name).expected.outcome).toBe(outcome);
    expect(byName(name).expected.claims).toEqual([expectedClaim]);
  });

  it.each(['xmp-algorithmic', 'xmp-algorithmic-element', 'xmp-algorithmic-resource', 'xmp-capture', 'xmp-capture-element', 'xmp-capture-resource', 'xmp-https', 'xmp-lowercase', 'xmp-bare-name', 'xmp-unknown-uri'])('%s is metadata without an AI claim', (name) => {
    expect(byName(name).expected.outcome).toBe('metadata_without_ai_claim');
    expect(byName(name).expected.claims).toBeUndefined();
  });

  it('a packet with no source type reports nothing', () => {
    expect(byName('xmp-no-source-type').expected.outcome).toBe('no_provenance_found');
  });

  it('a remote reference is metadata without an AI claim, with a note', () => {
    expect(byName('xmp-remote-reference').expected).toMatchObject({ outcome: 'metadata_without_ai_claim', notes: ['Remote manifest referenced, not fetched.'] });
  });
});
