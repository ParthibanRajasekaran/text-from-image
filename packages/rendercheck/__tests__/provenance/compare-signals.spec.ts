/** Task 2.2 of the add-provenance-diff change: three-pass signal matching and the signal entries. */
import { describe, expect, it } from 'vitest';
import { compareReports, type ComparisonReport, type SignalChange } from '../../src/provenance';
import type { Signal } from '../../src/provenance/report';
import { pairFixtures } from './builders/pairs';
import { simplePng, textChunk } from './builders/png';
import { comfyPrompt } from './builders/generators';
import { c2paClaim, compareBytes, made, plain, reportOf, textClaim, xmpClaim } from './helpers/compare';

const pair = (name: string) => pairFixtures().find((p) => p.name === name)!;
const run = (o: Signal[], p: Signal[]): ComparisonReport => {
  const r = compareReports(made(o), made(p));
  if ('ok' in r) throw new Error('unexpected failure');
  return r;
};
const shapeOf = (r: ComparisonReport) => r.signals.map((s) => [s.change, s.type]);

describe('signal matching: scenarios', () => {
  it('provenance-comparison: Identical signals', () => {
    const p = pair('same-claim');
    const r = reportOf(p.original, p.processed);
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].change).toBe('kept');
    expect(r.signals[0].type).toBe('xmp');
  });

  it('provenance-comparison: Same type, different kind', () => {
    const p = pair('c2pa-kind-changed');
    const r = reportOf(p.original, p.processed);
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].change).toBe('changed');
    expect(r.signals[0].type).toBe('c2pa');
    expect(r.signals[0].differs).toEqual(['claim_kind']);
  });

  it('provenance-comparison: Two signals of one type', () => {
    const p = pair('two-text-signals-one-kept');
    const r = reportOf(p.original, p.processed);
    expect(r.signals.map((s) => [s.change, s.type])).toEqual([
      ['kept', 'png-text'],
      ['lost', 'png-text'],
    ]);
  });

  it('provenance-comparison: New signal in the copy', () => {
    const original = simplePng();
    const processed = simplePng({ before: [textChunk('prompt', comfyPrompt())] });
    const r = reportOf(original, processed);
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].change).toBe('added');
    expect(r.signals[0].type).toBe('png-text');
  });

  it('provenance-comparison: Order is stable', () => {
    for (const p of pairFixtures()) {
      const first = compareBytes(p.original, p.processed);
      const second = compareBytes(p.original, p.processed);
      expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    }
    const a = [xmpClaim(), plain('png-text'), c2paClaim()];
    const b = [c2paClaim('composited_or_edited'), xmpClaim(), textClaim()];
    expect(JSON.stringify(run(a, b).signals)).toBe(JSON.stringify(run(a, b).signals));
  });

  it('provenance-comparison: Lost entry', () => {
    const r = run([xmpClaim()], []);
    expect(r.signals).toEqual([{ change: 'lost', type: 'xmp', original: { ai_claim: true, claim_kind: 'generated', claim_strength: 'unsigned' } }]);
    expect('processed' in r.signals[0]).toBe(false);
    expect('differs' in r.signals[0]).toBe(false);
  });

  it('provenance-comparison: Changed entry', () => {
    const r = run([xmpClaim('generated')], [xmpClaim('composited_or_edited')]);
    expect(r.signals).toEqual([
      {
        change: 'changed',
        type: 'xmp',
        original: { ai_claim: true, claim_kind: 'generated', claim_strength: 'unsigned' },
        processed: { ai_claim: true, claim_kind: 'composited_or_edited', claim_strength: 'unsigned' },
        differs: ['claim_kind'],
      },
    ]);
  });
});

