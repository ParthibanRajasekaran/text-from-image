/** Task 2.5 of the add-provenance-diff change: reading warnings are carried over. */
import { describe, expect, it } from 'vitest';
import { compareReports } from '../../src/provenance';
import { allFixtures } from './fixtures';
import { pairFixtures } from './builders/pairs';
import { c2paClaim, made, plain, reportOf, xmpClaim } from './helpers/compare';

const corpus = allFixtures();
const fixture = (name: string): Uint8Array => corpus.find((f) => f.name === name)!.bytes;
const claim = pairFixtures()[0].original;
const noMetadata = pairFixtures().find((p) => p.name === 'claim-removed')!.processed;
const SIDE_WARNINGS = ['original_scan_incomplete', 'processed_scan_incomplete', 'original_unreadable_signals', 'processed_unreadable_signals'];
const damaged = fixture('c2pa-png-overrun'); // a manifest that cannot be read, nothing else
const stopped = fixture('many-chunks'); // more chunks than the reader looks at: scan_incomplete

describe('reading warnings', () => {
  it('provenance-comparison: Copy with a damaged manifest', () => {
    const r = reportOf(claim, damaged);
    expect(r.headline).toBe('lost');
    expect(r.warnings).toContain('processed_unreadable_signals');
    expect(r.warnings).toEqual(['processed_unreadable_signals']);
  });

  it('provenance-comparison: Original scan stopped early', () => {
    const r = reportOf(stopped, claim);
    expect(r.original.outcome).toBe('no_provenance_found');
    expect(r.headline).toBe('nothing_to_preserve');
    expect(r.warnings).toContain('original_scan_incomplete');
    expect(r.warnings).toEqual(['original_scan_incomplete']);
  });

  it('provenance-comparison: Both sides read fully', () => {
    for (const p of pairFixtures()) {
      const r = reportOf(p.original, p.processed);
      for (const w of SIDE_WARNINGS) expect(r.warnings, `${p.name}: ${w}`).not.toContain(w);
      expect(r.warnings).toEqual([]);
    }
  });

  it('writes each of the four warning texts', () => {
    expect(reportOf(stopped, noMetadata).warnings).toEqual(['original_scan_incomplete']);
    expect(reportOf(noMetadata, stopped).warnings).toEqual(['processed_scan_incomplete']);
    expect(reportOf(damaged, noMetadata).warnings).toEqual(['original_unreadable_signals']);
    expect(reportOf(noMetadata, damaged).warnings).toEqual(['processed_unreadable_signals']);
  });

  it('carries both warnings of one side and every warning of both sides, in a fixed order', () => {
    const both = made([xmpClaim()], { warnings: ['scan_incomplete'], unreadable: [{ kind: 'c2pa', reason: 'x' }] });
    const r = compareReports(both, both);
    if ('ok' in r) throw new Error('unexpected failure');
    expect(r.warnings).toEqual(['original_scan_incomplete', 'processed_scan_incomplete', 'original_unreadable_signals', 'processed_unreadable_signals']);
  });

  it('adds nothing for the other warnings of the reader', () => {
    const noisy = made([xmpClaim()], { warnings: ['trailing_data', 'embedded_image_not_scanned', 'ingredients_not_scanned', 'Remote manifest referenced, not fetched.'] });
    const r = compareReports(noisy, noisy);
    if ('ok' in r) throw new Error('unexpected failure');
    expect(r.warnings).toEqual([]);
  });

  it('keeps the warning on a lost and on a survived headline alike', () => {
    expect(reportOf(claim, damaged).headline).toBe('lost');
    const survivedWithDoubt = compareReports(made([xmpClaim()]), made([xmpClaim()], { unreadable: [{ kind: 'c2pa', reason: 'x' }] }));
    if ('ok' in survivedWithDoubt) throw new Error('unexpected failure');
    expect(survivedWithDoubt.headline).toBe('survived');
    expect(survivedWithDoubt.warnings).toEqual(['processed_unreadable_signals']);
  });

  it('has no warning on a clean pair of hand-made reports', () => {
    const r = compareReports(made([c2paClaim(), plain('xmp')]), made([c2paClaim()]));
    if ('ok' in r) throw new Error('unexpected failure');
    expect(r.warnings).toEqual([]);
  });
});
