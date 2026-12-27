/**
 * Tasks 2.1, 2.2 and 3.3 of the add-report-schemas change: the invariants every schema states, and
 * the guards that keep a schema and the code from drifting apart. Titles follow
 * `provenance-report-schemas: <Scenario name>`. Each test runs over every published schema.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import path from 'node:path';
import { SCHEMA_NAMES, allPropertyNames, clone, declaredPaths, enumAt, explain, loadSchema, missingRequired, unionMembers, validate, walkKeys, type SchemaName } from './helpers/schemas';
import { samplesFor } from './helpers/schema-fixtures';

const NAMES: SchemaName[] = SCHEMA_NAMES;
const SRC = path.join(__dirname, '..', '..', 'src', 'provenance');
const REPORT_TS = path.join(SRC, 'report.ts');
const COMPARE_TS = path.join(SRC, 'compare.ts');
const sorted = (a: unknown[]) => [...a].map(String).sort();

/** The enum of each closed property, with the values the code defines for it. */
function enumTable(name: SchemaName): Array<[string, string[]]> {
  const outcome = unionMembers(REPORT_TS, 'Outcome');
  const type = unionMembers(REPORT_TS, 'SignalType');
  const strength = unionMembers(REPORT_TS, 'ClaimStrength');
  const kind = unionMembers(REPORT_TS, 'ClaimKind');
  const headline = unionMembers(COMPARE_TS, 'Headline');
  if (name === 'report') {
    return [
      ['outcome', outcome],
      ['signals[].type', type],
      ['signals[].claim_strength', strength],
      ['signals[].claim_kind', kind],
      ['signals[].validation', ['not_performed']],
    ];
  }
  if (name === 'comparison') {
    return [
      ['headline', headline],
      ['original.outcome', outcome],
      ['processed.outcome', outcome],
      ['signals[].change', unionMembers(COMPARE_TS, 'SignalChangeKind')],
      ['signals[].type', type],
      ['signals[].differs[]', unionMembers(COMPARE_TS, 'ComparedField')],
      ['signals[].original.claim_kind', kind],
      ['signals[].original.claim_strength', strength],
      ['signals[].processed.claim_kind', kind],
      ['signals[].processed.claim_strength', strength],
    ];
  }
  return [
    ['pairs[].headline', [...headline, 'unusable']],
    ['pairs[].side', ['original', 'processed']],
  ];
}

// building every fixture file can take a while on a busy machine
beforeAll(() => NAMES.forEach((n) => samplesFor(n)), 120_000);

describe('conclusive and closed values', () => {
  it('provenance-report-schemas: Conclusive is false in the schema', () => {
    for (const name of NAMES) {
      const schema = loadSchema(name);
      expect(schema.properties.conclusive, name).toEqual(expect.objectContaining({ const: false }));
      expect(schema.required, name).toContain('conclusive');
      for (const s of samplesFor(name)) {
        const v = validate(name, { ...clone(s.value), conclusive: true });
        expect(v.ok, `${name}/${s.name} with conclusive true`).toBe(false);
      }
    }
  });

  it('provenance-report-schemas: Outcome and headline values are closed', () => {
    const outcomes = ['ai_claim_in_metadata', 'invalid', 'metadata_without_ai_claim', 'no_provenance_found'];
    const headlines = ['changed', 'lost', 'nothing_to_preserve', 'survived'];
    for (const name of NAMES) {
      const schema = loadSchema(name);
      if (name === 'report') expect(sorted(enumAt(schema, 'outcome'))).toEqual(outcomes);
      if (name === 'comparison') {
        expect(sorted(enumAt(schema, 'headline'))).toEqual(headlines);
        expect(sorted(enumAt(schema, 'original.outcome'))).toEqual(outcomes);
        expect(sorted(enumAt(schema, 'processed.outcome'))).toEqual(outcomes);
      }
      if (name === 'folder') expect(sorted(enumAt(schema, 'pairs[].headline'))).toEqual([...headlines, 'unusable'].sort());
      // a value outside the set is refused wherever the set is used
      const sample = clone(samplesFor(name)[0].value);
      if (name === 'report') sample.outcome = 'probably_ai';
      if (name === 'comparison') sample.headline = 'probably_lost';
      if (name === 'folder') sample.pairs = [{ path: 'a.png', headline: 'probably_lost' }];
      expect(validate(name, sample).ok, name).toBe(false);
    }
  });
});

