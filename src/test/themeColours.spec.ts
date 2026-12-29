/** Scenarios of site-quality added by harden-agent-surfaces: text colours follow the theme. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');

describe('theme colours', () => {
  it('site-quality: Debt score answers are readable', () => {
    const src = read('pages/VerificationDebtScore.tsx');
    expect(src).not.toMatch(/\btext-white\b|\bhover:bg-white\b|\bhover:text-white\b/);
    expect(src).toMatch(/text-foreground/);
  });

  it('site-quality: Step numbers are readable', () => {
    const src = read('components/v3/HeroOCR.tsx');
    expect(src).not.toMatch(/font-bold text-white/);
    expect(src).toMatch(/font-bold text-primary-foreground/);
  });
});
