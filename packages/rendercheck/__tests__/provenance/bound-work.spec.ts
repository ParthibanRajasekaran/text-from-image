/** Scenarios of the bound-provenance-work change: whole-file work bounds and CDATA source types. */
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { checkProvenance, compareReports } from '../../src/provenance';
import { itxtChunk, simplePng, ztxtRaw } from './builders/png';
import { iptc, xmpPacket } from './builders/xmp';

const TRAINED = iptc('trainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');
const BUDGET_REASON = 'inflate budget for the file is used up';
const xmpPng = (packet: string) => simplePng({ before: [itxtChunk('XML:com.adobe.xmp', packet)] });
const sourceTypes = (values: string[]) => values.map((v) => `<Iptc4xmpExt:DigitalSourceType>${v}</Iptc4xmpExt:DigitalSourceType>`).join('');

/** About 1 MiB once inflated, about 1 KiB compressed, with the last byte of the zlib stream flipped. */
function damagedMiB(): Uint8Array {
  const block = crypto.randomBytes(512);
  const deflated = Uint8Array.from(zlib.deflateSync(Buffer.concat(Array.from({ length: 2040 }, () => block)), { level: 9 }));
  deflated[deflated.length - 1] ^= 0xff;
  return deflated;
}

describe('ai-image-provenance: whole-file work', () => {
  it('ai-image-provenance: Damaged chunks use the budget', () => {
    const damaged = damagedMiB();
    expect(() => zlib.inflateSync(damaged)).toThrow();
    const bytes = simplePng({ before: Array.from({ length: 60 }, (_, i) => ztxtRaw(`k${i}`, damaged)) });
    const r = checkProvenance(bytes);
    const reasons = r.unreadable_signals.map((u) => u.reason);
    expect(reasons.filter((x) => x === BUDGET_REASON).length).toBeGreaterThanOrEqual(20);
    expect(reasons[0]).toBe('damaged compressed text');
    expect(r.warnings).toContain('scan_incomplete');
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('ai-image-provenance: Many unreadable signals', () => {
    const bytes = simplePng({ before: Array.from({ length: 9000 }, (_, i) => ztxtRaw(`k${i}`, Uint8Array.of(0x78, 0x9c, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff))) });
    const r = checkProvenance(bytes);
    expect(r.unreadable_signals).toHaveLength(101);
    expect(r.unreadable_signals[100].reason).toMatch(/^8,?900 more unreadable signals not listed/);
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('ai-image-provenance: Signals over the listing cap', () => {
    const r = checkProvenance(xmpPng(xmpPacket({ extraChildren: sourceTypes(Array.from({ length: 5000 }, () => CAMERA)) })));
    expect(r.signals).toHaveLength(1000);
    expect(r.warnings).toContain('signals_not_all_listed');
    expect(r.outcome).toBe('metadata_without_ai_claim');
    expect(r.warnings).not.toContain('scan_incomplete');
  });

  it('ai-image-provenance: Claim past the listing cap is still listed', () => {
    const values = [...Array.from({ length: 4999 }, () => CAMERA), TRAINED];
    const r = checkProvenance(xmpPng(xmpPacket({ extraChildren: sourceTypes(values) })));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.signals.some((s) => s.ai_claim)).toBe(true);
    expect(r.signals.length).toBeLessThanOrEqual(1001);
    expect(r.warnings).toContain('signals_not_all_listed');
  });

  it('a report under the cap carries no listing warning', () => {
    const r = checkProvenance(xmpPng(xmpPacket({ extraChildren: sourceTypes([CAMERA, CAMERA]) })));
    expect(r.signals).toHaveLength(2);
    expect(r.warnings).not.toContain('signals_not_all_listed');
  });
});

describe('provenance-comparison: capped reports', () => {
  it('provenance-comparison: Report with unlisted signals', () => {
    const capped = checkProvenance(xmpPng(xmpPacket({ extraChildren: sourceTypes(Array.from({ length: 3000 }, () => CAMERA)) })));
    const plain = checkProvenance(xmpPng(xmpPacket({ value: CAMERA })));
    const r = compareReports(capped, plain);
    expect(r.warnings).toContain('original_scan_incomplete');
    expect(r.warnings).not.toContain('processed_scan_incomplete');
    expect(compareReports(plain, plain).warnings).not.toContain('original_scan_incomplete');
  });
});

describe('ai-image-provenance: CDATA source types', () => {
  it('ai-image-provenance: CDATA claim', () => {
    const plain = checkProvenance(xmpPng(xmpPacket({ value: TRAINED, form: 'element' })));
    const wrapped = checkProvenance(xmpPng(xmpPacket({ value: `<![CDATA[${TRAINED}]]>`, form: 'element' })));
    expect(plain.outcome).toBe('ai_claim_in_metadata');
    expect(wrapped.outcome).toBe('ai_claim_in_metadata');
    expect(wrapped.signals).toEqual(plain.signals);
    // mixed with plain text in the same element, and split over two sections
    const mixed = checkProvenance(xmpPng(xmpPacket({ value: `http://cv.iptc.org/newscodes/<![CDATA[digitalsourcetype/]]>trained<![CDATA[AlgorithmicMedia]]>`, form: 'element' })));
    expect(mixed.outcome).toBe('ai_claim_in_metadata');
  });

  it('ai-image-provenance: CDATA is literal', () => {
    const r = checkProvenance(xmpPng(xmpPacket({ value: '<![CDATA[x&amp;y]]>', form: 'element' })));
    expect(r.untrusted_data[0].text).toBe('x&amp;y');
    expect(r.outcome).toBe('metadata_without_ai_claim');
    // reference decoding still applies outside CDATA
    const plain = checkProvenance(xmpPng(xmpPacket({ value: 'x&amp;y', form: 'element' })));
    expect(plain.untrusted_data[0].text).toBe('x&y');
  });

  it('an unterminated CDATA section still makes the packet unreadable', () => {
    const r = checkProvenance(xmpPng(xmpPacket({ value: `<![CDATA[${TRAINED}`, form: 'element' })));
    expect(r.unreadable_signals.some((u) => /CDATA/.test(u.reason))).toBe(true);
  });

  it('CDATA outside a source type element is ignored as before', () => {
    const r = checkProvenance(xmpPng(xmpPacket({ value: CAMERA, form: 'element', extraChildren: `<dc:description><![CDATA[${TRAINED}]]></dc:description>` })));
    expect(r.outcome).toBe('metadata_without_ai_claim');
  });
});
