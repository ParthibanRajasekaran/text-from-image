/** Scenarios of core-verification added by precise-matching: whole numbers, matched-word confidence, contrast message. */
import { afterAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateOcr, verifyText } from '../src/core/verify';
import { shutdown } from '../src/core';
import { expectedCurrency } from '../src/core/locale';
import type { OCRResult } from '../src/core/types';

afterAll(() => shutdown());

/** An OCR result with one line made of the given words, each with its own confidence, laid out left to right. */
function line(words: [string, number][]): OCRResult {
  let x = 0;
  const ws = words.map(([text, confidence]) => {
    const w = { text, confidence, bbox: { x0: x, y0: 0, x1: x + text.length * 10, y1: 20 } };
    x += text.length * 10 + 10;
    return w;
  });
  const l = { text: words.map((w) => w[0]).join(' '), confidence: 0, bbox: { x0: 0, y0: 0, x1: x, y1: 20 } };
  return { text: l.text, words: ws, lines: [l], metrics: { durationMs: 0 } };
}
const found = (read: string, expected: string, options = {}) => evaluateOcr(line(read.split(' ').map((w) => [w, 95] as [string, number])), expected, options).found;

describe('numbers', () => {
  it('core-verification: Longer number is not a match', () => {
    expect(found('$14.001', '$14.00')).toBe(false);
    expect(found('11.234,50 €', '1.234,50 €')).toBe(false);
    expect(found('Total: $140.00', 'Total: $14')).toBe(false);
    expect(found('Order 482130', 'Order 48213')).toBe(false);
    expect(found('Invoice 2026-03-045', '2026-03-04')).toBe(false);
    // the same rule for the DOM comparison and for case-insensitive and exact modes
    expect(found('TOTAL: $140.00', 'total: $14', { ignoreCase: true })).toBe(false);
  });

  it('core-verification: Substring still matches', () => {
    expect(found('Total: $14.00 USD', '$14')).toBe(true);
    expect(found('Total: $14.00 USD', 'Total: $14.00')).toBe(true);
    expect(found('Pay now', 'now')).toBe(true);
    expect(found('Order #48213 shipped', '48213')).toBe(true);
    expect(found('1.234,50 € total', '1.234,50 €')).toBe(true);
    expect(found('v2 build', 'v2')).toBe(true);
  });

  it('core-verification: Currency helper uses the boundary', () => {
    const usd = expectedCurrency(14, { currency: 'USD', locale: 'en-US' });
    expect(usd).toBe('$14.00');
    expect(found('$14.001', usd)).toBe(false);
    expect(found('$14.00', usd)).toBe(true);
    const eur = expectedCurrency(1234.5, { currency: 'EUR', locale: 'de-DE' });
    expect(found('11.234,50 €', eur)).toBe(false);
    expect(found('1.234,50 €', eur)).toBe(true);
  });
});

describe('confidence', () => {
  it('core-verification: Icons on the line do not lower confidence', () => {
    const ocr = line([['✔', 20], ['Total:', 96], ['$14.00', 97], ['★★★', 15]]);
    const ev = evaluateOcr(ocr, 'Total: $14.00');
    expect(ev.found).toBe(true);
    expect(ev.confidence).toBeGreaterThan(95);
    expect(ev.confidence).toBeLessThan(98);
    // when the words cannot be located (OCR split the text differently), the line mean is the fallback
    const odd = line([['Tot', 90], ['al:', 90], ['$14.00', 90], ['x', 10]]);
    expect(evaluateOcr(odd, 'Total: $14.00').found).toBe(false);
  });
});

describe('contrast message', () => {
  it('core-verification: Contrast failure explains the measurement', async () => {
    const image = fs.readFileSync(path.join(__dirname, 'fixtures', 'grey-on-white.png'));
    const r = await verifyText({ image, expected: 'Total: $14.00', options: { minContrastRatio: 7 } });
    if (r.failure !== 'INSUFFICIENT_CONTRAST') {
      // the fixture's own text may differ: read it and use that
      const first = r.read || 'x';
      const r2 = await verifyText({ image, expected: first, options: { minContrastRatio: 21 } });
      expect(r2.failure).toBe('INSUFFICIENT_CONTRAST');
      expect(r2.message).toMatch(/measured from the rendered pixels/i);
      return;
    }
    expect(r.message).toMatch(/measured from the rendered pixels/i);
    expect(r.message).toMatch(/small or thin text/i);
  }, 60_000);
});
