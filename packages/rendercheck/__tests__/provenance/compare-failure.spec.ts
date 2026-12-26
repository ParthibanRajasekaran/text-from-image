/** Task 2.4 of the add-provenance-diff change: an unusable side gives a failure, not a report. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, compareReports, reportForTooLarge } from '../../src/provenance';
import { allFixtures } from './fixtures';
import { pairFixtures } from './builders/pairs';
import { compareBytes, made, unusable, xmpClaim } from './helpers/compare';

const fixtures = allFixtures();
const invalid = fixtures.filter((f) => f.expected.outcome === 'invalid');
const good = pairFixtures()[0].original;
const empty = new Uint8Array(0);
const gif = fixtures.find((f) => f.name === 'gif')!.bytes;

describe('unusable input', () => {
  it('provenance-comparison: Unusable original', () => {
    const r = compareBytes(empty, good);
    expect(r).toEqual({ ok: false, side: 'original', reason: checkProvenance(empty).reason });
    expect(checkProvenance(empty).reason).toBe('empty file');
    expect('report_type' in r).toBe(false);
  });

  it('provenance-comparison: Unusable copy', () => {
    const r = compareBytes(good, gif);
    expect(r).toEqual({ ok: false, side: 'processed', reason: checkProvenance(gif).reason });
    expect(checkProvenance(gif).reason).toContain('unsupported format');
    expect('report_type' in r).toBe(false);
  });

  it('provenance-comparison: Both unusable', () => {
    const r = compareBytes(empty, gif);
    expect(r).toEqual({ ok: false, side: 'original', reason: checkProvenance(empty).reason });
    expect(checkProvenance(empty).reason).toBe('empty file');
  });

  it('has fixtures for each reason of the reader', () => {
    const reasons = new Set(invalid.map((f) => f.expected.reason));
    expect(reasons).toContain('empty file');
    expect(reasons).toContain('unsupported format');
    expect(reasons).toContain('malformed container');
  });

  it.each(invalid.map((f) => [f.name, f] as const))('names the side and the reader reason for %s', (_name, f) => {
    const own = checkProvenance(f.bytes);
    expect(own.outcome).toBe('invalid');
    expect(compareBytes(f.bytes, good)).toEqual({ ok: false, side: 'original', reason: own.reason });
    expect(compareBytes(good, f.bytes)).toEqual({ ok: false, side: 'processed', reason: own.reason });
    expect(compareBytes(f.bytes, f.bytes)).toEqual({ ok: false, side: 'original', reason: own.reason });
  });

  it('names a file over the size limit', () => {
    const tooLarge = reportForTooLarge(70 * 1024 * 1024);
    const r = compareReports(tooLarge, made([xmpClaim()]));
    expect(r).toEqual({ ok: false, side: 'original', reason: tooLarge.reason });
    expect(tooLarge.reason).toContain('larger than');
  });

  it('puts the original first when both are unusable, whatever the reasons', () => {
    expect(compareReports(unusable('first'), unusable('second'))).toEqual({ ok: false, side: 'original', reason: 'first' });
    expect(compareReports(made(), unusable('second'))).toEqual({ ok: false, side: 'processed', reason: 'second' });
  });

  it('keeps an unusable side that also listed unreadable signals a failure', () => {
    const f = fixtures.find((x) => x.expected.outcome === 'invalid' && x.expected.unreadableSignals)?.bytes;
    if (f) expect('ok' in compareBytes(f, good)).toBe(true);
  });
});
