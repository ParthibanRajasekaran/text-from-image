/** Task 2.3 of the add-provenance-diff change: the four headlines. */
import { describe, expect, it } from 'vitest';
import { compareReports, type Headline } from '../../src/provenance';
import type { Signal } from '../../src/provenance/report';
import { pairFixtures } from './builders/pairs';
import { c2paClaim, made, plain, reportOf, xmpClaim } from './helpers/compare';

const pair = (name: string) => pairFixtures().find((p) => p.name === name)!;
const headlineOf = (name: string) => {
  const p = pair(name);
  return reportOf(p.original, p.processed);
};

describe('headlines: scenarios', () => {
  it('provenance-comparison: Claim carried over', () => {
    expect(headlineOf('same-claim').headline).toBe('survived');
  });

  it('provenance-comparison: Claim removed', () => {
    expect(headlineOf('claim-removed').headline).toBe('lost');
  });

  it('provenance-comparison: Claim kind differs', () => {
    expect(headlineOf('kind-changed').headline).toBe('changed');
  });

  it('provenance-comparison: One of two claims removed', () => {
    const r = headlineOf('one-of-two-claims-removed');
    expect(r.headline).toBe('changed');
    expect(r.signals.map((s) => [s.change, s.type])).toEqual([
      ['lost', 'c2pa'],
      ['kept', 'xmp'],
    ]);
  });

  it('provenance-comparison: Claim kept and a signal added', () => {
    const r = headlineOf('extra-plain-signal-in-copy');
    expect(r.headline).toBe('survived');
    const added = r.signals.filter((s) => s.change === 'added');
    expect(added).toHaveLength(1);
    expect(added[0].processed).toEqual({ ai_claim: false });
  });

  it('provenance-comparison: Original makes no claim', () => {
    expect(headlineOf('original-without-claim').headline).toBe('nothing_to_preserve');
  });

  it('provenance-comparison: Original has no metadata', () => {
    const r = headlineOf('no-metadata-in-original-claim-in-copy');
    expect(r.headline).toBe('nothing_to_preserve');
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].change).toBe('added');
    expect(r.signals[0].processed?.ai_claim).toBe(true);
  });

  it('provenance-comparison: Claim becomes a plain signal', () => {
    const r = headlineOf('plain-signal-where-claim-was');
    expect(r.headline).toBe('lost');
    expect(r.signals).toHaveLength(1);
    expect(r.signals[0].change).toBe('changed');
  });
});

describe('headlines: order of the rules', () => {
  const head = (o: Signal[], p: Signal[]): Headline => {
    const r = compareReports(made(o), made(p));
    if ('ok' in r) throw new Error('unexpected failure');
    return r.headline;
  };

  it('puts nothing_to_preserve before every other rule', () => {
    expect(head([], [])).toBe('nothing_to_preserve');
    expect(head([plain('xmp')], [])).toBe('nothing_to_preserve');
    expect(head([plain('xmp')], [plain('xmp')])).toBe('nothing_to_preserve');
    expect(head([], [xmpClaim()])).toBe('nothing_to_preserve');
    expect(head([plain('xmp')], [xmpClaim(), c2paClaim()])).toBe('nothing_to_preserve');
  });

  it('puts lost before survived and changed', () => {
    expect(head([xmpClaim()], [])).toBe('lost');
    expect(head([xmpClaim()], [plain('xmp')])).toBe('lost');
    expect(head([xmpClaim(), c2paClaim()], [plain('xmp'), plain('c2pa')])).toBe('lost');
  });

  it('puts survived before changed', () => {
    expect(head([xmpClaim()], [xmpClaim()])).toBe('survived');
    expect(head([xmpClaim(), plain('c2pa')], [xmpClaim()])).toBe('survived');
    expect(head([xmpClaim()], [xmpClaim(), c2paClaim()])).toBe('survived');
  });

  it('gives changed for everything else', () => {
    expect(head([xmpClaim()], [xmpClaim('composited_or_edited')])).toBe('changed');
    expect(head([xmpClaim(), c2paClaim()], [xmpClaim()])).toBe('changed');
    expect(head([xmpClaim()], [c2paClaim()])).toBe('changed');
  });

  it('ignores a plain signal of the original that is lost', () => {
    expect(head([xmpClaim(), plain('png-text')], [xmpClaim()])).toBe('survived');
  });
});

describe('headlines: truth table', () => {
  // Every combination of: the original has a claim, the copy has a claim, all of the original's
  // claims are kept, some of them are kept. Combinations that cannot occur are skipped.
  function build(origClaim: boolean, copyClaim: boolean, all: boolean, some: boolean): [Signal[], Signal[]] | undefined {
    if (all && !some) return undefined;
    if (!copyClaim && some) return undefined;
    if (!origClaim && some) return undefined;
    if (!origClaim) return [[plain('xmp')], copyClaim ? [xmpClaim()] : [plain('xmp')]];
    const original = [xmpClaim(), c2paClaim()];
    if (!copyClaim) return [original, [plain('xmp')]];
    if (all) return [original, [xmpClaim(), c2paClaim(), plain('png-text')]];
    if (some) return [original, [xmpClaim()]];
    return [original, [xmpClaim('composited_or_edited')]];
  }

  const cases: Array<[boolean, boolean, boolean, boolean]> = [];
  for (const o of [false, true]) for (const c of [false, true]) for (const a of [false, true]) for (const s of [false, true]) cases.push([o, c, a, s]);

  it.each(cases)('original claim %s, copy claim %s, all kept %s, some kept %s', (o, c, a, s) => {
    const built = build(o, c, a, s);
    if (!built) return;
    const expected: Headline = !o ? 'nothing_to_preserve' : !c ? 'lost' : a ? 'survived' : 'changed';
    const r = compareReports(made(built[0]), made(built[1]));
    if ('ok' in r) throw new Error('unexpected failure');
    expect(r.headline).toBe(expected);
    expect(r.summary.length).toBeGreaterThan(0);
  });

  it('covers every headline at least once', () => {
    const seen = new Set<Headline>();
    for (const [o, c, a, s] of cases) {
      const built = build(o, c, a, s);
      if (!built) continue;
      const r = compareReports(made(built[0]), made(built[1]));
      if (!('ok' in r)) seen.add(r.headline);
    }
    expect([...seen].sort()).toEqual(['changed', 'lost', 'nothing_to_preserve', 'survived']);
  });
});