describe('no score property', () => {
  it('provenance-report-schemas: No score property', () => {
    const banned = /score|confidence|probability|likelihood|is_ai|isai/i;
    for (const name of NAMES) {
      const names = allPropertyNames(loadSchema(name));
      expect(names.length, name).toBeGreaterThan(5);
      expect(names.filter((n) => banned.test(n)), name).toEqual([]);
    }
    // the scan itself catches a planted property
    const planted = clone(loadSchema('report'));
    planted.properties.confidence = { type: 'number' };
    expect(allPropertyNames(planted).filter((n) => banned.test(n))).toEqual(['confidence']);
    const nested = clone(loadSchema('report'));
    nested.$defs.signal.properties.is_ai = { type: 'boolean' };
    expect(allPropertyNames(nested).filter((n) => banned.test(n))).toEqual(['is_ai']);
  });
});

describe('schema and code cannot drift', () => {
  it('provenance-report-schemas: Emitted keys are declared', () => {
    for (const name of NAMES) {
      const schema = loadSchema(name);
      const seen = new Set<string>();
      for (const s of samplesFor(name)) {
        const w = walkKeys(s.value, schema);
        expect(w.undeclared, `${name}/${s.name}`).toEqual([]);
        w.seen.forEach((p) => seen.add(p));
      }
      // a declared key that no output ever has is a dead declaration
      expect(declaredPaths(schema).filter((p) => !seen.has(p)), `${name}: declared but never emitted`).toEqual([]);
    }
  });

  it('the drift guards catch a planted key and a removed declaration', () => {
    const name: SchemaName = 'report';
    const schema = loadSchema(name);
    const sample = clone(samplesFor(name).find((s) => (s.value.signals ?? []).length > 0)!.value);
    // the code emits a key the schema does not declare
    const withExtra = clone(sample);
    withExtra.signals[0].undeclared_key = 1;
    withExtra.undeclared_top = true;
    expect(walkKeys(withExtra, schema).undeclared.sort()).toEqual(['signals[].undeclared_key', 'undeclared_top']);
    // the schema stops declaring a key the code emits
    const trimmed = clone(schema);
    delete trimmed.$defs.signal.properties.claim_kind;
    delete trimmed.properties.notice;
    expect(walkKeys(sample, trimmed).undeclared).toEqual(expect.arrayContaining(['signals[].claim_kind', 'notice']));
  });

  it('provenance-report-schemas: Required keys are always present', () => {
    for (const name of NAMES) {
      const schema = loadSchema(name);
      expect(schema.required.length, name).toBeGreaterThan(5);
      for (const s of samplesFor(name)) expect(missingRequired(s.value, schema), `${name}/${s.name}`).toEqual([]);
      // removing a required key from an output is seen by both checks
      const broken = clone(samplesFor(name)[0].value);
      delete broken[schema.required[0]];
      expect(missingRequired(broken, schema)).toEqual([schema.required[0]]);
      expect(validate(name, broken).ok).toBe(false);
    }
  });

  it('provenance-report-schemas: Enums equal the code', () => {
    for (const name of NAMES) {
      const schema = loadSchema(name);
      for (const [at, code] of enumTable(name)) {
        expect(sorted(enumAt(schema, at)), `${name}: ${at}`).toEqual(sorted(code));
      }
    }
    // changing one value in a schema makes the comparison fail
    const changed = clone(loadSchema('report'));
    changed.properties.outcome.enum = changed.properties.outcome.enum.filter((v: string) => v !== 'invalid');
    expect(sorted(enumAt(changed, 'outcome'))).not.toEqual(sorted(unionMembers(REPORT_TS, 'Outcome')));
  });
});

describe('additive changes', () => {
  it('provenance-report-schemas: Unknown field passes', () => {
    for (const name of NAMES) {
      for (const s of samplesFor(name)) {
        const extended = clone(s.value);
        extended.added_in_a_later_release = { anything: [1, 2, 3] };
        const nested = (list: unknown): void => {
          if (Array.isArray(list)) for (const item of list) if (item && typeof item === 'object') (item as Record<string, unknown>).later_field = 'x';
        };
        nested(extended.signals);
        nested(extended.pairs);
        nested(extended.untrusted_data);
        nested(extended.unreadable_signals);
        const v = validate(name, extended);
        expect(v.ok, `${name}/${s.name}: ${explain(v)}`).toBe(true);
      }
    }
  });
});

describe('every schema is covered by these tests', () => {
  it('runs over all three published schemas', () => {
    expect(sorted(NAMES)).toEqual(['comparison', 'folder', 'report']);
  });
});
