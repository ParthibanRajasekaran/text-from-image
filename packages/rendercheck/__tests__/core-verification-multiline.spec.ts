import { describe, expect, it } from 'vitest';
import { evaluateOcr } from '../src/core/verify';
import type { OCRResult } from '../src/core/types';

function fixture(last = '3'): OCRResult {
  const words = [
    { text: 'Connection', confidence: 99, bbox: { x0: 10, y0: 5, x1: 110, y1: 25 } },
    { text: '1', confidence: 99, bbox: { x0: 60, y0: 30, x1: 70, y1: 50 } },
    { text: 'Connection', confidence: 89, bbox: { x0: 200, y0: 200, x1: 300, y1: 220 } },
    { text: last, confidence: 91, bbox: { x0: 240, y0: 225, x1: 260, y1: 245 } },
  ];
  return { text: words.map(w => w.text).join('\n'), lines: words, words, metrics: { durationMs: 0 } };
}

describe('multiline match diagnostics', () => {
  it('core-verification: Multiline result shows contributing text', () => {
    const result = evaluateOcr(fixture(), 'Connection 3');
    expect(result.found).toBe(true);
    expect(result.read).toBe('Connection 3');
    expect(result.box).toEqual({ x: 200, y: 200, width: 100, height: 45 });
    expect(result.confidence).toBe(90);
    expect(result.matchedWords.map(word => word.text)).toEqual(['Connection', '3']);
    expect(result.similarity).toBe(1);
  });
  it('core-verification: Multiline number remains whole', () => {
    const ocr = fixture('10');
    const scoped = { ...ocr, lines: ocr.lines.slice(2), words: ocr.words.slice(2), text: 'Connection\n10' };
    expect(evaluateOcr(scoped, 'Connection 1').found).toBe(false);
    expect(evaluateOcr(scoped, 'Connection 10', { exact: true }).found).toBe(true);
  });
  it('core-verification: Multiline match without word boxes keeps the previous report', () => {
    const ocr = fixture();
    const noWords = { ...ocr, words: [] };
    const result = evaluateOcr(noWords, 'Connection 3');
    expect(result.found).toBe(true);
    expect(result.read).not.toBe('Connection 3'); // the joined evidence needs word boxes
    expect(result.confidence).toBe(0);
    expect(result.matchedWords).toEqual([]);
  });
});
