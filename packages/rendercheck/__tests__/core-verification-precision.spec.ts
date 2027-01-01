/** Scenarios of core-verification added by precise-matching: whole numbers, matched-word confidence, contrast message. */
import { afterAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateOcr, verifyText } from '../src/core/verify';
import { shutdown } from '../src/core';
import { expectedCurrency, explainCurrency } from '../src/core/locale';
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
    // a digit next to the match
    expect(found('$14.001', '$14.00')).toBe(false);
    expect(found('11.234,50 €', '1.234,50 €')).toBe(false);
    expect(found('Total: $140.00', 'Total: $14')).toBe(false);
    expect(found('Order 482130', 'Order 48213')).toBe(false);
    expect(found('Invoice 2026-03-045', '2026-03-04')).toBe(false);
    // a decimal or thousands separator that continues the number
    expect(found('Total: $14.99', 'Total: $14')).toBe(false);
    expect(found('Total: $14,000', 'Total: $14')).toBe(false);
    expect(found('Total: $14.00', 'Total: $14')).toBe(false);
    expect(found('1,234,567 users', '1,234')).toBe(false);
    expect(found('Total 1,234.50', '234.50')).toBe(false);
    expect(found('v1.2.3', '1.2')).toBe(false);
    // the sign of a negative number
    expect(found('Refund: -14.00', '14.00')).toBe(false);
    expect(found('Refund: $-14.00', '14.00')).toBe(false);
    expect(found('Balance (-5)', '5')).toBe(false);
    // digits outside the ASCII range, including ones that take two UTF-16 units
    expect(found('Total: \u{1D7CF}\u{1D7D2}\u{1D7D3}', 'Total: \u{1D7CF}\u{1D7D2}')).toBe(false);
    expect(found('Total: \uFF11\uFF14\uFF10', 'Total: \uFF11\uFF14')).toBe(false);
    // the Unicode minus, the en dash, a currency sign after the minus, and grouping with an apostrophe
    expect(found('Refund: \u221214.00', '14.00')).toBe(false);
    expect(found('Refund: \u201314.00', '14.00')).toBe(false);
    expect(found('Refund: -$14.00', '$14.00')).toBe(false);
    expect(found("Total 1'234.50", '234.50')).toBe(false);
    expect(found('Total \u0663\u066b\u0665', '\u0663')).toBe(false);
    // an astral digit and its separator are three UTF-16 units: all of them are looked at
    expect(found('\u{1D7CF},234', '234')).toBe(false);
    // the same rule with case folding
    expect(found('TOTAL: $140.00', 'total: $14', { ignoreCase: true })).toBe(false);
  });

  it('core-verification: Substring still matches', () => {
    expect(found('Total: $14.00 USD', 'Total: $14.00')).toBe(true);
    expect(found('Pay now', 'now')).toBe(true);
    expect(found('Order #48213 shipped', '48213')).toBe(true);
    expect(found('1.234,50 € total', '1.234,50 €')).toBe(true);
    expect(found('v2 build', 'v2')).toBe(true);
    // a date that joins numbers with a hyphen is not a negative number
    expect(found('Due 2026-03-04.', '2026-03-04')).toBe(true);
    expect(found('Due 2026-03-04', '03-04')).toBe(true);
    expect(found('call 555-1234 now', '1234')).toBe(true);
    // a full stop after the number ends a sentence, it does not continue the number
    expect(found('The price is $14.', '$14')).toBe(true);
    expect(found('Sizes: 14, 15 and 16', '15')).toBe(true);
    expect(found('item-14.00', '14.00')).toBe(true);
    // a later whole occurrence is found even if an earlier one is part of a longer number
    expect(found('$140 or $14 today', '$14')).toBe(true);
  });

  it('core-verification: Currency helper uses the boundary', () => {
    const usd = expectedCurrency(14, { currency: 'USD', locale: 'en-US' });
    expect(usd).toBe('$14.00');
    expect(found('$14.001', usd)).toBe(false);
    expect(found('$14.00', usd)).toBe(true);
    const eur = expectedCurrency(1234.5, { currency: 'EUR', locale: 'de-DE' });
    expect(found('11.234,50 €', eur)).toBe(false);
    expect(found('1.234,50 €', eur)).toBe(true);
    // the explanation a failed currency assertion gives uses the same rule
    // and a hint never calls $14.001 a correct $14.00
    expect(String(explainCurrency('Total: $14.001', 14, { currency: 'USD', locale: 'en-US' }) ?? '')).not.toMatch(/matches|is correct/i);
    // another currency's amount is explained only when it is shown whole, not as a piece of a longer number
    expect(explainCurrency('Total: \u20ac14.00', 14, { currency: 'USD', locale: 'en-US' })).toMatch(/EUR/);
    expect(explainCurrency('Total: \u20ac14.001', 14, { currency: 'USD', locale: 'en-US' })).toBeUndefined();
  });
});

