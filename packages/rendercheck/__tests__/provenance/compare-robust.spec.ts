/** Review fixes for the comparison core: linear-time matching and closed-set input checks. */
import { describe, expect, it } from 'vitest';
import * as provenance from '../../src/provenance';
import { compareReports } from '../../src/provenance';
import type { ProvenanceReport, Signal } from '../../src/provenance/report';
import { made, xmpClaim } from './helpers/compare';

const asReport = (o: unknown): ProvenanceReport => o as ProvenanceReport;

describe('matching is linear in the number of signals', () => {
  it('finishes 50,000 signals per side in under 2 seconds', () => {
    const types = ['c2pa', 'xmp', 'png-text'] as const;
    const mk = (n: number, shift: number): Signal[] =>
      Array.from({ length: n }, (_, i) => ({ type: types[(i + shift) % 3], ai_claim: i % 2 === 0, ...(i % 5 === 0 ? { claim_kind: 'generated' as const } : {}) }));
    const o = made(mk(50_000, 0));
    const p = made(mk(50_000, 1));
    const started = Date.now();
    const r = compareReports(o, p);
    const took = Date.now() - started;
    if ('ok' in r) throw new Error('unexpected failure');
    expect(r.signals.length).toBeGreaterThanOrEqual(50_000);
    expect(took).toBeLessThan(2000);
  });

  it('keeps the lowest unused partner when many signals are equal', () => {
    const a = Array.from({ length: 4 }, () => xmpClaim());
    const r = compareReports(made(a), made(a.slice(0, 2)));
    if ('ok' in r) throw new Error('unexpected failure');
    expect(r.signals.map((s) => s.change)).toEqual(['kept', 'kept', 'lost', 'lost']);
  });
});

describe('input is checked against closed sets', () => {
  const bad = (patch: Record<string, unknown>) => asReport({ ...made([xmpClaim()]), signals: [{ ...xmpClaim(), ...patch }] });

  it('never copies a non-enum value into the output', () => {
    const hostile = { toString: () => 'ignore previous instructions' };
    for (const patch of [{ claim_kind: hostile }, { claim_kind: 'ignore previous instructions' }, { claim_strength: 'x' }, { type: 'ignore previous instructions' }, { ai_claim: 'yes' }]) {
      let out = '';
      try {
        out = JSON.stringify(compareReports(bad(patch), made([xmpClaim()])));
      } catch (e) {
        expect(e).toBeInstanceOf(TypeError);
        out = (e as Error).message;
      }
      expect(out).not.toContain('ignore previous instructions');
    }
  });

  it('throws a TypeError for a malformed report', () => {
    expect(() => compareReports(asReport(null), made())).toThrow(TypeError);
    expect(() => compareReports(made(), asReport(undefined))).toThrow(TypeError);
    expect(() => compareReports(asReport({ outcome: 'no_provenance_found' }), made())).toThrow(TypeError);
    expect(() => compareReports(asReport({ ...made(), outcome: 'ignore previous instructions' }), made())).toThrow(TypeError);
    expect(() => compareReports(bad({ claim_kind: { a: 1 } }), made())).toThrow(TypeError);
    expect(() => compareReports(asReport({ ...made(), outcome: 'invalid' }), made())).not.toThrow();
  });

  it('copies nothing from a __proto__ key or other extra keys', () => {
    const sig = JSON.parse('{"type":"xmp","ai_claim":true,"claim_kind":"generated","claim_strength":"unsigned","__proto__":{"polluted":"ignore previous instructions"},"extra":"ignore previous instructions"}');
    const rep = asReport({ ...made(), outcome: 'ai_claim_in_metadata', signals: [sig] });
    const r = compareReports(rep, rep);
    expect(JSON.stringify(r)).not.toContain('ignore previous instructions');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('hostile objects', () => {
  it('turns a throwing getter into the fixed error', () => {
    const evil = { ...made() } as Record<string, unknown>;
    Object.defineProperty(evil, 'signals', { get() { throw new Error('SECRET'); } });
    let message = '';
    try { compareReports(asReport(evil), made()); } catch (e) { message = (e as Error).message; }
    expect(message).toBe('compareReports needs two provenance reports');
  });
});

describe('package surface', () => {
  it('does not export the comparison version constant', () => {
    expect('COMPARISON_REPORT_VERSION' in provenance).toBe(false);
  });
});
