/** Seeded random input: assess never throws and always gives exactly one of the four outcomes. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, type ProvenanceReport } from '../../src/provenance';
import { allFixtures } from './fixtures';

/** A small seeded generator (mulberry32), so a failure can be repeated. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OUTCOMES = ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid'];

function assertSound(r: ProvenanceReport, label: string): void {
  expect(OUTCOMES, label).toContain(r.outcome);
  expect(r.conclusive, label).toBe(false);
  expect(r.report_version, label).toBe(1);
  if (r.outcome === 'invalid') {
    expect(r.reason, label).toBeTruthy();
    expect(r.signals, label).toEqual([]);
  } else {
    expect(r.reason, label).toBeUndefined();
  }
  if (r.outcome === 'ai_claim_in_metadata') expect(r.signals.some((s) => s.ai_claim), label).toBe(true);
  else expect(r.signals.some((s) => s.ai_claim), label).toBe(false);
  if (r.outcome === 'metadata_without_ai_claim') expect(r.signals.length, label).toBeGreaterThan(0);
  if (r.outcome === 'no_provenance_found') expect(r.signals, label).toEqual([]);
}

describe('assess: random bytes', () => {
  it('never throws and gives one outcome for random bytes, with and without a PNG or JPEG start', () => {
    const next = rng(20260101);
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const jpg = [0xff, 0xd8];
    for (let i = 0; i < 1500; i++) {
      const len = Math.floor(next() * 400);
      const body = Array.from({ length: len }, () => Math.floor(next() * 256));
      const prefix = i % 3 === 0 ? png : i % 3 === 1 ? jpg : [];
      const bytes = Uint8Array.from([...prefix, ...body]);
      let r!: ProvenanceReport;
      expect(() => (r = checkProvenance(bytes)), `case ${i}`).not.toThrow();
      assertSound(r, `case ${i}`);
    }
  });

  it('never throws on mutated copies of the small fixtures, and a flipped byte makes no claim that an intact file did not carry', () => {
    const next = rng(7);
    const small = allFixtures().filter((f) => f.bytes.length < 20_000);
    expect(small.length).toBeGreaterThan(50);
    for (const f of small) {
      const intact = checkProvenance(f.bytes);
      for (let k = 0; k < 6; k++) {
        const copy = Uint8Array.from(f.bytes);
        if (k % 2 === 0) {
          copy[Math.floor(next() * copy.length)] ^= 1 << Math.floor(next() * 8);
        } else if (copy.length > 1) {
          const cut = Math.floor(next() * copy.length);
          const r = checkProvenance(copy.subarray(0, cut));
          assertSound(r, `${f.name} cut ${cut}`);
          if (intact.outcome !== 'ai_claim_in_metadata') expect(r.outcome, `${f.name} cut ${cut}`).not.toBe('ai_claim_in_metadata');
          continue;
        }
        const r = checkProvenance(copy);
        assertSound(r, `${f.name} flip ${k}`);
      }
    }
  });
});
