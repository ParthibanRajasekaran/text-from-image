/**
 * Task 2.1 of the add-report-schemas change: the provenance report schema accepts the real report
 * of every fixture, covers all four outcomes, and refuses corrupted reports.
 * Titles follow `provenance-report-schemas: <Scenario name>`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { clone, explain, validate } from './helpers/schemas';
import { reportSamples } from './helpers/schema-fixtures';

const outcomes = ['ai_claim_in_metadata', 'invalid', 'metadata_without_ai_claim', 'no_provenance_found'];

// building every fixture file can take a while on a busy machine
beforeAll(() => void reportSamples(), 120_000);

describe('provenance report schema', () => {
  it('provenance-report-schemas: Every outcome validates', () => {
    const samples = reportSamples();
    expect([...new Set(samples.map((s) => s.value.outcome))].sort()).toEqual(outcomes);
    for (const s of samples) {
      const v = validate('report', s.value);
      expect(v.ok, `${s.name}: ${explain(v)}`).toBe(true);
    }
    // the shapes the schema has to cope with are all present in the samples
    const all = samples.map((s) => s.value);
    expect(all.some((r) => r.signals.some((x: { type: string }) => x.type === 'c2pa'))).toBe(true);
    expect(all.some((r) => r.signals.some((x: { type: string }) => x.type === 'xmp'))).toBe(true);
    expect(all.some((r) => r.signals.some((x: { type: string }) => x.type === 'png-text'))).toBe(true);
    expect(all.some((r) => r.unreadable_signals.length > 0)).toBe(true);
    expect(all.some((r) => r.warnings.length > 0)).toBe(true);
    expect(all.some((r) => r.untrusted_data.length > 0)).toBe(true);
    expect(all.some((r) => r.untrusted_data_truncated === true)).toBe(true);
    expect(all.some((r) => typeof r.reason === 'string')).toBe(true);
    expect(all.some((r) => r.signals.some((x: { description?: string }) => typeof x.description === 'string'))).toBe(true);
  });

  it('provenance-report-schemas: Wrong output fails', () => {
    const base = reportSamples().find((s) => s.value.outcome === 'ai_claim_in_metadata' && s.value.signals.length > 0 && s.value.untrusted_data.length > 0)!.value;
    expect(validate('report', base).ok).toBe(true);
    const fails = (label: string, mutate: (r: any) => void) => {
      const r = clone(base);
      mutate(r);
      expect(validate('report', r).ok, label).toBe(false);
    };
    fails('conclusive true', (r) => (r.conclusive = true));
    fails('conclusive missing', (r) => delete r.conclusive);
    fails('outcome outside the four', (r) => (r.outcome = 'is_ai'));
    fails('report_version 2', (r) => (r.report_version = 2));
    fails('summary not a string', (r) => (r.summary = 5));
    fails('signals not an array', (r) => (r.signals = {}));
    fails('signal type outside the set', (r) => (r.signals[0].type = 'exif'));
    fails('signal ai_claim not a boolean', (r) => (r.signals[0].ai_claim = 'yes'));
    fails('claim strength outside the set', (r) => (r.signals[0].claim_strength = 'signed'));
    fails('claim kind outside the set', (r) => (r.signals[0].claim_kind = 'photo'));
    fails('validation value outside the set', (r) => (r.signals[0].validation = 'performed'));
    fails('untrusted entry without truncated', (r) => delete r.untrusted_data[0].truncated);
    fails('truncated flag not a boolean', (r) => (r.untrusted_data_truncated = 'no'));
    fails('unreadable entry without a reason', (r) => (r.unreadable_signals = [{ kind: 'xmp' }]));
    fails('warning not a string', (r) => (r.warnings = [1]));
    // every required key, removed one at a time
    for (const key of ['report_version', 'outcome', 'conclusive', 'summary', 'notice', 'prohibited_uses', 'signals', 'unreadable_signals', 'warnings', 'untrusted_data', 'untrusted_data_truncated']) {
      fails(`${key} removed`, (r) => delete r[key]);
    }
    // the reason belongs to invalid reports and to no other
    fails('reason on a report that is not invalid', (r) => (r.reason = 'something'));
    const invalid = clone(reportSamples().find((s) => s.value.outcome === 'invalid')!.value);
    expect(validate('report', invalid).ok).toBe(true);
    delete invalid.reason;
    expect(validate('report', invalid).ok, 'invalid without a reason').toBe(false);
  });
});
