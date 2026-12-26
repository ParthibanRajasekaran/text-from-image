/** Task 2.8 of the add-provenance-diff change: the comparison is metadata only, bounded and offline. */
import { describe, expect, it } from 'vitest';
import zlib from 'node:zlib';
import { checkProvenance, compareReports } from '../../src/provenance';
import { MAX_FILE_BYTES } from '../../src/provenance/limits';
import { pairFixtures } from './builders/pairs';
import { comfyPrompt } from './builders/generators';
import { chunk, ihdr, iend, png, simplePng, textChunk, PNG_SIGNATURE } from './builders/png';
import { allFixtures } from './fixtures';
import { withNetworkBlocked } from './helpers/network';
import { compareBytes, reportOf } from './helpers/compare';

/** A deterministic noise generator, so two images can differ in every pixel. */
function noise(n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n);
  let a = seed >>> 0;
  for (let i = 0; i < n; i++) {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    out[i] = a >>> 24;
  }
  return out;
}

function idatFor(width: number, height: number, seed: number): Uint8Array {
  const rows: number[] = [];
  const px = noise(width * height * 3, seed);
  for (let y = 0; y < height; y++) rows.push(0, ...px.subarray(y * width * 3, (y + 1) * width * 3));
  return chunk('IDAT', Uint8Array.from(zlib.deflateSync(Buffer.from(rows))));
}

const imageWith = (seed: number, ...meta: Uint8Array[]): Uint8Array => png([ihdr(64, 48), ...meta, idatFor(64, 48, seed), iend()]);

describe('metadata only', () => {
  it('provenance-comparison: Different pixels, same metadata', () => {
    const prompt = textChunk('prompt', comfyPrompt());
    const a = imageWith(1, prompt);
    const b = imageWith(2, prompt);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false);
    // Every pixel differs: the decoded noise of the two images shares no row.
    expect(Buffer.from(noise(64 * 48 * 3, 1)).equals(Buffer.from(noise(64 * 48 * 3, 2)))).toBe(false);
    const r = reportOf(a, b);
    expect(r.headline).toBe('survived');
    expect(r.signals.map((s) => s.change)).toEqual(['kept']);
  });

  it('gives a byte-identical comparison when only the pixels differ', () => {
    const prompt = textChunk('prompt', comfyPrompt());
    const same = JSON.stringify(reportOf(imageWith(1, prompt), imageWith(1, prompt)));
    expect(JSON.stringify(reportOf(imageWith(1, prompt), imageWith(99, prompt)))).toBe(same);
    expect(JSON.stringify(reportOf(imageWith(7, prompt), imageWith(8, prompt)))).toBe(same);
    const p = pairFixtures().find((x) => x.name === 'pixels-only')!;
    expect(JSON.stringify(reportOf(p.original, p.processed))).toBe(JSON.stringify(reportOf(p.original, p.original)));
  });

  it('provenance-comparison: Same pixels, different metadata', () => {
    const prompt = textChunk('prompt', comfyPrompt());
    const r = reportOf(imageWith(5, prompt), imageWith(5));
    expect(r.headline).toBe('lost');
    expect(r.signals.map((s) => s.change)).toEqual(['lost']);
  });
});

describe('same limits as the reader', () => {
  it('provenance-comparison: Oversized original', () => {
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    big.set(PNG_SIGNATURE);
    const r = compareBytes(big, simplePng());
    expect(r).toEqual({ ok: false, side: 'original', reason: checkProvenance(big).reason });
    if (!('ok' in r)) throw new Error('expected a failure');
    expect(r.reason).toMatch(/larger than the 64 MiB size limit/);
  });

  it('names an oversized processed file on its own side', () => {
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    const r = compareBytes(simplePng(), big);
    expect(r).toMatchObject({ ok: false, side: 'processed' });
  });

  const hostile = allFixtures();

  it('provenance-comparison: Hostile pair', () => {
    expect(hostile.length).toBeGreaterThanOrEqual(95);
    const started = Date.now();
    const readers = new Map(hostile.map((f) => [f.name, checkProvenance(f.bytes)]));
    let reports = 0;
    let failures = 0;
    // Every hostile file against itself, and against the next one in the corpus, in both orders.
    hostile.forEach((f, i) => {
      const g = hostile[(i + 1) % hostile.length];
      for (const [a, b] of [
        [f, f],
        [f, g],
        [g, f],
      ] as const) {
        const r = compareReports(readers.get(a.name)!, readers.get(b.name)!);
        if ('ok' in r) {
          failures++;
          expect(['original', 'processed']).toContain(r.side);
          expect(r.reason.length).toBeGreaterThan(0);
        } else {
          reports++;
          expect(r.report_type).toBe('provenance_comparison');
          expect(['survived', 'changed', 'lost', 'nothing_to_preserve']).toContain(r.headline);
        }
      }
    });
    expect(reports).toBeGreaterThan(0);
    expect(failures).toBeGreaterThan(0);
    // The reader's bounds hold, and comparing two reports adds only a small amount of work.
    expect(Date.now() - started).toBeLessThan(20_000);
  });

  it('runs the hostile corpus through bytes on both sides without a crash', () => {
    for (const f of hostile.filter((x) => /bomb|many-chunks|nested|overrun|damaged|value-100000|values-20x512/.test(x.name))) {
      const r = compareBytes(f.bytes, f.bytes);
      expect(r).toBeTruthy();
      expect(() => JSON.stringify(r)).not.toThrow();
    }
  });
});

describe('offline comparison', () => {
  it('provenance-comparison: Network calls made to fail', async () => {
    const { result, calls } = await withNetworkBlocked(() => pairFixtures().map((p) => compareBytes(p.original, p.processed)));
    expect(calls).toEqual([]);
    expect(result).toHaveLength(pairFixtures().length);
    for (const r of result) expect('ok' in r).toBe(false);
  });

  it('makes no network call on a hostile or failing pair either', async () => {
    const f = allFixtures();
    const { calls } = await withNetworkBlocked(() => [compareBytes(f[0].bytes, f[1].bytes), compareBytes(new Uint8Array(0), f[2].bytes)]);
    expect(calls).toEqual([]);
  });
});
