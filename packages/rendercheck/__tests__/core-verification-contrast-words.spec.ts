/** Scenario of core-verification (precise-matching): the contrast is measured on the matched words only. */
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const seen: { x0: number }[] = [];
vi.mock('../src/core/ocr', () => ({
  recognize: async () => {
    const w = (text: string, confidence: number, x0: number) => ({ text, confidence, bbox: { x0, y0: 0, x1: x0 + 50, y1: 20 } });
    const words = [w('✔', 20, 0), w('Total:', 96, 60), w('$14.00', 97, 120), w('★', 15, 180)];
    return { text: '✔ Total: $14.00 ★', words, lines: [{ text: '✔ Total: $14.00 ★', confidence: 0, bbox: { x0: 0, y0: 0, x1: 230, y1: 20 } }], metrics: { durationMs: 0 } };
  },
  shutdown: async () => undefined,
}));
vi.mock('../src/core/contrast', async (orig) => {
  const real = await orig<typeof import('../src/core/contrast')>();
  return { ...real, analyzeWordContrast: (img: unknown, box: { x0: number }, o: unknown) => (seen.push(box), real.analyzeWordContrast(img as never, box as never, o as never)) };
});

describe('contrast words', () => {
  it('core-verification: Contrast uses the matched words', async () => {
    const { verifyText } = await import('../src/core/verify');
    const image = fs.readFileSync(path.join(__dirname, 'fixtures', 'total-usd.png'));
    await verifyText({ image, expected: 'Total: $14.00', options: { minContrastRatio: 1 } });
    // the icons at x0 = 0 and 180 are not part of the match, so they are not measured
    expect(seen.map((b) => b.x0).sort((a, b) => a - b)).toEqual([60, 120]);
  });
});