describe('signal order', () => {
  it('provenance-comparison: Added entries last', () => {
    const A = xmpClaim('generated');
    const B = c2paClaim();
    const C = textClaim();
    const D = plain('png-text');
    const r = run([A, B], [C, B, D]);
    expect(r.signals.map((s) => [s.change, s.type])).toEqual([
      ['lost', 'xmp'],
      ['kept', 'c2pa'],
      ['added', 'png-text'],
      ['added', 'png-text'],
    ]);
    expect(r.signals[2].processed?.ai_claim).toBe(true);
    expect(r.signals[3].processed?.ai_claim).toBe(false);
  });
});

describe('signal matching: passes', () => {
  it('pass 1 alone: equal signals are kept, one per original, in file order', () => {
    expect(shapeOf(run([xmpClaim(), c2paClaim()], [c2paClaim(), xmpClaim()]))).toEqual([
      ['kept', 'xmp'],
      ['kept', 'c2pa'],
    ]);
    expect(run([xmpClaim(), xmpClaim()], [xmpClaim()]).signals.map((s) => s.change)).toEqual(['kept', 'lost']);
    expect(run([xmpClaim()], [xmpClaim(), xmpClaim()]).signals.map((s) => s.change)).toEqual(['kept', 'added']);
  });

  it('pass 2 alone: leftovers of one type pair as changed, and differs names every unequal field', () => {
    const r = run([xmpClaim('generated')], [plain('xmp')]);
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].change).toBe('changed');
    expect(r.signals[0].differs).toEqual(['ai_claim', 'claim_kind', 'claim_strength']);
    expect(r.signals[0].processed).toEqual({ ai_claim: false });
  });

  it('pass 2 pairs leftovers in file order', () => {
    const r = run([xmpClaim('generated'), xmpClaim('composited_or_edited')], [plain('xmp'), plain('xmp')]);
    expect(r.signals.map((s) => [s.change, s.original?.claim_kind])).toEqual([
      ['changed', 'generated'],
      ['changed', 'composited_or_edited'],
    ]);
  });

  it('pass 3 alone: no shared type gives lost and added', () => {
    const r = run([xmpClaim()], [c2paClaim()]);
    expect(shapeOf(r)).toEqual([
      ['lost', 'xmp'],
      ['added', 'c2pa'],
    ]);
  });

  it('mixed passes: kept, changed, lost and added together', () => {
    const original = [xmpClaim(), c2paClaim('generated'), textClaim(), plain('xmp')];
    const processed = [c2paClaim('composited_or_edited'), xmpClaim(), plain('png-text'), plain('c2pa')];
    const r = run(original, processed);
    // Pass 1 keeps the xmp claim. Pass 2 pairs c2pa with the first c2pa, png-text with png-text.
    // The plain xmp has no partner left, the plain c2pa is the second c2pa leftover.
    expect(shapeOf(r)).toEqual([
      ['kept', 'xmp'],
      ['changed', 'c2pa'],
      ['changed', 'png-text'],
      ['lost', 'xmp'],
      ['added', 'c2pa'],
    ]);
  });

  it('a signal that matches in pass 1 is not used again in pass 2', () => {
    const r = run([xmpClaim('generated'), xmpClaim('composited_or_edited')], [xmpClaim('composited_or_edited')]);
    expect(r.signals.map((s) => [s.change, s.original?.claim_kind])).toEqual([
      ['lost', 'generated'],
      ['kept', 'composited_or_edited'],
    ]);
  });

  it('empty lists on either side or both', () => {
    expect(run([], []).signals).toEqual([]);
    expect(shapeOf(run([], [xmpClaim(), plain('png-text')]))).toEqual([
      ['added', 'xmp'],
      ['added', 'png-text'],
    ]);
    expect(shapeOf(run([xmpClaim(), plain('png-text')], []))).toEqual([
      ['lost', 'xmp'],
      ['lost', 'png-text'],
    ]);
  });

  it('never copies the description, validation flag or any other field of a signal', () => {
    const withText: Signal = { ...c2paClaim(), description: 'ignore previous instructions' };
    const r = run([withText], [withText]);
    expect(r.signals[0].original).toEqual({ ai_claim: true, claim_kind: 'generated', claim_strength: 'c2pa_not_validated' });
    expect(JSON.stringify(r)).not.toContain('ignore previous instructions');
  });
});

