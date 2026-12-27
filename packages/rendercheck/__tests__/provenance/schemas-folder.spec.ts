/**
 * Task 3.2 of the add-report-schemas change: the folder comparison schema accepts the report the
 * diff command prints for real directories. Titles follow `provenance-report-schemas: <Scenario name>`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { clone, explain, validate } from './helpers/schemas';
import { folderSamples } from './helpers/schema-fixtures';

beforeAll(() => void folderSamples(), 120_000);

describe('folder comparison schema', () => {
  it('provenance-report-schemas: Folder report validates', () => {
    const samples = folderSamples();
    for (const s of samples) {
      const v = validate('folder', s.value);
      expect(v.ok, `${s.name}: ${explain(v)}`).toBe(true);
    }
    const mixed = samples.find((s) => s.name === 'mixed')!.value;
    expect(mixed.report_type).toBe('provenance_folder_comparison');
    expect(new Set(mixed.pairs.map((p: { headline: string }) => p.headline))).toEqual(new Set(['lost', 'survived', 'changed', 'nothing_to_preserve', 'unusable']));
    expect(mixed.pairs.some((p: { headline: string; side?: string; reason?: string }) => p.headline === 'unusable' && p.side && p.reason)).toBe(true);
    expect(mixed.pairs.some((p: { warnings?: string[] }) => (p.warnings ?? []).length > 0)).toBe(true);
    expect(mixed.only_in_original).toEqual(['only-here.png']);
    expect(mixed.only_in_processed).toEqual(['only-there.jpg']);
    expect(mixed.summary_counts.skipped).toBe(1);
    expect(mixed.summary_counts.unusable).toBe(1);
    expect(samples.find((s) => s.name === 'empty')!.value.pairs).toEqual([]);
  });

  it('provenance-report-schemas: Wrong output fails', () => {
    const base = folderSamples().find((s) => s.name === 'mixed')!.value;
    expect(validate('folder', base).ok).toBe(true);
    const fails = (label: string, mutate: (r: any) => void) => {
      const r = clone(base);
      mutate(r);
      expect(validate('folder', r).ok, label).toBe(false);
    };
    fails('conclusive true', (r) => (r.conclusive = true));
    fails('report_type changed', (r) => (r.report_type = 'provenance_comparison'));
    fails('report_version 2', (r) => (r.report_version = 2));
    fails('pair headline outside the set', (r) => (r.pairs[0].headline = 'probably_lost'));
    fails('pair without a path', (r) => delete r.pairs[0].path);
    fails('unusable side outside the set', (r) => (r.pairs.find((p: { headline: string }) => p.headline === 'unusable').side = 'both'));
    fails('a count that is not a number', (r) => (r.summary_counts.lost = '1'));
    fails('a negative count', (r) => (r.summary_counts.lost = -1));
    for (const key of Object.keys(base.summary_counts)) fails(`count ${key} removed`, (r) => delete r.summary_counts[key]);
    fails('unmatched list not strings', (r) => (r.only_in_original = [1]));
    for (const key of ['report_type', 'report_version', 'conclusive', 'summary', 'notice', 'prohibited_uses', 'summary_counts', 'pairs', 'only_in_original', 'only_in_processed']) {
      fails(`${key} removed`, (r) => delete r[key]);
    }
  });
});
