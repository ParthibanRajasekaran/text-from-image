/**
 * Task 2.5 of the add-ai-image-provenance change: JPEG structure and hostile XMP fixtures.
 * jpeg-js must still decode the well-formed ones, and the segment walker shows what each file holds.
 */
import { describe, expect, it } from 'vitest';
import * as jpegjs from 'jpeg-js';
import { XMP_HEADER, listSegments, xmpPacketsOf } from './builders/jpeg';
import { iptc } from './builders/xmp';
import { jpegFixtures } from './fixtures/jpeg';

const all = jpegFixtures();
const byName = (name: string) => {
  const f = all.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f;
};
const markers = (name: string) => listSegments(byName(name).bytes).segments.map((s) => s.marker.toString(16));

describe('jpeg fixtures: the set', () => {
  it('has every fixture task 2.5 asks for', () => {
    expect(all.map((f) => f.name).sort()).toEqual(
      ['jpeg-after-eoi', 'jpeg-exif-only', 'jpeg-mpf', 'jpeg-truncated-mid-segment', 'xmp-cdata', 'xmp-comment', 'xmp-doctype', 'xmp-entity', 'xmp-two-packets'].sort(),
    );
  });

  it('is the same every time', () => {
    const again = jpegFixtures();
    for (const f of all) expect(Buffer.from(again.find((x) => x.name === f.name)!.bytes).equals(Buffer.from(f.bytes)), f.name).toBe(true);
  });
});

describe('jpeg fixtures: hostile XMP', () => {
  it('xmp-comment has the AI term exactly once, and only inside an XML comment', () => {
    const p = xmpPacketsOf(byName('xmp-comment').bytes)[0];
    const term = iptc('trainedAlgorithmicMedia');
    const open = p.indexOf('<!--');
    const close = p.indexOf('-->', open);
    expect(open).toBeGreaterThan(-1);
    expect(close).toBeGreaterThan(open);
    const at = p.indexOf(term);
    expect(at).toBeGreaterThan(open);
    expect(at).toBeLessThan(close);
    expect(p.indexOf(term, at + 1)).toBe(-1);
    expect(byName('xmp-comment').expected.outcome).toBe('no_provenance_found');
  });

  it('xmp-cdata has the AI term exactly once, and only inside a CDATA section', () => {
    const p = xmpPacketsOf(byName('xmp-cdata').bytes)[0];
    const term = iptc('trainedAlgorithmicMedia');
    const open = p.indexOf('<![CDATA[');
    const close = p.indexOf(']]>', open);
    expect(open).toBeGreaterThan(-1);
    expect(close).toBeGreaterThan(open);
    const at = p.indexOf(term);
    expect(at).toBeGreaterThan(open);
    expect(at).toBeLessThan(close);
    expect(p.indexOf(term, at + 1)).toBe(-1);
    expect(byName('xmp-cdata').expected.outcome).toBe('no_provenance_found');
  });

  it('xmp-doctype has a DOCTYPE and no ENTITY', () => {
    const p = xmpPacketsOf(byName('xmp-doctype').bytes)[0];
    expect(p).toContain('<!DOCTYPE');
    expect(p).not.toContain('<!ENTITY');
    expect(byName('xmp-doctype').expected).toMatchObject({ outcome: 'no_provenance_found', unreadableSignals: ['xmp'] });
  });

  it('xmp-entity declares and uses an entity, the start of a billion-laughs packet', () => {
    const p = xmpPacketsOf(byName('xmp-entity').bytes)[0];
    expect(p).toContain('<!ENTITY');
    expect(p).toMatch(/&\w+;/);
    expect(byName('xmp-entity').expected).toMatchObject({ outcome: 'no_provenance_found', unreadableSignals: ['xmp'] });
  });

  it('xmp-two-packets has two XMP segments, a non-claim first and an AI claim second', () => {
    const packets = xmpPacketsOf(byName('xmp-two-packets').bytes);
    expect(packets).toHaveLength(2);
    expect(packets[0]).toContain(iptc('digitalCapture'));
    expect(packets[1]).toContain(iptc('trainedAlgorithmicMedia'));
    expect(byName('xmp-two-packets').expected).toMatchObject({ outcome: 'ai_claim_in_metadata', signalCount: 2 });
  });
});

describe('jpeg fixtures: structure', () => {
  it('jpeg-mpf has an APP2 segment that starts with the MPF identifier', () => {
    const app2 = listSegments(byName('jpeg-mpf').bytes).segments.filter((s) => s.marker === 0xe2);
    expect(app2).toHaveLength(1);
    expect(Buffer.from(app2[0].data.subarray(0, 4)).toString('latin1')).toBe('MPF\0');
    expect(byName('jpeg-mpf').expected).toMatchObject({ outcome: 'no_provenance_found', warnings: ['embedded_image_not_scanned'] });
    expect(jpegjs.decode(byName('jpeg-mpf').bytes, { useTArray: true }).width).toBe(8);
  });

  it('jpeg-exif-only holds generator settings in EXIF and nothing in XMP', () => {
    const app1 = listSegments(byName('jpeg-exif-only').bytes).segments.filter((s) => s.marker === 0xe1);
    expect(app1).toHaveLength(1);
    expect(Buffer.from(app1[0].data.subarray(0, 6)).toString('latin1')).toBe('Exif\0\0');
    expect(Buffer.from(app1[0].data).toString('latin1')).toMatch(/Steps: \d+, Sampler: /);
    expect(xmpPacketsOf(byName('jpeg-exif-only').bytes)).toEqual([]);
    expect(byName('jpeg-exif-only').expected.outcome).toBe('no_provenance_found');
    expect(jpegjs.decode(byName('jpeg-exif-only').bytes, { useTArray: true }).width).toBe(8);
  });

  it('jpeg-after-eoi has bytes after the end marker', () => {
    const r = listSegments(byName('jpeg-after-eoi').bytes);
    expect(r.error).toBeUndefined();
    expect(r.eoiAt).toBeGreaterThan(0);
    expect(r.trailing.length).toBeGreaterThan(0);
    expect(byName('jpeg-after-eoi').expected).toMatchObject({ outcome: 'no_provenance_found', warnings: ['trailing_data'] });
  });

  it('jpeg-truncated-mid-segment keeps its XMP segment and is cut inside the next segment', () => {
    const f = byName('jpeg-truncated-mid-segment');
    expect(xmpPacketsOf(f.bytes)).toHaveLength(1);
    expect(xmpPacketsOf(f.bytes)[0]).toContain(iptc('digitalCapture'));
    const r = listSegments(f.bytes);
    expect(r.error).toBe('segment length past end of file');
    expect(markers('jpeg-truncated-mid-segment')).toContain('e1');
    expect(f.expected).toMatchObject({ outcome: 'metadata_without_ai_claim', warnings: ['scan_incomplete'] });
  });

  it('every well-formed fixture carries the XMP header exactly where the walker expects it', () => {
    for (const name of ['xmp-comment', 'xmp-cdata', 'xmp-two-packets']) {
      for (const s of listSegments(byName(name).bytes).segments.filter((x) => x.marker === 0xe1)) {
        expect(Buffer.from(s.data.subarray(0, XMP_HEADER.length)).toString('latin1'), name).toBe(XMP_HEADER);
      }
    }
  });
});
