/** Scenarios of the bound-provenance-work change: whole-file work bounds and CDATA source types. */
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { checkProvenance, compareReports } from '../../src/provenance';
import { chunk, itxtChunk, simplePng, ztxtRaw } from './builders/png';
import { manifest, manifestStore } from './builders/jumbf';
import { readTextChunk, INFLATE_BUDGET_REASON } from '../../src/provenance/pngtext';
import { REMOTE_MANIFEST_NOTE } from '../../src/provenance/assess';
import { iptc, xmpPacket } from './builders/xmp';

const TRAINED = iptc('trainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');
const BUDGET_REASON = INFLATE_BUDGET_REASON;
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

describe('damaged chunk charge', () => {
  it('is never below what the chunk produced', () => {
    // 1 MiB of zeros deflates to about 1 KiB: the most a chunk can expand, so the charge must be the cap
    const zeros = Uint8Array.from(zlib.deflateSync(Buffer.alloc(1024 * 1024), { level: 9 }));
    zeros[zeros.length - 1] ^= 0xff;
    const budget = { remaining: 32 * 1024 * 1024 };
    expect(readTextChunk('zTXt', ztxtRaw('k', zeros).subarray(8, -4), budget)).toEqual({ ok: false, reason: 'damaged compressed text' });
    expect(32 * 1024 * 1024 - budget.remaining).toBeGreaterThanOrEqual(1024 * 1024);
  });

  it('never takes the budget below zero', () => {
    const data = ztxtRaw('k', damagedMiB()).subarray(8, -4);
    const budget = { remaining: 1_045_000 }; // above what the chunk produces, below the cap
    expect(readTextChunk('zTXt', data, budget)).toEqual({ ok: false, reason: 'damaged compressed text' });
    expect(budget.remaining).toBeGreaterThanOrEqual(0);
  });

  it('is small for a tiny damaged stream, so harmless damage does not end the scan', () => {
    const tiny = Uint8Array.of(0x78, 0x9c, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff);
    const r = checkProvenance(simplePng({ before: Array.from({ length: 300 }, (_, i) => ztxtRaw(`k${i}`, tiny)) }));
    expect(r.unreadable_signals.every((u) => u.reason !== BUDGET_REASON)).toBe(true);
    expect(r.warnings).not.toContain('scan_incomplete');
  });

  it('is nothing for data that fails at the zlib header, so garbage cannot starve a later claim', () => {
    const garbage = new Uint8Array(1500).fill(0xff);
    const claim = itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: TRAINED }));
    const r = checkProvenance(simplePng({ before: [...Array.from({ length: 200 }, (_, i) => ztxtRaw(`g${i}`, garbage)), claim, itxtChunk('parameters', 'x', true)] }));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.warnings).not.toContain('scan_incomplete');
  });
});

describe('listed claims past the cap', () => {
  it('ai-image-provenance: Summary matches claims past the cap', () => {
    const many = itxtChunk('XML:com.adobe.xmp', xmpPacket({ extraChildren: sourceTypes([...Array.from({ length: 1500 }, () => CAMERA), TRAINED]) }));
    const store = manifestStore(manifest({ actions: [{ action: 'c2pa.created', digitalSourceType: TRAINED }] }));
    const r = checkProvenance(simplePng({ before: [many, chunk('caBX', store)] }));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.signals.some((s) => s.type === 'xmp' && s.ai_claim)).toBe(true);
    expect(r.signals.some((s) => s.type === 'c2pa' && s.ai_claim)).toBe(true);
    expect(r.summary).toContain('Manifest present, signature not validated.');
    expect(r.warnings).toContain('signals_not_all_listed');
    expect(r.signals.length).toBeLessThanOrEqual(1002);
  });

  it('lists warnings in a fixed order', () => {
    const many = itxtChunk('XML:com.adobe.xmp', xmpPacket({ extraChildren: sourceTypes(Array.from({ length: 1500 }, () => CAMERA)) }));
    const damaged = damagedMiB();
    const r = checkProvenance(simplePng({ before: [many, ...Array.from({ length: 60 }, (_, i) => ztxtRaw(`k${i}`, damaged))] }));
    expect(r.warnings.slice(0, 2)).toEqual(['scan_incomplete', 'signals_not_all_listed']);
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

  it('does not let a CDATA section complete a reference that was opened before it', () => {
    const r = checkProvenance(xmpPng(xmpPacket({ value: '&#x<![CDATA[41;]]>', form: 'element' })));
    expect(r.untrusted_data[0].text).toBe('&#x41;');
  });

  it('reads CDATA in a provenance element as a remote manifest reference', () => {
    const r = checkProvenance(xmpPng(xmpPacket({ value: CAMERA, form: 'element', extraChildren: '<dcterms:provenance><![CDATA[https://example.test/m.c2pa]]></dcterms:provenance>' })));
    expect(r.warnings).toContain(REMOTE_MANIFEST_NOTE);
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
