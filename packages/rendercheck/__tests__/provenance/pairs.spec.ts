/** Task 1.3 of the add-provenance-diff change: each pair builder gives the files it is meant to give. */
import { describe, expect, it } from 'vitest';
import { checkProvenance } from '../../src/provenance';
import { pairFixtures, type ExpectedSide } from './builders/pairs';

const shape = (bytes: Uint8Array) => {
  const r = checkProvenance(bytes);
  return {
    outcome: r.outcome,
    signals: r.signals.map((s) => ({ type: s.type, ai_claim: s.ai_claim, ...(s.claim_kind ? { claim_kind: s.claim_kind } : {}) })),
  };
};

const NAMES = [
  'same-claim',
  'claim-removed',
  'kind-changed',
  'c2pa-kind-changed',
  'one-of-two-claims-removed',
  'extra-plain-signal-in-copy',
  'original-without-claim',
  'no-metadata-in-original-claim-in-copy',
  'plain-signal-where-claim-was',
  'two-text-signals-one-kept',
  'pixels-only',
];

describe('pair builders', () => {
  const pairs = pairFixtures();

  it('has one pair for each named situation, with unique names', () => {
    expect(pairs.map((p) => p.name)).toEqual(NAMES);
  });

  it.each(pairs.map((p) => [p.name, p] as const))('%s: the reader finds what the pair is meant to hold', (_name, p) => {
    const original: ExpectedSide = p.expected.original;
    const processed: ExpectedSide = p.expected.processed;
    expect(shape(p.original)).toEqual(original);
    expect(shape(p.processed)).toEqual(processed);
  });

  it('builds the same bytes every time', () => {
    const again = pairFixtures();
    pairs.forEach((p, i) => {
      expect(Buffer.from(again[i].original).equals(Buffer.from(p.original))).toBe(true);
      expect(Buffer.from(again[i].processed).equals(Buffer.from(p.processed))).toBe(true);
    });
  });

  it('pixels-only differs in bytes but not in metadata', () => {
    const p = pairs.find((x) => x.name === 'pixels-only')!;
    expect(Buffer.from(p.original).equals(Buffer.from(p.processed))).toBe(false);
    expect(shape(p.original)).toEqual(shape(p.processed));
  });
});
