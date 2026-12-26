/** Task 2.1 of the add-provenance-diff change: the shape of the comparison report. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, compareReports } from '../../src/provenance';
import { NOTICE, PROHIBITED_USES } from '../../src/provenance/report';
import { pairFixtures } from './builders/pairs';
import { c2paClaim, made, plain, reportOf, textClaim, xmpClaim } from './helpers/compare';

const pair = (name: string) => pairFixtures().find((p) => p.name === name)!;
const FIELDS = ['conclusive', 'headline', 'notice', 'original', 'processed', 'prohibited_uses', 'report_type', 'report_version', 'signals', 'summary', 'warnings'];

describe('comparison report: fixed fields', () => {
  it('provenance-comparison: Fields present', () => {
    const p = pair('same-claim');
    const r = reportOf(p.original, p.processed);
    expect(Object.keys(r).sort()).toEqual(FIELDS);
    expect(r.report_type).toBe('provenance_comparison');
    expect(r.report_version).toBe(1);
    expect(r.conclusive).toBe(false);
    expect(typeof r.headline).toBe('string');
    expect(typeof r.summary).toBe('string');
    expect(r.summary.length).toBeGreaterThan(0);
    expect(Array.isArray(r.signals)).toBe(true);
    expect(Array.isArray(r.warnings)).toBe(true);
  });

  it('has the fixed fields for every pair builder', () => {
    for (const p of pairFixtures()) {
      const r = reportOf(p.original, p.processed);
      expect(Object.keys(r).sort()).toEqual(FIELDS);
      expect(r.report_type).toBe('provenance_comparison');
      expect(r.report_version).toBe(1);
      expect(r.conclusive).toBe(false);
    }
  });

  it('has the fixed fields for hand-made reports', () => {
    const r = compareReports(made([xmpClaim()]), made([c2paClaim(), textClaim(), plain('xmp')]));
    expect(Object.keys(r).sort()).toEqual(FIELDS);
    expect('ok' in r).toBe(false);
  });

  it('provenance-comparison: Same fixed texts', () => {
    const p = pair('same-claim');
    const r = reportOf(p.original, p.processed);
    const single = checkProvenance(p.original);
    expect(r.notice).toBe(single.notice);
    expect(r.prohibited_uses).toBe(single.prohibited_uses);
    expect(r.notice).toBe(NOTICE);
    expect(r.prohibited_uses).toBe(PROHIBITED_USES);
    const hand = compareReports(made(), made());
    expect('ok' in hand).toBe(false);
    if (!('ok' in hand)) {
      expect(hand.notice).toBe(NOTICE);
      expect(hand.prohibited_uses).toBe(PROHIBITED_USES);
    }
  });

  it('provenance-comparison: Side outcomes', () => {
    const p = pair('claim-removed');
    const r = reportOf(p.original, p.processed);
    expect(r.original).toEqual({ outcome: 'ai_claim_in_metadata' });
    expect(r.processed).toEqual({ outcome: 'no_provenance_found' });
  });

  it('holds only the outcome for each side', () => {
    const r = reportOf(pair('extra-plain-signal-in-copy').original, pair('extra-plain-signal-in-copy').processed);
    expect(Object.keys(r.original)).toEqual(['outcome']);
    expect(Object.keys(r.processed)).toEqual(['outcome']);
    const noClaim = pair('original-without-claim');
    expect(reportOf(noClaim.original, noClaim.processed).original.outcome).toBe('metadata_without_ai_claim');
  });
});