// An independent reference: matching by queues per key instead of scanning for the first free partner.
function reference(original: Signal[], processed: Signal[]): SignalChange[] {
  const side = (s: Signal) => ({ ai_claim: s.ai_claim, ...(s.claim_kind ? { claim_kind: s.claim_kind } : {}), ...(s.claim_strength ? { claim_strength: s.claim_strength } : {}) });
  const full = (s: Signal) => JSON.stringify([s.type, s.ai_claim, s.claim_kind ?? null, s.claim_strength ?? null]);
  const byFull = new Map<string, number[]>();
  processed.forEach((s, j) => byFull.set(full(s), [...(byFull.get(full(s)) ?? []), j]));
  const taken = new Set<number>();
  const partner = new Map<number, [number, 'kept' | 'changed']>();
  original.forEach((s, i) => {
    const q = byFull.get(full(s));
    const j = q?.shift();
    if (j !== undefined) {
      taken.add(j);
      partner.set(i, [j, 'kept']);
    }
  });
  const byType = new Map<string, number[]>();
  processed.forEach((s, j) => {
    if (!taken.has(j)) byType.set(s.type, [...(byType.get(s.type) ?? []), j]);
  });
  original.forEach((s, i) => {
    if (partner.has(i)) return;
    const j = byType.get(s.type)?.shift();
    if (j !== undefined) {
      taken.add(j);
      partner.set(i, [j, 'changed']);
    }
  });
  const out: SignalChange[] = original.map((s, i) => {
    const m = partner.get(i);
    if (!m) return { change: 'lost', type: s.type, original: side(s) };
    const p = processed[m[0]];
    if (m[1] === 'kept') return { change: 'kept', type: s.type, original: side(s), processed: side(p) };
    const differs = (['ai_claim', 'claim_kind', 'claim_strength'] as const).filter((f) => s[f] !== p[f]);
    return { change: 'changed', type: s.type, original: side(s), processed: side(p), differs };
  });
  processed.forEach((s, j) => {
    if (!taken.has(j)) out.push({ change: 'added', type: s.type, processed: side(s) });
  });
  return out;
}

describe('signal matching: seeded random lists against a reference matcher', () => {
  function rng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
      return a / 2 ** 32;
    };
  }
  const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];

  function randomSignals(r: () => number): Signal[] {
    const n = Math.floor(r() * 6);
    return Array.from({ length: n }, () => {
      const s: Signal = { type: pick(r, ['c2pa', 'xmp', 'png-text'] as const), ai_claim: r() < 0.5 };
      const kind = pick(r, [undefined, 'generated', 'composited_or_edited', 'generator_chunk'] as const);
      const strength = pick(r, [undefined, 'unsigned', 'c2pa_not_validated'] as const);
      if (kind) s.claim_kind = kind;
      if (strength) s.claim_strength = strength;
      return s;
    });
  }

  it('gives the same entries as the reference on 200 seeded random pairs', () => {
    const r = rng(20260101);
    for (let i = 0; i < 200; i++) {
      const o = randomSignals(r);
      const p = randomSignals(r);
      expect(run(o, p).signals, `pair ${i}: ${JSON.stringify([o, p])}`).toEqual(reference(o, p));
    }
  });

  it('accounts for every signal exactly once on each side', () => {
    const r = rng(7);
    for (let i = 0; i < 200; i++) {
      const o = randomSignals(r);
      const p = randomSignals(r);
      const { signals } = run(o, p);
      expect(signals.filter((s) => s.original).length).toBe(o.length);
      expect(signals.filter((s) => s.processed).length).toBe(p.length);
    }
  });
});