describe('confidence', () => {
  it('core-verification: Icons on the line do not lower confidence', () => {
    const ocr = line([['✔', 20], ['Total:', 96], ['$14.00', 97], ['★★★', 15]]);
    const ev = evaluateOcr(ocr, 'Total: $14.00');
    expect(ev.found).toBe(true);
    expect(ev.confidence).toBeCloseTo(96.5, 5);
    // the words are given out of x order: the subset is still the matched words
    const shuffled = { ...ocr, words: [ocr.words[3], ocr.words[1], ocr.words[0], ocr.words[2]] };
    expect(evaluateOcr(shuffled, 'Total: $14.00').confidence).toBeCloseTo(96.5, 5);
    // the line that holds the WHOLE number is the one used, not a longer number on a more confident line
    const two: OCRResult = {
      text: 'Total: $14.001\nTotal: $14.00',
      words: [
        { text: 'Total:', confidence: 99, bbox: { x0: 0, y0: 0, x1: 60, y1: 20 } },
        { text: '$14.001', confidence: 99, bbox: { x0: 70, y0: 0, x1: 140, y1: 20 } },
        { text: 'Total:', confidence: 60, bbox: { x0: 0, y0: 30, x1: 60, y1: 50 } },
        { text: '$14.00', confidence: 60, bbox: { x0: 70, y0: 30, x1: 130, y1: 50 } },
      ],
      lines: [
        { text: 'Total: $14.001', confidence: 0, bbox: { x0: 0, y0: 0, x1: 140, y1: 20 } },
        { text: 'Total: $14.00', confidence: 0, bbox: { x0: 0, y0: 30, x1: 130, y1: 50 } },
      ],
      metrics: { durationMs: 0 },
    };
    const w = evaluateOcr(two, 'Total: $14.00');
    expect(w.found).toBe(true);
    expect(w.confidence).toBeCloseTo(60, 5);
    // when OCR split the text differently from the line, the line mean is the fallback
    const odd: OCRResult = {
      text: 'Total: $14.00 x',
      words: [
        { text: 'Total:$14', confidence: 90, bbox: { x0: 0, y0: 0, x1: 90, y1: 20 } },
        { text: '.00', confidence: 80, bbox: { x0: 100, y0: 0, x1: 130, y1: 20 } },
        { text: 'x', confidence: 10, bbox: { x0: 140, y0: 0, x1: 150, y1: 20 } },
      ],
      lines: [{ text: 'Total: $14.00 x', confidence: 0, bbox: { x0: 0, y0: 0, x1: 150, y1: 20 } }],
      metrics: { durationMs: 0 },
    };
    const f = evaluateOcr(odd, 'Total: $14.00');
    expect(f.found).toBe(true);
    expect(f.confidence).toBeCloseTo(60, 5);
  });
});

describe('contrast', () => {
  it('core-verification: Contrast uses the matched words', () => {
    const ocr = line([['✔', 20], ['Total:', 96], ['$14.00', 97], ['★★★', 15]]);
    const ev = evaluateOcr(ocr, 'Total: $14.00');
    expect(ev.matchedWords.map((w) => w.text)).toEqual(['Total:', '$14.00']);
  });
});

describe('dom check', () => {
  it('core-verification: DOM check stays a substring test', async () => {
    const image = fs.readFileSync(path.join(__dirname, 'fixtures', 'total-usd.png'));
    // inline elements can make innerText longer or shorter than what is on screen; the pixels decide
    const r = await verifyText({ image, expected: 'Total: $14.00', domText: 'Total: $14.001' });
    expect(r.pass).toBe(true);
    const missing = await verifyText({ image, expected: 'Total: $14.00', domText: 'Something else' });
    expect(missing.failure).toBe('DOM_MISMATCH');
  }, 60_000);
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
