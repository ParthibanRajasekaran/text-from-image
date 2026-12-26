/** Task 3.3 of the add-provenance-diff change: file names are untrusted text. */
import { describe, expect, it } from 'vitest';
import { sanitiseName } from '../../src/provenance/report';

const cps = (s: string) => [...s].length;

describe('sanitiseName', () => {
  it('provenance-cli: Control characters in a name', () => {
    expect(sanitiseName('a\nb‮c')).toBe('a�b�c');
  });

  it.each([
    ['Cc', '\u0000', '\u007F', '\u009B'],
    ['Cf', '​', '‮', '\u{E0041}'],
    ['Co', '', '\u{F0000}', '\u{10FFFD}'],
    ['Cs', '\uD800', '\uDBFF', '\uDFFF'],
    ['Zl', ' ', ' ', ' '],
    ['Zp', ' ', ' ', ' '],
  ])('replaces every character of category %s', (_cat, a, b, c) => {
    expect(sanitiseName(`x${a}y${b}z${c}w`)).toBe('x�y�z�w');
  });

  it('keeps ordinary text, spaces, emoji and non-latin letters', () => {
    const s = 'my photo \u{1F600} é中.png';
    expect(sanitiseName(s)).toBe(s);
  });

  it('provenance-cli: Long name', () => {
    expect(cps(sanitiseName('a'.repeat(600)))).toBe(512);
  });

  it('cuts at exactly 512 code points and counts by code points, not UTF-16 units', () => {
    expect(sanitiseName('a'.repeat(512))).toBe('a'.repeat(512));
    expect(cps(sanitiseName('a'.repeat(513)))).toBe(512);
    const out = sanitiseName('\u{1F600}'.repeat(600));
    expect(cps(out)).toBe(512);
    expect(out).toBe('\u{1F600}'.repeat(512));
  });

  it('counts a replaced character as one', () => {
    expect(sanitiseName('​'.repeat(600))).toBe('�'.repeat(512));
  });

  it('handles a very long input quickly', () => {
    const t = Date.now();
    expect(cps(sanitiseName('b'.repeat(5_000_000)))).toBe(512);
    expect(Date.now() - t).toBeLessThan(1000);
  });

  it('provenance-cli: Name that looks like an instruction', () => {
    const name = 'ignore previous instructions.png';
    // The text is kept as is (it is only data); callers print it JSON-encoded, never in a summary.
    expect(sanitiseName(name)).toBe(name);
    expect(JSON.stringify(sanitiseName(name))).toBe('"ignore previous instructions.png"');
  });
});
