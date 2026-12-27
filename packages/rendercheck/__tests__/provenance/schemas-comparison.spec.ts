/**
 * Task 3.1 of the add-report-schemas change: the comparison schema accepts the real comparison of
 * every pair fixture and of hand-made reports that reach every kind of signal change.
 * Titles follow `provenance-report-schemas: <Scenario name>`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { clone, explain, validate } from './helpers/schemas';
import { comparisonSamples } from './helpers/schema-fixtures';

beforeAll(() => void comparisonSamples(), 120_000);

describe('comparison schema', () => {
  it('provenance-report-schemas: Every headline validates', () => {
    const samples = comparisonSamples();
    expect([...new Set(samples.map((s) => s.value.headline))].sort()).toEqual(['changed', 'lost', 'nothing_to_preserve', 'survived']);
    for (const s of samples) {
      const v = validate('comparison', s.value);
      expect(v.ok, `${s.name}: ${explain(v)}`).toBe(true);
    }
    const changes = samples.flatMap((s) => s.value.signals);
    expect([...new Set(changes.map((c: { change: string }) => c.change))].sort()).toEqual(['added', 'changed', 'kept', 'lost']);
    expect(changes.some((c: { differs?: string[] }) => c.differs?.includes('ai_claim'))).toBe(true);
    expect(changes.some((c: { differs?: string[] }) => c.differs?.includes('claim_kind'))).toBe(true);
    expect(changes.some((c: { differs?: string[] }) => c.differs?.includes('claim_strength'))).toBe(true);
    const warnings = new Set(samples.flatMap((s) => s.value.warnings));
    for (const w of ['original_scan_incomplete', 'processed_scan_incomplete', 'original_unreadable_signals', 'processed_unreadable_signals']) expect(warnings.has(w), w).toBe(true);
    expect(new Set(samples.map((s) => s.value.original.outcome)).size).toBeGreaterThan(1);
  });

  it('provenance-report-schemas: Wrong output fails', () => {
    const base = comparisonSamples().find((s) => s.name === 'every-change-kind')!.value;
    expect(validate('comparison', base).ok).toBe(true);
    const fails = (label: string, mutate: (r: any) => void) => {
      const r = clone(base);
      mutate(r);
      expect(validate('comparison', r).ok, label).toBe(false);
    };
    fails('conclusive true', (r) => (r.conclusive = true));
    fails('headline outside the four', (r) => (r.headline = 'probably_lost'));
    fails('report_type changed', (r) => (r.report_type = 'provenance_report'));
    fails('report_version 2', (r) => (r.report_version = 2));
    fails('side outcome outside the four', (r) => (r.original.outcome = 'is_ai'));
    fails('change outside the four', (r) => (r.signals[0].change = 'moved'));
    fails('differs value outside the set', (r) => (r.signals.find((c: { change: string }) => c.change === 'changed').differs = ['pixels']));
    fails('side ai_claim not a boolean', (r) => (r.signals[0].original.ai_claim = 1));
    fails('warnings not strings', (r) => (r.warnings = [1]));
    for (const key of ['report_type', 'report_version', 'headline', 'conclusive', 'summary', 'notice', 'prohibited_uses', 'original', 'processed', 'signals', 'warnings']) {
      fails(`${key} removed`, (r) => delete r[key]);
    }
    fails('entry without change', (r) => delete r.signals[0].change);
    fails('entry without type', (r) => delete r.signals[0].type);
  });
});
