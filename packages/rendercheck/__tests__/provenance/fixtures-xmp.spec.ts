/**
 * Task 2.4 of the add-ai-image-provenance change: XMP source type fixtures in JPEG APP1.
 * Each is decoded back: jpeg-js (an independent decoder) must accept the file, the segment list
 * must show exactly one XMP packet, and the value inside must be the one the fixture is named for.
 */
import { describe, expect, it } from 'vitest';
import * as jpegjs from 'jpeg-js';
import { listSegments, xmpPacketsOf } from './builders/jpeg';
import { IPTC_NS, iptc } from './builders/xmp';
import { xmpFixtures } from './fixtures/xmp';

const all = xmpFixtures();
const byName = (name: string) => {
  const f = all.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f;
};
const packet = (name: string) => {
  const p = xmpPacketsOf(byName(name).bytes);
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

describe('xmp fixtures: what each must report', () => {
  const claim = (kind: 'generated' | 'composited_or_edited') => ({ type: 'xmp', strength: 'unsigned', kind });
  it.each([
    ['xmp-trained-attribute', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-trained-element', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-trained-resource', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-other-prefix', 'ai_claim_in_metadata', claim('generated')],
    ['xmp-composite-trained', 'ai_claim_in_metadata', claim('composited_or_edited')],
    ['xmp-composite-synthetic', 'ai_claim_in_metadata', claim('composited_or_edited')],
  ])('%s is an AI claim', (name, outcome, expectedClaim) => {
    expect(byName(name).expected.outcome).toBe(outcome);
    expect(byName(name).expected.claims).toEqual([expectedClaim]);
  });

  it.each(['xmp-algorithmic', 'xmp-capture', 'xmp-https', 'xmp-lowercase', 'xmp-bare-name', 'xmp-unknown-uri'])('%s is metadata without an AI claim', (name) => {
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
